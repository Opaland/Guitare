import { aReprendre } from '../core/ecoute'
import { frequence, LA_REFERENCE } from '../core/notes'

/** Un petit synthé : assez pour donner la note, pas pour remplacer l'instrument. */
let contexte: AudioContext | undefined
/** Les notes en cours ou programmées, pour pouvoir tout couper d'un coup. */
const enCours = new Set<{ sortie: GainNode; oscillateurs: OscillatorNode[] }>()

/** Vrai quand une mise en pause est demandée : l'état du contexte met un instant à le dire. */
let auRepos = false

function ctx(): AudioContext {
  contexte ??= new AudioContext()
  // « suspended », ou « interrupted » sur iPhone après un appel ou un écran verrouillé.
  if (auRepos || aReprendre(contexte.state)) void contexte.resume().catch(() => undefined)
  auRepos = false
  return contexte
}

export type Timbre = 'corde' | 'clavier'

/** Joue une note ; `dans` = délai en secondes. Rend l'heure de fin (horloge audio). */
export function jouerNote(midi: number, secondes = 1, timbre: Timbre = 'clavier', dans = 0, la = LA_REFERENCE): number {
  const c = ctx()
  const debut = c.currentTime + dans + 0.02
  const hz = frequence(midi, la)
  const sortie = c.createGain()
  sortie.connect(c.destination)
  const fort = timbre === 'corde' ? 0.5 : 0.4
  sortie.gain.setValueAtTime(0, debut)
  sortie.gain.linearRampToValueAtTime(fort, debut + 0.01)
  sortie.gain.exponentialRampToValueAtTime(fort * 0.35, debut + secondes * 0.4)
  sortie.gain.exponentialRampToValueAtTime(0.0008, debut + secondes)

  const partiels: [number, OscillatorType, number][] =
    timbre === 'corde'
      ? [
          [1, 'triangle', 1],
          [2, 'sine', 0.35],
          [3, 'sine', 0.15],
        ]
      : [
          [1, 'sine', 1],
          [2, 'sine', 0.3],
          [4, 'sine', 0.08],
        ]
  const voix = { sortie, oscillateurs: [] as OscillatorNode[] }
  enCours.add(voix)
  for (const [rangPartiel, forme, poids] of partiels) {
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = forme
    o.frequency.value = hz * rangPartiel
    g.gain.value = poids
    o.connect(g).connect(sortie)
    o.start(debut)
    o.stop(debut + secondes + 0.05)
    voix.oscillateurs.push(o)
  }
  voix.oscillateurs[0]!.onended = () => enCours.delete(voix)
  return debut + secondes
}

/** Un coup de tambour : un son grave qui tombe vite, sans hauteur précise. */
export function jouerTambour(dans = 0): void {
  const c = ctx()
  const debut = c.currentTime + dans + 0.01
  const o = c.createOscillator()
  const sortie = c.createGain()
  o.type = 'triangle'
  // Assez haut pour la petite enceinte d'un téléphone, qui ne rend rien sous 100 Hz.
  o.frequency.setValueAtTime(330, debut)
  o.frequency.exponentialRampToValueAtTime(130, debut + 0.12)
  sortie.gain.setValueAtTime(0, debut)
  sortie.gain.linearRampToValueAtTime(0.6, debut + 0.004)
  sortie.gain.exponentialRampToValueAtTime(0.0008, debut + 0.28)
  o.connect(sortie).connect(c.destination)
  const voix = { sortie, oscillateurs: [o] }
  enCours.add(voix)
  o.onended = () => enCours.delete(voix)
  o.start(debut)
  o.stop(debut + 0.3)
}

/** Plusieurs notes ensemble (un accord), légèrement égrenées comme un coup de pouce sur les cordes. */
export function jouerAccord(midis: number[], secondes = 1.6, timbre: Timbre = 'corde', dans = 0, la = LA_REFERENCE): void {
  midis.forEach((m, i) => jouerNote(m, secondes, timbre, dans + i * 0.035, la))
}

/** Coupe tout ce qui sonne et tout ce qui était programmé (« Stop », ou on quitte l'écran). */
export function couperLeSon(): void {
  for (const voix of enCours) {
    voix.sortie.disconnect()
    for (const o of voix.oscillateurs) {
      try {
        o.stop()
      } catch {
        /* pas encore démarré : déconnecté, il ne sonnera pas */
      }
    }
  }
  enCours.clear()
}

/** On quitte l'écran, ou l'application est cachée : plus un son, et le contexte audio en pause (règle 5). */
export function reposer(): void {
  couperLeSon()
  if (!contexte) return
  auRepos = true
  void contexte.suspend().catch(() => undefined)
}
