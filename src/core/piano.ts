import { midiDe, NOMS, nom, rang, type NomDeNote } from './notes'

/** Les sept touches blanches, du Do du milieu au Si. */
export const TOUCHES_BLANCHES = [60, 62, 64, 65, 67, 69, 71] as const

/** Un clavier numérique est juste à quelques centièmes près ; 10 laisse la marge du micro. */
export const TOLERANCE_JUSTE = 10
/** Au-delà de 25 centièmes, on l'entend en jouant avec un autre instrument. */
export const TOLERANCE_DECALE = 25

/** Dans un morceau au micro, une touche compte pour la note juste la plus proche (`suivi.ts`) : à un demi-chemin, c'est sa voisine. */
const DEMI_CHEMIN = 50
/** Le même piano mesuré deux jours de suite : +47, puis +53 (#138). */
const DERIVE = 6
/**
 * Au-delà, le micro peut prendre une touche pour sa voisine un autre jour, et le contrôle propose
 * d'apprendre le clavier : le demi-chemin, moins la dérive, moins la marge du micro. Appris, il a
 * de nouveau 40 centièmes de marge de chaque côté (`TOLERANCE_TOUCHE`).
 */
export const SEUIL_APPRENDRE = DEMI_CHEMIN - DERIVE - TOLERANCE_JUSTE

export type Justesse = 'juste' | 'un-peu-haut' | 'un-peu-bas' | 'trop-haut' | 'trop-bas'

export function justesse(cents: number): Justesse {
  if (Math.abs(cents) <= TOLERANCE_JUSTE) return 'juste'
  if (Math.abs(cents) <= TOLERANCE_DECALE) return cents > 0 ? 'un-peu-haut' : 'un-peu-bas'
  return cents > 0 ? 'trop-haut' : 'trop-bas'
}

export const MOT_JUSTESSE: Record<Justesse, string> = {
  juste: 'Juste',
  'un-peu-haut': 'Un peu trop haut',
  'un-peu-bas': 'Un peu trop bas',
  'trop-haut': 'Trop haut',
  'trop-bas': 'Trop bas',
}

/** Sous les ronds du contrôle : un signe, et ses mots une seule fois dessous (#136). Les mêmes mots que le bilan. */
export const SIGNES = [
  { signe: '✓', mot: 'juste' },
  { signe: '↑', mot: 'un peu haut' },
  { signe: '↓', mot: 'un peu bas' },
] as const

export function signeDe(cents: number): (typeof SIGNES)[number] {
  return justesse(cents) === 'juste' ? SIGNES[0] : cents > 0 ? SIGNES[1] : SIGNES[2]
}

/** Sous « Trop haut » : un clavier n'a pas de mécanique, le geste est d'aller voir s'il convient quand même (règle 3). */
export const GESTE_TOUCHE_FAUSSE = 'Rien à tourner sur un clavier. Un clavier un peu décalé, ou un jouet, peut très bien servir : le contrôle le dit, et propose de l’apprendre tel qu’il est si les morceaux en ont besoin.'

/** Une touche contrôlée : celle qu'on a demandée, et ce que le micro a entendu. */
export interface Mesure {
  /** Rang de la note demandée (0 = Do … 11 = Si). */
  demandee: number
  hz: number
}

export interface Lecture {
  /** Note entendue (rang 0–11). */
  entendue: number
  nomEntendu: NomDeNote
  /** Décalage en demi-tons entiers entre la touche demandée et la note entendue (−6 à +5). */
  demiTons: number
  /** Écart fin à la note entendue, en centièmes. */
  cents: number
}

export function lire(mesure: Mesure, la?: number): Lecture {
  const exact = midiDe(mesure.hz, la)
  const midi = Math.round(exact)
  const entendue = rang(midi)
  const demiTons = ((entendue - mesure.demandee + 18) % 12) - 6
  return { entendue, nomEntendu: nom(midi), demiTons, cents: 100 * (exact - midi) }
}

export type Diagnostic = 'juste' | 'decale' | 'transpose' | 'inegal'

export interface Bilan {
  diagnostic: Diagnostic
  /** Écart moyen en centièmes (signé). */
  moyenne: number
  /** Plus grand écart entre deux touches, en centièmes. */
  dispersion: number
  /** Demi-tons de transposition, si toutes les touches sont décalées pareil. */
  demiTons: number
  /** Vrai si, dans les morceaux au micro, chaque touche sera prise pour elle-même, un autre jour aussi. */
  auMicro: boolean
  titre: string
  explication: string
}

/** Ce que le bilan dit des morceaux (#138). */
export const MOT_AU_MICRO = {
  oui: 'Dans les morceaux, le micro reconnaîtra ses touches.',
  risque: 'Tel quel, dans les morceaux, le micro risque de prendre une touche pour sa voisine.',
  transpose: 'Tel quel, dans les morceaux, le micro prendra chaque touche pour une autre note.',
} as const

export function motAuMicro(b: Pick<Bilan, 'diagnostic' | 'auMicro'>): string {
  return b.auMicro ? MOT_AU_MICRO.oui : b.diagnostic === 'transpose' ? MOT_AU_MICRO.transpose : MOT_AU_MICRO.risque
}

/** « le Do, le Ré et le Mi ». */
function direTouches(rangs: readonly number[]): string {
  const noms = rangs.map((r) => `le ${NOMS[r]}`)
  return noms.length < 2 ? noms.join('') : `${noms.slice(0, -1).join(', ')} et ${noms.at(-1)}`
}

/** Ce que les touches contrôlées disent du clavier. Il en faut au moins trois. */
export function bilan(mesures: Mesure[], la?: number, guitareJouet = false): Bilan | null {
  if (mesures.length < 3) return null
  const lectures = mesures.map((m) => lire(m, la))
  const cents = lectures.map((l) => l.cents)
  const moyenne = cents.reduce((a, b) => a + b, 0) / cents.length
  const dispersion = Math.max(...cents) - Math.min(...cents)
  const demiTons = lectures[0]!.demiTons
  const memeDecalage = lectures.every((l) => l.demiTons === demiTons)
  const base = { moyenne, dispersion, demiTons: memeDecalage ? demiTons : 0, auMicro: lectures.every((l) => l.demiTons === 0 && Math.abs(l.cents) <= SEUIL_APPRENDRE) }

  if (!memeDecalage) {
    return {
      ...base,
      diagnostic: 'inegal',
      titre: 'Des touches ne donnent pas la bonne note',
      explication:
        'Certaines touches sonnent une autre note que celle attendue. Vérifiez que vous appuyez bien sur les touches montrées (le Do est à gauche des deux touches noires), puis recommencez. Si c’étaient les bonnes, c’est le clavier qui est fait ainsi.',
    }
  }
  if (demiTons !== 0) {
    const n = Math.abs(demiTons)
    return {
      ...base,
      diagnostic: 'transpose',
      titre: `Le clavier est décalé de ${n} demi-ton${n > 1 ? 's' : ''}`,
      explication: `Toutes les touches sonnent ${n} demi-ton${n > 1 ? 's' : ''} trop ${demiTons > 0 ? 'haut' : 'bas'}. Sur un clavier électronique, c'est presque toujours un réglage « Transpose » ou « Tune » resté activé : remettez-le à zéro (ou éteignez puis rallumez le clavier) et recommencez. Un piano-jouet, lui, ne se règle pas : il peut être appris tel qu'il est.`,
    }
  }
  if (dispersion > 2 * TOLERANCE_DECALE) {
    return {
      ...base,
      diagnostic: 'inegal',
      titre: 'Les touches ne sont pas justes entre elles',
      explication:
        'Certaines touches sont trop hautes, d’autres trop basses. Un clavier-jouet ne se règle pas : il convient pour apprendre les gestes et les couleurs, moins pour jouer avec la guitare.',
    }
  }
  if (Math.abs(moyenne) > TOLERANCE_JUSTE) {
    return {
      ...base,
      diagnostic: 'decale',
      titre: `Le clavier est un peu trop ${moyenne > 0 ? 'haut' : 'bas'} partout`,
      explication: `Toutes les touches sont décalées d'environ ${Math.round(Math.abs(moyenne))} centièmes de demi-ton dans le même sens. Seul, le clavier sonne bien.${guitareJouet ? '' : ' Pour jouer avec la guitare, accordez la guitare sur le clavier.'}`,
    }
  }
  // Juste en moyenne, sauf une ou deux touches que le micro prendrait pour leur voisine : « il convient très bien »
  // se contredirait deux lignes plus bas. Elles penchent du même côté, sinon la dispersion les aurait dites inégales.
  const ecartees = lectures.flatMap((l, i) => (Math.abs(l.cents) > SEUIL_APPRENDRE ? [i] : []))
  if (ecartees.length > 0) {
    const touches = direTouches(ecartees.map((i) => mesures[i]!.demandee))
    return {
      ...base,
      diagnostic: 'juste',
      titre: `Votre clavier est assez juste, sauf ${touches}`,
      explication: `${touches[0]!.toUpperCase()}${touches.slice(1)} ${ecartees.length > 1 ? 'sonnent' : 'sonne'} trop ${cents[ecartees[0]!]! > 0 ? 'haut' : 'bas'}. C’est courant sur un petit clavier et cela ne se règle pas.`,
    }
  }
  if (cents.some((c) => Math.abs(c) > TOLERANCE_JUSTE)) {
    // Même verdict que « Quelle note je joue ? » touche par touche (revue du lot 2).
    return {
      ...base,
      diagnostic: 'juste',
      titre: 'Votre clavier est assez juste',
      explication:
        'Les touches donnent les bonnes notes, mais certaines sont un peu trop hautes et d’autres un peu trop basses. C’est courant sur un petit clavier et cela ne se règle pas : pour apprendre, il convient très bien.',
    }
  }
  return {
    ...base,
    diagnostic: 'juste',
    titre: 'Votre clavier est juste',
    explication: `Les touches contrôlées donnent les bonnes notes. Rien à régler${guitareJouet ? '.' : ' : c’est la guitare qu’il faudra accorder de temps en temps, pas lui.'}`,
  }
}
