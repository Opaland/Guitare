import { Sampler, Scheduler } from 'smplr'
import { aReprendre, contexteFige } from '../core/ecoute'
import { frequence, LA_REFERENCE } from '../core/notes'
import { courbeDuLimiteur, DOSSIERS, ENREGISTREMENTS, ENTREE_MAXIMALE, jouable, midiDeLEnregistrement } from '../core/sons'

/** Les notes de l'application : de vrais instruments enregistrés, joués par smplr. */
let contexte: AudioContext | undefined
/** Tout passe par là : le fermer coupe le son d'un coup. */
let bus: GainNode | undefined
/** Les notes qui sonnent ou sont programmées : ce qu'une coupure fait taire. */
const enCours = new Set<symbol>()
/** Les oscillateurs en cours ou programmés : le tambour, et les notes de secours. */
const coups = new Set<OscillatorNode>()

/** Vrai quand une mise en pause est demandée : l'état du contexte met un instant à le dire. */
let auRepos = false

/** Dernier moment où l'on a vu l'horloge du contexte avancer ; rien quand il est en pause ou interrompu : elle ne doit pas avancer. */
let vu: { quand: number; temps: number } | undefined

export type Timbre = 'corde' | 'clavier'
const TIMBRES: Timbre[] = ['corde', 'clavier']

/** Les enregistrements décodés, par nom ; une fois là, on ne les redemande ni ne les redécode. */
const decodes: Record<Timbre, Record<string, AudioBuffer>> = { corde: {}, clavier: {} }
const nombre = (t: Timbre) => Object.keys(decodes[t]).length
const manquants = () => TIMBRES.flatMap((t) => ENREGISTREMENTS[t].filter((nom) => !decodes[t][nom]).map((nom) => ({ t, nom })))

/** Un son manquant se redemande au plus toutes les trente secondes, à l'occasion d'une note : hors ligne, chaque note réessaierait (#124). */
const AVANT_DE_REDEMANDER = 30_000
/** Un son qui n'en finit pas d'arriver ne retient pas les autres plus longtemps, en millisecondes. */
const PATIENCE = 3000
let lecture: Promise<void> | undefined
let derniereLecture: number | undefined

let reseauRevenu = false

// Le réseau revenu, la prochaine note redemande sans attendre (#182).
globalThis.window?.addEventListener?.('online', () => {
  derniereLecture = undefined
  // Arrivé pendant une lecture encore en route : son échec ne doit pas relancer l'attente.
  reseauRevenu = true
})

/** Lit et décode les sons qui manquent, sans attendre un toucher (le décodage n'ouvre pas l'enceinte). Un son raté ne prive que de lui (#176). */
export function chargerLesSons(): Promise<void> {
  if (lecture) return lecture
  const liste = manquants()
  if (!liste.length || (derniereLecture !== undefined && performance.now() - derniereLecture < AVANT_DE_REDEMANDER)) return Promise.resolve()
  const decodeur = new OfflineAudioContext(1, 1, 44100)
  reseauRevenu = false
  lecture = Promise.allSettled(
    liste.map(async ({ t, nom }) => {
      const reponse = await fetch(`./sons/${DOSSIERS[t]}/${nom}.mp3`)
      if (!reponse.ok) throw new Error(`son ${nom} : ${reponse.status}`)
      decodes[t][nom] = await decodeur.decodeAudioData(await reponse.arrayBuffer())
    }),
  ).then(() => {
    derniereLecture = reseauRevenu ? undefined : performance.now()
    lecture = undefined
  })
  return lecture
}

/**
 * Un contexte peut se dire en marche sans avancer (iPhone, après un appel) : tout serait muet jusqu'à la fermeture.
 * Même règle que le micro (`core/ecoute.ts`), qui a son contexte à lui ; ici on regarde à chaque son, donc souvent
 * pendant un toucher, le seul moment où un iPhone laisse démarrer un contexte neuf (lot 54).
 * Interrompu (appel, Siri), il ne ment pas : il repartira, et le remplacer rendrait muet pour de bon.
 */
function abandonnerSiFige(): void {
  if (contexte?.state !== 'running') vu = undefined
  if (!contexte || !vu || !contexteFige({ ecoule: performance.now() - vu.quand, tempsAuDepart: vu.temps, temps: contexte.currentTime })) return
  couperLeSon()
  void contexte.close().catch(() => undefined)
  contexte = bus = vu = enPreparation = undefined
  // Les instruments tenaient à ce contexte : les notes simples sonnent le temps de les rebrancher.
  for (const t of TIMBRES) delete prets[t]
}

function ctx(): AudioContext {
  abandonnerSiFige()
  contexte ??= new AudioContext()
  if (contexte.state === 'running' && (!vu || contexte.currentTime > vu.temps)) vu = { quand: performance.now(), temps: contexte.currentTime }
  // « suspended », ou « interrupted » sur iPhone après un appel ou un écran verrouillé.
  if (auRepos || aReprendre(contexte.state)) void contexte.resume().catch(() => undefined)
  auRepos = false
  return contexte
}

function sortie(c: AudioContext): GainNode {
  if (!bus) {
    bus = c.createGain()
    // Plusieurs notes ensemble ne saturent pas l'enceinte (#176). La courbe ne lit qu'entre −1 et 1 : on y entre en réduction.
    const reduction = c.createGain()
    reduction.gain.value = 1 / ENTREE_MAXIMALE
    const limiteur = c.createWaveShaper()
    limiteur.curve = courbeDuLimiteur()
    bus.connect(reduction).connect(limiteur).connect(c.destination)
  }
  return bus
}

/** Un instrument branché, et les notes dont il a l'enregistrement. */
interface Branche { instrument: Sampler; notes: number[] }
const prets: Partial<Record<Timbre, Branche>> = {}
/** Remplacés par un plus complet, mais leurs dernières notes sonnent peut-être encore : une coupure les fait taire aussi. */
const remplaces = new Set<Sampler>()
let enPreparation: Promise<void> | undefined

/** Branche ce qui est décodé et ne l'est pas encore. */
async function brancher(): Promise<void> {
  const aFaire = TIMBRES.filter((t) => nombre(t) > (prets[t]?.notes.length ?? 0))
  if (!aFaire.length) return
  // Sans le reprendre : c'est la première note qui le fait.
  // Créé ici, il repart aussitôt en pause : un écran sans son ne laisse pas le contexte tourner (règle 5).
  let c = contexte
  if (!c) {
    c = contexte = new AudioContext()
    auRepos = true
    void c.suspend().catch(() => undefined)
  }
  await Promise.all(
    aFaire.map(async (t) => {
      const noms = Object.keys(decodes[t])
      const instrument = Sampler(c, {
        // smplr prend l'enregistrement le plus proche et le transpose ; il lit les noms de notes : « Ds3 » s'y écrit « D#3 ».
        buffers: Object.fromEntries(noms.map((nom) => [nom.replace('s', '#'), decodes[t][nom]!])),
        destination: sortie(c),
        // Tout est confié à l'horloge audio dès l'appel : rien n'attend un minuteur.
        scheduler: Scheduler(c, { lookaheadMs: 600_000 }),
      })
      await instrument.ready
      // Abandonné entre-temps : il ne sonnerait plus.
      if (contexte !== c) return
      const ancien = prets[t]
      if (ancien) remplaces.add(ancien.instrument)
      prets[t] = { instrument, notes: noms.map(midiDeLEnregistrement) }
    }),
  )
  // Pour les parcours : à partir d'ici, ce sont les enregistrements qui sonnent, tous ou ceux qu'on a.
  if (contexte === c) document.documentElement.dataset.sons = manquants().length ? 'en-partie' : 'prets'
}

/** Branche les instruments sur l'enceinte ; au premier toucher, pour que la première note parte tout de suite. */
export function preparer(): Promise<void> {
  if (enPreparation) return enPreparation
  const essai = (async () => {
    const lus = chargerLesSons()
    let tousLus = false
    // Tant qu'un son se fait attendre, ceux qui arrivent se branchent à mesure.
    while (!tousLus) {
      let minuteur: ReturnType<typeof setTimeout> | undefined
      tousLus = await Promise.race([lus.then(() => true), new Promise<boolean>((ok) => { minuteur = setTimeout(() => ok(false), PATIENCE) })])
      clearTimeout(minuteur)
      await brancher()
    }
  })().finally(() => {
    if (enPreparation === essai) enPreparation = undefined
  })
  enPreparation = essai
  return essai
}

/** Pour les parcours : chaque note qui part, et chaque coupure. */
const annoncer = (quoi: string, detail?: unknown) => window.dispatchEvent(new CustomEvent(quoi, { detail }))

/** Joue une note ; `dans` = délai en secondes. Rend l'heure de fin (horloge audio). */
export function jouerNote(midi: number, secondes = 1, timbre: Timbre = 'clavier', dans = 0, la = LA_REFERENCE, force = 100): number {
  const c = ctx()
  const debut = c.currentTime + dans + 0.02
  sortie(c).gain.value = 1
  annoncer('doremi:note', { hz: frequence(midi, la), timbre, dans, secondes })
  const pret = prets[timbre]
  if (pret && jouable(midi, pret.notes, timbre)) {
    const voix = Symbol()
    enCours.add(voix)
    pret.instrument.start({ note: midi, time: debut, duration: secondes, detune: 1200 * Math.log2(la / LA_REFERENCE), velocity: force, ampRelease: 0.15, onEnded: () => enCours.delete(voix) })
  } else {
    // Enregistrement pas encore là, ni assez proche (premier passage, réseau) : la note part quand même, et à l'heure.
    // L'attendre la ferait sonner en retard, en bloc avec les suivantes, micro peut-être ouvert.
    noteDeSecours(frequence(midi, la), debut, secondes, force / 100)
  }
  if (TIMBRES.some((t) => (prets[t]?.notes.length ?? 0) < ENREGISTREMENTS[t].length)) void preparer().catch(() => undefined)
  return debut + secondes
}

function suivre(o: OscillatorNode): void {
  coups.add(o)
  o.onended = () => coups.delete(o)
}

const GRAVE = 200
/** La force de chaque harmonique : le continu, puis la note, la plus forte, puis l'octave et les suivantes. */
const HARMONIQUES = [0, 1, 0.8, 0.7, 0.5, 0.35, 0.25]

/** Une note simple, sans enregistrement : moins belle, mais jamais muette ni en retard. */
function noteDeSecours(hz: number, debut: number, secondes: number, force: number): void {
  const c = ctx()
  const o = c.createOscillator()
  const volume = c.createGain()
  o.type = 'triangle'
  // La petite enceinte d'un téléphone ne rend presque rien d'une note grave : on lui ajoute des harmoniques, même note (#182).
  if (hz < GRAVE) o.setPeriodicWave(c.createPeriodicWave(new Float32Array(HARMONIQUES.length), new Float32Array(HARMONIQUES)))
  o.frequency.setValueAtTime(hz, debut)
  volume.gain.setValueAtTime(0, debut)
  volume.gain.linearRampToValueAtTime(0.35 * force, debut + 0.01)
  volume.gain.exponentialRampToValueAtTime(0.0008, debut + secondes)
  o.connect(volume).connect(sortie(c))
  suivre(o)
  o.start(debut)
  o.stop(debut + secondes + 0.05)
}

/** Un coup de tambour : un son grave qui tombe vite, sans hauteur précise. */
export function jouerTambour(dans = 0): void {
  const c = ctx()
  const debut = c.currentTime + dans + 0.01
  const o = c.createOscillator()
  const volume = c.createGain()
  o.type = 'triangle'
  // Assez haut pour la petite enceinte d'un téléphone, qui ne rend rien sous 100 Hz.
  o.frequency.setValueAtTime(330, debut)
  o.frequency.exponentialRampToValueAtTime(130, debut + 0.12)
  volume.gain.setValueAtTime(0, debut)
  volume.gain.linearRampToValueAtTime(0.6, debut + 0.004)
  volume.gain.exponentialRampToValueAtTime(0.0008, debut + 0.28)
  sortie(c).gain.value = 1
  o.connect(volume).connect(sortie(c))
  annoncer('doremi:note', { hz: 330, timbre: 'tambour' })
  suivre(o)
  o.start(debut)
  o.stop(debut + 0.3)
}

/** Plusieurs notes ensemble (un accord), légèrement égrenées comme un coup de pouce sur les cordes. */
export function jouerAccord(midis: number[], secondes = 1.6, timbre: Timbre = 'corde', dans = 0, la = LA_REFERENCE): void {
  // Chacune un peu moins fort, pour que l'ensemble ne sature pas.
  const force = Math.round(100 / midis.length ** 0.25)
  midis.forEach((m, i) => jouerNote(m, secondes, timbre, dans + i * 0.035, la, force))
}

/** Coupe tout ce qui sonne et tout ce qui était programmé (« Stop », ou on quitte l'écran). */
export function couperLeSon(): void {
  if (bus) bus.gain.value = 0
  for (const t of TIMBRES) prets[t]?.instrument.stop()
  for (const ancien of remplaces) ancien.dispose()
  remplaces.clear()
  for (const o of coups) {
    o.disconnect()
    try {
      o.stop()
    } catch {
      /* pas encore démarré : déconnecté, il ne sonnera pas */
    }
  }
  annoncer('doremi:coupure', enCours.size + coups.size)
  enCours.clear()
  coups.clear()
}

/** On quitte l'écran, ou l'application est cachée : plus un son, et le contexte audio en pause (règle 5). */
export function reposer(): void {
  couperLeSon()
  abandonnerSiFige()
  if (!contexte) return
  vu = undefined
  auRepos = true
  void contexte.suspend().catch(() => undefined)
}
