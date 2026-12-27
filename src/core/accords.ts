import { CORDES } from './guitare'
import { rang } from './notes'

/**
 * Les « accords magiques » : Do, Sol, La mineur, Fa. Joués dans cet ordre et
 * en boucle, ces quatre accords accompagnent des centaines de chansons.
 *
 * Chaque accord existe en deux versions à la guitare : la version complète
 * pour le parent, et une version « trois cordes fines » où l'enfant gratte
 * seulement les cordes 3, 2 et 1 avec zéro, un ou deux doigts.
 */

/** Une case par corde, de la 6e (grosse) à la 1re (fine) : −1 = ne pas gratter, 0 = à vide. */
export type Doigte = readonly [number, number, number, number, number, number]

export interface Accord {
  id: 'do' | 'sol' | 'lam' | 'fa' | 'mim'
  nom: string
  nomComplet: string
  /** La « note du chef » : celle qui donne son nom et sa couleur à l'accord. */
  fondamentale: number
  mineur: boolean
  /** Les trois touches du clavier, entre le Do du milieu et le Si : la main ne bouge pas. */
  clavier: readonly [number, number, number]
  guitare: { complet: Doigte; facile: Doigte }
  /** Ce qu'il faut savoir avant de le montrer à un enfant de 4 ans. */
  conseil: string
}

export const ACCORDS: readonly Accord[] = [
  {
    id: 'do',
    nom: 'Do',
    nomComplet: 'Do majeur',
    fondamentale: 60,
    mineur: false,
    clavier: [60, 64, 67],
    guitare: { complet: [-1, 3, 2, 0, 1, 0], facile: [-1, -1, -1, 0, 1, 0] },
    conseil: 'Version enfant : un seul doigt, sur la 2e corde, juste derrière la première barrette. C’est le premier accord « avec un doigt » : s’il n’y arrive pas encore, posez le doigt vous-même pendant qu’il gratte.',
  },
  {
    id: 'sol',
    nom: 'Sol',
    nomComplet: 'Sol majeur',
    fondamentale: 67,
    mineur: false,
    clavier: [62, 67, 71],
    guitare: { complet: [3, 2, 0, 0, 0, 3], facile: [-1, -1, -1, 0, 0, 3] },
    conseil: 'Version enfant : un seul doigt, sur la corde la plus fine, à la troisième case. Plus loin sur le manche : posez le doigt pour lui si sa main est trop petite.',
  },
  {
    id: 'lam',
    nom: 'La m',
    nomComplet: 'La mineur',
    fondamentale: 69,
    mineur: true,
    clavier: [60, 64, 69],
    guitare: { complet: [-1, 0, 2, 2, 1, 0], facile: [-1, -1, -1, 2, 1, 0] },
    conseil: 'Deux doigts à poser : à 4 ans, c’est trop tôt pour sa main. C’est vous qui les posez, ou qui jouez l’accord, pendant qu’il gratte.',
  },
  {
    id: 'fa',
    nom: 'Fa',
    nomComplet: 'Fa majeur',
    fondamentale: 65,
    mineur: false,
    clavier: [60, 65, 69],
    guitare: { complet: [-1, -1, 3, 2, 1, 1], facile: [-1, -1, -1, 2, 1, 1] },
    conseil: 'Le plus difficile des quatre, même pour un adulte : un doigt couché sur deux cordes, et un autre à côté. Si vous le tentez à la guitare, c’est vous qui les posez ; sinon, gardez-le pour plus tard. Au clavier, il est aussi facile que les autres.',
  },
  {
    id: 'mim',
    nom: 'Mi m',
    nomComplet: 'Mi mineur',
    fondamentale: 64,
    mineur: true,
    clavier: [64, 67, 71],
    guitare: { complet: [0, 2, 2, 0, 0, 0], facile: [-1, -1, -1, 0, 0, 0] },
    conseil: 'L’accord sans aucun doigt : les trois cordes fines grattées à vide. C’est par lui qu’un enfant de 4 ans commence.',
  },
]

export function accord(id: Accord['id']): Accord {
  return ACCORDS.find((a) => a.id === id)!
}

/** La ronde magique, dans l'ordre. */
export const RONDE: readonly Accord['id'][] = ['do', 'sol', 'lam', 'fa']

/** Les notes que sonne un doigté, de la corde grave à la corde aiguë. */
export function notesDuDoigte(doigte: Doigte): number[] {
  return doigte.flatMap((caseJouee, i) => (caseJouee < 0 ? [] : [CORDES[i]!.midi + caseJouee]))
}

/** Les trois notes (rangs 0–11) d'un accord : fondamentale, tierce, quinte. */
export function notesTheoriques(a: Accord): number[] {
  const f = rang(a.fondamentale)
  return [f, (f + (a.mineur ? 3 : 4)) % 12, (f + 7) % 12]
}

/** Nombre de doigts de la main gauche (un barré compte pour un). */
/** Les cordes (indices 0 à 5) couvertes par un barré à la première case, s'il y en a un. */
export function barre(doigte: Doigte): number[] {
  const cordes = doigte.flatMap((c, i) => (c === 1 ? [i] : []))
  return cordes.length > 1 && cordes[cordes.length - 1]! - cordes[0]! === cordes.length - 1 ? cordes : []
}

export function doigts(doigte: Doigte): number {
  const appuyees = doigte.filter((c) => c > 0)
  const premiereCase = appuyees.filter((c) => c === 1).length
  return appuyees.length - (premiereCase > 1 ? premiereCase - 1 : 0)
}

/**
 * Ce que fait l'enfant à la guitare, écrit pour le parent. Appuyer sur une case
 * vient souvent vers 5 à 7 ans (étude du 26/12, E14 et E16) : un doigt se tente,
 * deux doigts ou un doigt couché sont pour la main du parent (revue globale, Cl1).
 */
export function consigneEnfant(a: Accord): string {
  const n = doigts(a.guitare.facile)
  if (n === 0) return 'Il gratte seulement les trois cordes fines, sans l’autre main.'
  if (n === 1) return 'Il gratte seulement les trois cordes fines. Le doigt de l’autre main : il essaie, sinon vous le posez pour lui.'
  return 'Il gratte seulement les trois cordes fines. Les doigts de l’autre main, c’est vous qui les posez.'
}
