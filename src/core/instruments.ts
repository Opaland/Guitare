import { NOMS, noteLaPlusProche, rang } from './notes'
import { TOUCHES_BLANCHES, type Mesure } from './piano'

/**
 * L'instrument tel qu'il est. Un piano-jouet ne se règle pas : ses touches
 * sonnent ce qu'elles sonnent. Plutôt que de le juger faux à chaque morceau,
 * l'application apprend une fois la fréquence de chacune des sept touches
 * blanches (au contrôle du clavier) et reconnaît ensuite la touche, pas la
 * note juste.
 */
export interface ProfilClavier {
  /** Fréquence mesurée des sept touches blanches, de Do à Si. */
  hz: readonly number[]
}

/** Deux touches plus proches que cela (en centièmes) ne se distinguent pas à l'oreille du micro. */
export const ECART_MIN = 80
/** On reconnaît une touche à 40 centièmes près : la moitié de l'écart minimal. */
export const TOLERANCE_TOUCHE = ECART_MIN / 2
/** D'une touche blanche à la suivante, jamais plus qu'une quarte sur un vrai clavier. */
const PAS_MAX = 500

/** Écart en centièmes entre deux fréquences, à l'octave près (−600 à +600). */
export function ecartCirculaire(a: number, b: number): number {
  const cents = 1200 * Math.log2(a / b)
  return ((((cents + 600) % 1200) + 1200) % 1200) - 600
}

/** La montée de `b` à `a` en centièmes, à l'octave près (0 à 1200). */
function montee(a: number, b: number): number {
  return (((1200 * Math.log2(a / b)) % 1200) + 1200) % 1200
}

export type Refus = 'incomplet' | 'desordre' | 'confondues'

export const MOT_REFUS: Record<Refus, string> = {
  incomplet: 'Il faut les sept touches, de Do à Si, pour apprendre le clavier.',
  desordre:
    'Les touches mesurées ne montent pas de gauche à droite : l’une d’elles n’était sans doute pas la touche montrée. Recommencez le contrôle, une touche à la fois.',
  confondues: 'Deux touches sonnent presque pareil : le micro ne saurait pas les distinguer pendant un morceau.',
}

/**
 * Fait un profil des sept touches contrôlées — ou dit pourquoi on ne peut pas
 * s'y fier. On n'apprend que ce qui ressemble à un clavier : sept touches qui
 * montent, de gauche à droite, toutes distinctes.
 */
export function apprendreClavier(mesures: readonly Mesure[]): { profil: ProfilClavier } | { refus: Refus } {
  const attendues = TOUCHES_BLANCHES.map((m) => rang(m))
  if (mesures.length !== attendues.length || mesures.some((m, i) => m.demandee !== attendues[i] || !Number.isFinite(m.hz) || m.hz <= 0)) return { refus: 'incomplet' }
  const hz = mesures.map((m) => m.hz)
  let total = 0
  for (let i = 1; i < hz.length; i++) {
    const pas = montee(hz[i]!, hz[i - 1]!)
    if (pas < ECART_MIN || pas > PAS_MAX) return { refus: 'desordre' }
    total += pas
  }
  // Du Do au Si, on ne fait pas le tour de l'octave : sinon le Si rejoint le Do.
  if (total > 1200 - ECART_MIN) return { refus: 'confondues' }
  return { profil: { hz } }
}

export function profilValide(p: unknown): p is ProfilClavier {
  if (typeof p !== 'object' || p === null) return false
  const hz = (p as { hz?: unknown }).hz
  if (!Array.isArray(hz) || hz.length !== TOUCHES_BLANCHES.length) return false
  return 'profil' in apprendreClavier(hz.map((f, i) => ({ demandee: rang(TOUCHES_BLANCHES[i]!), hz: Number(f) })))
}

/**
 * La touche blanche (rang de sa note : 0 = Do … 11 = Si) que ce son désigne
 * sur ce clavier, à n'importe quelle octave ; null si le son ne ressemble à
 * aucune touche apprise.
 */
export function reconnaitreTouche(profil: ProfilClavier, hz: number): number | null {
  let meilleure: number | null = null
  let distance = Infinity
  profil.hz.forEach((f, i) => {
    const d = Math.abs(ecartCirculaire(hz, f))
    if (d < distance) {
      distance = d
      meilleure = rang(TOUCHES_BLANCHES[i]!)
    }
  })
  return distance <= TOLERANCE_TOUCHE ? meilleure : null
}

function virgule(n: number, decimales: number): string {
  return n.toFixed(decimales).replace('.', ',').replace('-', '−')
}

/**
 * Les mesures d'un contrôle, écrites pour être copiées et envoyées telles
 * quelles (à quelqu'un qui s'y connaît, ou à ceux qui font l'application).
 * Rien ne part tout seul : c'est le parent qui copie.
 */
export function ficheDeMesures(mesures: readonly Mesure[]): string {
  const lignes = mesures.map((m) => {
    const note = noteLaPlusProche(m.hz)
    const cents = Math.round(note.cents)
    return `${NOMS[m.demandee]} : ${virgule(m.hz, 1)} Hz, soit ${note.nom} ${note.octave} ${cents >= 0 ? '+' : '−'}${Math.abs(cents)} centièmes`
  })
  return ['Mesures du clavier (Do Ré Mi Couleurs)', ...lignes].join('\n')
}
