import { NOMS, noteLaPlusProche, rang } from './notes'
import { TOUCHES_BLANCHES, type Mesure } from './piano'

/**
 * Ce que le micro cherche quand on joue du clavier. La même plage au contrôle et dans les morceaux :
 * une touche apprise doit pouvoir être reconnue ensuite (audit du 27/12).
 */
export const PLAGE_CLAVIER = { hzMin: 60, hzMax: 2200 }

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

/**
 * Deux touches plus proches que cela (en centièmes) ne se distinguent pas au micro. Un demi-ton
 * juste en fait 100 : un jouet dont le Mi est un peu haut et le Fa un peu bas reste apprenable
 * (relecture adverse du lot 11 : à 80, la moitié des jouets inégaux étaient refusés).
 */
export const ECART_MIN = 50
/** On ne reconnaît jamais une touche à plus de 40 centièmes de ce qu'on a appris. */
export const TOLERANCE_TOUCHE = 40
/** … ni au-delà de cette part du chemin vers sa voisine la plus proche : jamais deux candidates. */
export const PART_DU_CHEMIN = 0.45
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

const A_L_ECRAN = 'Si ce piano est fait ainsi, il ne peut pas être suivi au micro : votre enfant joue les morceaux sur l’écran, et les jeux d’oreille n’ont pas besoin de lui.'

export const MOT_REFUS: Record<Refus, string> = {
  incomplet: 'Il faut les sept touches, de Do à Si, pour apprendre le clavier.',
  desordre: `Je ne peux pas apprendre ce clavier : d’une touche à la suivante, le son ne monte pas comme sur un clavier. Si une touche a été appuyée à la place d’une autre, recommencez le contrôle. ${A_L_ECRAN}`,
  confondues: `Je ne peux pas apprendre ce clavier : deux de ses touches sonnent presque pareil, le micro ne saurait pas les distinguer. ${A_L_ECRAN}`,
}

/** Deux touches trop proches pour être apprises, mais chacune près de sa note : les morceaux, eux, les suivent (#138). */
export const MOT_REFUS_SANS_SUITE = {
  suivi: 'Ce clavier ne peut pas être appris, deux de ses touches sonnent trop près l’une de l’autre, et il n’en a pas besoin.',
  ancien: 'Ce clavier ne peut pas être appris, deux de ses touches sonnent trop près l’une de l’autre. Oubliez l’ancien clavier : les morceaux pourront alors suivre celui-ci tel quel.',
} as const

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
    // Deux touches voisines qu'on ne distingue pas — que la seconde soit un rien plus haute ou un
    // rien plus basse : la même note mesurée deux fois ne tombe jamais deux fois pareil.
    if (Math.abs(ecartCirculaire(hz[i]!, hz[i - 1]!)) < ECART_MIN) return { refus: 'confondues' }
    const pas = montee(hz[i]!, hz[i - 1]!)
    // Une touche qui redescend se lit, à l'octave près, comme un très grand pas.
    if (pas > PAS_MAX) return { refus: 'desordre' }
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
  if (!Number.isFinite(hz) || hz <= 0) return null
  const ecarts = profil.hz.map((f) => Math.abs(ecartCirculaire(hz, f)))
  const i = ecarts.indexOf(Math.min(...ecarts))
  // La voisine la plus proche de cette touche, sur ce clavier-ci.
  const voisine = Math.min(...profil.hz.filter((_, j) => j !== i).map((f) => Math.abs(ecartCirculaire(f, profil.hz[i]!))))
  return ecarts[i]! <= Math.min(TOLERANCE_TOUCHE, voisine * PART_DU_CHEMIN) ? rang(TOUCHES_BLANCHES[i]!) : null
}

export function virgule(n: number, decimales: number): string {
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
