import { useCallback, useEffect, useRef, useState } from 'react'
import { detecterHauteur, Lissage, type OptionsDeDetection } from '../core/hauteur'

export type EtatMicro = 'arret' | 'demande' | 'ecoute' | 'refuse' | 'absent' | 'indisponible'

export interface Ecoute {
  etat: EtatMicro
  /** Note stable entendue, ou null (silence, bruit, hésitation). */
  hz: number | null
  /** Volume instantané, 0 à 1 : sert à repérer chaque nouvelle attaque de note. */
  volume: number
  /** Compteur d'analyses : change à chaque trame, même si la note est la même. */
  trame: number
  demarrer: () => Promise<void>
  arreter: () => void
  /** Ne rien entendre pendant ce temps (quand l'application joue elle-même un son). */
  sourdine: (millisecondes: number) => void
}

/** Ce qu'on dit à l'écran pour chaque état, sans jargon. */
export const MESSAGES_MICRO: Record<Exclude<EtatMicro, 'arret' | 'demande' | 'ecoute'>, { titre: string; aide: string }> = {
  refuse: {
    titre: 'Le micro est refusé',
    aide: 'Pour écouter l’instrument, il faut autoriser le micro. Dans le navigateur : touchez le petit cadenas (ou « aA ») à côté de l’adresse en haut de l’écran, puis « Micro » et « Autoriser ». Si l’application est installée sur l’écran d’accueil : ouvrez les Réglages du téléphone, cherchez « Do Ré Mi » (ou Safari sur iPhone, Chrome sur Android), puis « Micro » et « Autoriser ». Revenez ensuite ici.',
  },
  absent: {
    titre: 'Pas de micro trouvé',
    aide: 'Cet appareil n’a pas de micro, ou il est utilisé par une autre application. Fermez les autres applications et réessayez.',
  },
  indisponible: {
    titre: 'Le micro ne marche pas ici',
    aide: 'Ouvrez l’application depuis son adresse en https, dans Safari (iPhone) ou Chrome (Android).',
  },
}

/**
 * Un seul contexte audio d'écoute pour toute l'application, mis en pause entre
 * deux écoutes : Safari n'en autorise que quelques-uns, et en rouvrir un à
 * chaque écran finit par ne plus démarrer.
 */
let contextePartage: AudioContext | undefined

interface Ressources {
  flux: MediaStream
  contexte: AudioContext
  source?: MediaStreamAudioSourceNode
  boucle: number
  veille?: { release: () => Promise<void> }
}

const INTERVALLE = 45 // ms entre deux analyses : une vingtaine par seconde

/**
 * Écoute le micro et rend la note entendue. Rien n'est enregistré ni envoyé :
 * le son est analysé sur l'appareil puis oublié. Quitter l'écran coupe le
 * micro et met le contexte audio en pause (AGENTS.md règle 5).
 */
export function useEcoute(options: OptionsDeDetection = {}): Ecoute {
  const [etat, setEtat] = useState<EtatMicro>('arret')
  const [mesure, setMesure] = useState<{ hz: number | null; volume: number; trame: number }>({ hz: null, volume: 0, trame: 0 })
  const ressources = useRef<Ressources | null>(null)
  const sourdeJusqua = useRef(0)
  const opt = useRef(options)
  opt.current = options

  const arreter = useCallback(() => {
    const r = ressources.current
    if (!r) return
    ressources.current = null
    cancelAnimationFrame(r.boucle)
    r.flux.getTracks().forEach((piste) => piste.stop())
    r.source?.disconnect()
    void r.contexte.suspend().catch(() => undefined)
    void r.veille?.release().catch(() => undefined)
    setMesure({ hz: null, volume: 0, trame: 0 })
    setEtat('arret')
  }, [])

  const demarrer = useCallback(async () => {
    if (ressources.current) return
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioContext === 'undefined') {
      setEtat('indisponible')
      return
    }
    setEtat('demande')
    // Le contexte audio est créé tout de suite, pendant le geste de l'utilisateur :
    // sur iPhone, un contexte créé après l'attente du micro peut rester suspendu.
    // On ne l'attend pas non plus : il démarre dès que le micro est accordé.
    const contexte = (contextePartage ??= new AudioContext())
    void contexte.resume().catch(() => undefined)
    let flux: MediaStream
    try {
      // Sans les traitements « téléphone » : ils déforment la note d'un instrument.
      flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
    } catch (erreur) {
      void contexte.suspend().catch(() => undefined)
      const nom = erreur instanceof DOMException ? erreur.name : ''
      setEtat(nom === 'NotAllowedError' || nom === 'SecurityError' ? 'refuse' : 'absent')
      return
    }
    if (contexte.state === 'suspended') void contexte.resume().catch(() => undefined)
    let analyseur: AnalyserNode
    let source: MediaStreamAudioSourceNode
    try {
      analyseur = contexte.createAnalyser()
      analyseur.fftSize = contexte.sampleRate > 50000 ? 8192 : 4096
      source = contexte.createMediaStreamSource(flux)
      source.connect(analyseur)
    } catch {
      // Plutôt qu'un bouton bloqué sur « Autorisez le micro… » : on rend le micro et on propose de réessayer.
      flux.getTracks().forEach((piste) => piste.stop())
      setEtat('absent')
      return
    }
    const tampon = new Float32Array(analyseur.fftSize)
    const lissage = new Lissage()
    let derniere = 0

    const r: Ressources = { flux, contexte, source, boucle: 0 }
    ressources.current = r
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
      if (maintenant < sourdeJusqua.current) {
        lissage.vider()
        setMesure((m) => ({ hz: null, volume: 0, trame: m.trame + 1 }))
        return
      }
      analyseur.getFloatTimeDomainData(tampon)
      const h = detecterHauteur(tampon, contexte.sampleRate, opt.current)
      const hz = lissage.ajouter(h && h.clarte > 0.8 ? h.hz : null)
      setMesure((m) => ({ hz, volume: h?.volume ?? 0, trame: m.trame + 1 }))
    }
    r.boucle = requestAnimationFrame(tourner)
    setEtat('ecoute')
  }, [])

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

  return { etat, hz: mesure.hz, volume: mesure.volume, trame: mesure.trame, demarrer, arreter, sourdine }
}
