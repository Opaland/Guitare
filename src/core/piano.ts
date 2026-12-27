import { midiDe, nom, rang, type NomDeNote } from './notes'

/** Les sept touches blanches, du Do du milieu au Si. */
export const TOUCHES_BLANCHES = [60, 62, 64, 65, 67, 69, 71] as const

/** Un clavier numérique est juste à quelques centièmes près ; 10 laisse la marge du micro. */
export const TOLERANCE_JUSTE = 10
/** Au-delà de 25 centièmes, on l'entend en jouant avec un autre instrument. */
export const TOLERANCE_DECALE = 25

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

/** Sous « Trop haut » : un clavier n'a pas de mécanique, le geste est d'aller voir s'il convient quand même (règle 3). */
export const GESTE_TOUCHE_FAUSSE = 'Rien à tourner sur un clavier. Un clavier un peu décalé, ou un jouet, peut très bien servir : le contrôle le dit, et l’application peut l’apprendre tel qu’il est.'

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
  titre: string
  explication: string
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
  const base = { moyenne, dispersion, demiTons: memeDecalage ? demiTons : 0 }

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
