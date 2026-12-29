import { useCallback, useEffect, useRef, useState } from 'react'
import { aReprendre, contexteFige } from '../core/ecoute'
import { chercherMelange, detecterHauteur, Lissage, type IndiceDeMelange, volume as mesurerVolume, type OptionsDeDetection } from '../core/hauteur'

export type EtatMicro = 'arret' | 'demande' | 'ecoute' | 'refuse' | 'absent' | 'indisponible' | 'muet' | 'coupe'

/** Les états où l'on explique une panne au lieu d'écouter. */
export type Panne = Exclude<EtatMicro, 'arret' | 'demande' | 'ecoute'>

export function estPanne(etat: EtatMicro): etat is Panne {
  return etat !== 'arret' && etat !== 'demande' && etat !== 'ecoute'
}

export interface Ecoute {
  etat: EtatMicro
  /** Note stable entendue, ou null (silence, bruit, hésitation). */
  hz: number | null
  /** Volume instantané, 0 à 1 : sert à repérer chaque nouvelle attaque de note. */
  volume: number
  /** Volume de tout ce que le micro reçoit, même sans note reconnue : un bruit n'est pas un silence. */
  niveau: number
  /** Compteur d'analyses : change à chaque trame, même si la note est la même. */
  trame: number
  /** Vrai quand l'application s'est bouché les oreilles (elle joue elle-même) : `hz` nul n'y veut pas dire silence. */
  sourd: boolean
  /** Ce qui trahit plusieurs cordes à la fois dans les dernières trames ; toujours vide sans l'option `melanges`. */
  indices: readonly IndiceDeMelange[]
  demarrer: () => Promise<void>
  arreter: () => void
  /** Ne rien entendre pendant ce temps (quand l'application joue elle-même un son). */
  sourdine: (millisecondes: number) => void
}

/** Ce qu'on dit à l'écran pour chaque état, sans jargon. */
export const MESSAGES_MICRO: Record<Panne, { titre: string; aide: string; gestes?: { navigateur: string[]; installee: string[]; sinon: string } }> = {
  refuse: {
    titre: 'Le micro est refusé',
    aide: 'Pour écouter l’instrument, il faut autoriser le micro :',
    gestes: {
      navigateur: [
        'Touchez le petit cadenas (ou « aA ») à côté de l’adresse, en haut de l’écran.',
        'Choisissez « Micro », puis « Autoriser ».',
        'Revenez ici et touchez « Réessayer ».',
      ],
      installee: [
        'Ouvrez les Réglages de l’appareil et cherchez « Do Ré Mi » (ou Safari sur iPhone, Chrome sur Android).',
        'Choisissez « Micro », puis « Autoriser ».',
        'Revenez ici et touchez « Réessayer ».',
      ],
      sinon: 'Toujours refusé ? Ouvrez les Réglages de l’appareil, cherchez votre navigateur (Safari ou Chrome), puis « Micro » et « Autoriser ».',
    },
  },
  absent: {
    titre: 'Pas de micro trouvé',
    aide: 'Cet appareil n’a pas de micro, ou il est utilisé par une autre application. Fermez les autres applications et réessayez.',
  },
  muet: {
    titre: 'Le micro est ouvert, mais rien n’arrive',
    aide: 'L’appareil n’a pas remis le son en route (cela arrive après un appel ou un écran verrouillé). Touchez « Réessayer ». Si cela ne suffit pas, fermez complètement l’application puis rouvrez-la.',
  },
  coupe: {
    titre: 'Le micro s’est arrêté',
    aide: 'L’appareil a repris le micro (un appel, une autre application, un casque débranché…). Touchez « Réessayer ».',
  },
  indisponible: {
    titre: 'Le micro ne marche pas ici',
    aide: 'Ouvrez l’application par son adresse complète, dans Safari (iPhone) ou Chrome (Android).',
  },
}

/**
 * Un seul contexte audio d'écoute pour toute l'application, mis en pause entre
 * deux écoutes : Safari n'en autorise que quelques-uns, et en rouvrir un à
 * chaque écran finit par ne plus démarrer.
 */
let contextePartage: AudioContext | undefined

/**
 * Numéro du dernier démarrage, tous écrans confondus : le contexte est commun,
 * et un démarrage périmé ne doit pas le mettre en pause sous une écoute plus récente.
 */
let dernierDemarrage = 0

/**
 * Carnet de bord du micro : les étapes franchies par les derniers démarrages
 * (jamais de son, seulement des mots et l'heure). Lu par les parcours
 * Playwright quand un test échoue, sous `window.doremiMicro`.
 */
export const carnetMicro: string[] = []

function noter(etape: string): void {
  carnetMicro.push(`${Math.round(performance.now())} ms · ${etape}`)
  if (carnetMicro.length > 60) carnetMicro.shift()
}

function direErreur(erreur: unknown): string {
  return erreur instanceof Error ? `${erreur.name} : ${erreur.message}` : String(erreur)
}

if (typeof window !== 'undefined') (window as unknown as { doremiMicro: string[] }).doremiMicro = carnetMicro

interface Ressources {
  flux: MediaStream
  contexte: AudioContext
  source?: MediaStreamAudioSourceNode
  boucle: number
  veille?: { release: () => Promise<void> }
}

const RIEN = { hz: null, volume: 0, niveau: 0, trame: 0, sourd: false, indices: [] }
/** Autant de trames que la lecture stable en garde. */
const TRAMES_D_INDICES = 5

const INTERVALLE = 45 // ms entre deux analyses : une vingtaine par seconde

/**
 * Écoute le micro et rend la note entendue. Rien n'est enregistré ni envoyé :
 * le son est analysé sur l'appareil puis oublié. Quitter l'écran coupe le
 * micro et met le contexte audio en pause (AGENTS.md règle 5).
 */
export function useEcoute(options: OptionsDeDetection & { melanges?: boolean } = {}): Ecoute {
  const [etat, setEtat] = useState<EtatMicro>('arret')
  const [mesure, setMesure] = useState<{ hz: number | null; volume: number; niveau: number; trame: number; sourd: boolean; indices: readonly IndiceDeMelange[] }>(RIEN)
  const ressources = useRef<Ressources | null>(null)
  const sourdeJusqua = useRef(0)
  // Change à chaque démarrage et à chaque arrêt : un démarrage qui revient du micro
  // après qu'on a quitté l'écran se reconnaît périmé, et rend le micro (règle 5).
  const tentative = useRef(0)
  const opt = useRef(options)
  opt.current = options

  const arreter = useCallback(() => {
    tentative.current++
    const r = ressources.current
    if (!r) {
      // Arrêt demandé pendant que le micro démarre : le bouton redevient libre tout de suite.
      setEtat((etat) => (etat === 'demande' ? 'arret' : etat))
      return
    }
    ressources.current = null
    noter(`arrêt (contexte ${r.contexte.state})`)
    cancelAnimationFrame(r.boucle)
    r.flux.getTracks().forEach((piste) => piste.stop())
    r.source?.disconnect()
    void r.contexte.suspend().catch(() => undefined)
    void r.veille?.release().catch(() => undefined)
    setMesure(RIEN)
    setEtat('arret')
  }, [])

  const demarrer = useCallback(async () => {
    if (ressources.current) {
      noter('démarrage ignoré : une écoute est déjà en cours')
      return
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioContext === 'undefined') {
      noter('indisponible : pas de getUserMedia ou pas d’AudioContext')
      setEtat('indisponible')
      return
    }
    const moi = ++tentative.current
    const rang = ++dernierDemarrage
    const pauseSiDernier = () => {
      if (rang === dernierDemarrage) void contexte.suspend().catch(() => undefined)
    }
    setEtat('demande')
    // Le contexte audio est créé tout de suite, pendant le geste de l'utilisateur :
    // sur iPhone, un contexte créé après l'attente du micro peut rester suspendu.
    // On ne l'attend pas non plus : il démarre dès que le micro est accordé.
    noter(contextePartage ? `démarrage (contexte existant, ${contextePartage.state})` : 'démarrage (premier contexte)')
    const contexte = (contextePartage ??= new AudioContext())
    noter(`contexte prêt (${contexte.state}, ${contexte.sampleRate} Hz)`)
    const reprise = contexte.resume().then(
      () => noter(`contexte repris (${contexte.state})`),
      (erreur: unknown) => noter(`reprise du contexte refusée — ${direErreur(erreur)}`),
    )
    let flux: MediaStream
    try {
      // Sans les traitements « téléphone » : ils déforment la note d'un instrument.
      flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
    } catch (erreur) {
      noter(`micro non obtenu — ${direErreur(erreur)}`)
      pauseSiDernier()
      if (moi !== tentative.current) return
      const nom = erreur instanceof DOMException ? erreur.name : ''
      setEtat(nom === 'NotAllowedError' || nom === 'SecurityError' ? 'refuse' : 'absent')
      return
    }
    noter(`micro obtenu (${flux.getAudioTracks().length} piste, contexte ${contexte.state})`)
    if (moi !== tentative.current) {
      // On a quitté l'écran pendant la demande : le micro est rendu aussitôt.
      noter('micro rendu : l’écran a été quitté pendant le démarrage')
      flux.getTracks().forEach((piste) => piste.stop())
      void reprise.then(pauseSiDernier)
      return
    }
    // En pause, ou « interrompu » sur iPhone (appel, écran verrouillé) : on reprend.
    if (aReprendre(contexte.state)) void contexte.resume().catch(() => undefined)
    let analyseur: AnalyserNode
    let source: MediaStreamAudioSourceNode
    try {
      analyseur = contexte.createAnalyser()
      analyseur.fftSize = contexte.sampleRate > 50000 ? 8192 : 4096
      source = contexte.createMediaStreamSource(flux)
      source.connect(analyseur)
    } catch (erreur) {
      noter(`branchement du micro impossible — ${direErreur(erreur)}`)
      // Plutôt qu'un bouton bloqué sur « Autorisez le micro… » : on rend le micro et on propose de réessayer.
      flux.getTracks().forEach((piste) => piste.stop())
      pauseSiDernier()
      setEtat('absent')
      return
    }
    const tampon = new Float32Array(analyseur.fftSize)
    const lissage = new Lissage()
    let indices: readonly IndiceDeMelange[] = []
    let derniere = 0
    // Vrai pendant la sourdine, puis le temps que la note qui sonnait dessous soit reconnue : « rien entendu » n'y est pas un silence.
    let sourd = false

    const r: Ressources = { flux, contexte, source, boucle: 0 }
    // Dernier moment où l'on a vu le contexte avancer : au départ, puis à chaque progrès.
    let vu = { quand: performance.now(), temps: contexte.currentTime }
    ressources.current = r
    // L'appareil peut reprendre le micro : sans ce mot, l'écran croirait écouter pour toujours (#106).
    const coupure = () => {
      if (ressources.current !== r) return
      noter('piste terminée par l’appareil')
      arreter()
      setEtat('coupe')
    }
    flux.getTracks().forEach((piste) => piste.addEventListener('ended', coupure))
    // L'écran reste allumé pendant qu'on accorde : s'il se met en veille, le micro est coupé.
    void (navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock
      ?.request('screen')
      .then((verrou) => {
        if (ressources.current === r) r.veille = verrou
        else void verrou.release()
      })
      .catch(() => undefined)
    const tourner = (maintenant: number) => {
      if (ressources.current !== r) return
      r.boucle = requestAnimationFrame(tourner)
      if (maintenant - derniere < INTERVALLE) return
      derniere = maintenant
      if (contexte.currentTime > vu.temps) vu = { quand: maintenant, temps: contexte.currentTime }
      if (contexteFige({ ecoule: maintenant - vu.quand, tempsAuDepart: vu.temps, temps: contexte.currentTime })) {
        // Le contexte se dit peut-être en marche, mais n'avance pas : on n'entendrait jamais rien.
        // On rend le micro, on jette ce contexte, et on le dit au lieu de rester muet.
        noter(`contexte figé (${contexte.state}, t = ${contexte.currentTime.toFixed(2)} s) : micro rendu, contexte abandonné`)
        arreter()
        if (contextePartage === contexte) contextePartage = undefined
        void contexte.close().catch(() => undefined)
        setEtat('muet')
        return
      }
      if (maintenant < sourdeJusqua.current) {
        lissage.vider()
        indices = []
        sourd = true
        setMesure((m) => ({ hz: null, volume: 0, niveau: 0, trame: m.trame + 1, sourd: true, indices }))
        return
      }
      analyseur.getFloatTimeDomainData(tampon)
      const h = detecterHauteur(tampon, contexte.sampleRate, opt.current)
      const brut = h && h.clarte > 0.8 ? h.hz : null
      const hz = lissage.ajouter(brut)
      if (opt.current.melanges && brut !== null) indices = [...indices, chercherMelange(tampon, contexte.sampleRate, brut)].slice(-TRAMES_D_INDICES)
      else if (hz === null) indices = []
      const vus = indices
      if (hz !== null || brut === null) sourd = false
      const encoreSourd = sourd
      setMesure((m) => ({ hz, volume: h?.volume ?? 0, niveau: mesurerVolume(tampon), trame: m.trame + 1, sourd: encoreSourd, indices: vus }))
    }
    r.boucle = requestAnimationFrame(tourner)
    noter('écoute')
    setEtat('ecoute')
    // Reprise avant même d'être branchée : « ended » est déjà passé.
    if (flux.getTracks().some((piste) => piste.readyState === 'ended')) coupure()
  }, [arreter])

  const sourdine = useCallback((ms: number) => {
    sourdeJusqua.current = performance.now() + ms
  }, [])

  useEffect(() => {
    const cacher = () => {
      if (document.hidden) arreter()
    }
    document.addEventListener('visibilitychange', cacher)
    return () => {
      document.removeEventListener('visibilitychange', cacher)
      arreter()
    }
  }, [arreter])

  return { etat, hz: mesure.hz, volume: mesure.volume, niveau: mesure.niveau, trame: mesure.trame, sourd: mesure.sourd, indices: mesure.indices, demarrer, arreter, sourdine }
}
