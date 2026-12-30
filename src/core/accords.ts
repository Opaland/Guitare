import { CORDES } from './guitare'
import { ecartCirculaire, type ProfilClavier } from './instruments'
import { frequence, LA_REFERENCE, rang } from './notes'
import { TOLERANCE_DECALE, TOUCHES_BLANCHES } from './piano'

/**
 * Les « accords magiques » : Do, Sol, La mineur, Fa, joués dans cet ordre et
 * en boucle.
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

/** Durée d'un temps, en secondes. Quatre temps par accord, à un tempo où un enfant a le temps de trouver sa touche. */
export const TEMPS = 0.85

/** L'accord change pendant que le doigt descend : un temps de retard ne se punit pas (en millisecondes). */
export const RETARD_TOLERE = TEMPS * 1000

/**
 * Sans un geste sur l'écran pendant ce temps (en millisecondes), la ronde s'arrête à la fin de son tour. Long : on joue
 * aussi sur le vrai clavier, sans toucher l'écran (#149).
 */
export const RONDE_SANS_PERSONNE = 5 * 60_000

/** Où en est la ronde quand l'enfant touche. */
export interface MomentDeLaRonde {
  /** L'accord qui sonne. */
  id: Accord['id']
  /** Celui d'avant ; null au tout premier. */
  precedent: Accord['id'] | null
  /** Millisecondes depuis que l'accord a changé. */
  depuis: number
  /** Combien d'accords ont sonné avant lui depuis que la ronde tourne : 0 pour le premier. */
  passage: number
}

/** Ce que l'enfant a réussi depuis que la ronde tourne. */
export interface PartieDeRonde {
  /** Les accords dont il a trouvé la touche, dans le tour qu'il est en train de réussir. */
  trouves: readonly Accord['id'][]
  etoiles: number
  /** Le passage le plus avancé où il a trouvé une touche ; −1 au départ. */
  dernier: number
  /** Le tour récompensé va jusqu'à ce passage, compris : ce qu'on y touche encore ne vaut pas pour le suivant. */
  fini: number
}

export const DEBUT_DE_RONDE: PartieDeRonde = { trouves: [], etoiles: 0, dernier: -1, fini: -1 }

/**
 * L'enfant touche une note pendant la ronde (#141).
 *
 * La bonne touche est la note du chef de l'accord en cours, celle que la consigne demande — en version parent aussi :
 * le parent joue les trois touches, l'enfant garde le chef. Juste après un changement, celle de l'accord d'avant compte encore.
 *
 * Un tour est réussi quand les quatre touches ont été trouvées, chacune sous son accord. Un accord manqué ne retire
 * rien : il se rattrape au passage suivant. L'étoile gagnée, le même accord retouché se fête encore, mais ne compte
 * pas pour le tour d'après : cinq étoiles demandent cinq tours.
 */
export function toucherLaRonde(partie: PartieDeRonde, midi: number, moment: MomentDeLaRonde): { bonne: boolean; partie: PartieDeRonde } {
  const acceptes = moment.precedent !== null && moment.depuis <= RETARD_TOLERE ? [moment.id, moment.precedent] : [moment.id]
  const trouve = acceptes.find((id) => accord(id).fondamentale === midi)
  if (trouve === undefined) return { bonne: false, partie }
  const passage = trouve === moment.id ? moment.passage : moment.passage - 1
  if (passage <= partie.fini) return { bonne: true, partie }
  const dernier = Math.max(partie.dernier, passage)
  const trouves = partie.trouves.includes(trouve) ? partie.trouves : [...partie.trouves, trouve]
  return { bonne: true, partie: trouves.length === RONDE.length ? { trouves: [], etoiles: partie.etoiles + 1, dernier, fini: dernier } : { ...partie, trouves, dernier } }
}

/**
 * Le clavier appris sonne-t-il à côté de la ronde (#139) ? Une seule touche trop loin de ce que l'écran joue suffit :
 * chacune des sept sert à un accord. L'octave ne compte pas.
 */
export function clavierDecale(profil: ProfilClavier | null, la = LA_REFERENCE): boolean {
  // Un millième de marge : les fréquences gardées sont arrondies.
  return profil !== null && profil.hz.some((hz, i) => Math.abs(ecartCirculaire(hz, frequence(TOUCHES_BLANCHES[i]!, la))) > TOLERANCE_DECALE + 0.001)
}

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
