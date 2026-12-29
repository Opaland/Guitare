import { rangBlanche } from './morceaux'

/**
 * Combien de lignes de la partition on montre à la fois. Sur un téléphone, la ligne
 * en cours et la suivante : au-delà, la note à jouer et l'instrument ne tiennent plus
 * ensemble à l'écran (revue globale, P1). Un écran haut (tablette tenue droite) a la
 * place d'en montrer davantage (revue du lot 6).
 */
export function lignesVisibles(hauteurEcran: number): number {
  if (hauteurEcran >= 1100) return 4
  if (hauteurEcran >= 820) return 3
  return 2
}

/** Sur une tablette tenue droite, les ronds grandissent avec l'écran (revue du lot 9b). */
export function grossissement(largeurEcran: number, hauteurEcran: number): number {
  return largeurEcran >= 700 && hauteurEcran >= 900 ? 1.5 : 1
}

/** Largeur disponible pour une ligne de ronds : l'écran moins les marges de la page et de la carte. */
export function placePourUneLigne(largeurEcran: number, grossi = 1): number {
  return Math.max(200, Math.min(288 * grossi, largeurEcran - 72))
}

/** Hauteur sous laquelle un écran plus large que haut est un téléphone couché (même seuil dans `styles.css`). */
export const HAUTEUR_COUCHE = 620

/** Téléphone couché, ou petite tablette couchée : pas assez de hauteur pour empiler la partition et l'instrument. */
export function estCouche(largeur: number, hauteur: number): boolean {
  return largeur > hauteur && hauteur <= HAUTEUR_COUCHE
}

/**
 * Taille des mots d'une ligne chantée : la plus grande où deux mots voisins gardent `ecart` px entre
 * eux. `largeurs` : chaque mot à la taille `taille` ; `centres` : le milieu de sa note. La police est
 * celle du téléphone, plus ou moins large : on mesure, on ne suppose pas (CI du lot 22).
 */
export function tailleDesMots(largeurs: readonly number[], centres: readonly number[], taille = 14, ecart = 6): number {
  const tient = largeurs.slice(1).map((l, i) => (centres[i + 1]! - centres[i]! - ecart) / ((l + largeurs[i]!) / 2))
  return Math.floor(Math.min(1, ...tient) * taille * 10) / 10
}

/** La grosse corde de Mi est « l'ours » : même couleur que la petite, mais avec deux oreilles. */
export const estOurs = (midi: number) => midi < 52

/** Ce qui se dessine d'une note : sa hauteur et sa durée en temps. */
type NoteDessinee = { midi: number; temps: number }

/** L'écart entre deux ronds, à l'échelle 1. */
export const ECART = 12

/** Largeur d'un rond à l'échelle 1 : plus gros pour l'ours, allongé pour une note longue, plus petit pour une courte. */
export function largeurRonde(midi: number, temps: number): number {
  const base = estOurs(midi) ? 66 : 56
  return temps >= 4 ? base * 2.4 : temps >= 2 ? base * 1.7 : temps > 1 ? base * 1.35 : temps < 1 ? base * 0.72 : base
}

/** Hauteur d'un rond à l'échelle 1 : une note courte est plus petite. */
export function hauteurRonde(midi: number, temps: number): number {
  return largeurRonde(midi, 1) * (temps < 1 ? 0.72 : 1)
}

/** De combien de pixels un rond monte par touche blanche. Du Do au Sol, 8 px : assez pour se voir en gris, sans pousser l'instrument hors d'un petit téléphone. */
export const PAS_DE_MONTEE = 2
/** Du Do au Do aigu. Les deux Mi de la guitare, deux fois plus loin l'un de l'autre, n'en demandent pas plus. */
export const MONTEE_MAXIMALE = 14

/**
 * De combien chaque rond d'une ligne monte, en pixels : plus la note est aiguë, plus il est haut, comme sur une
 * portée. En gris, le Do et le Sol du piano de la famille sont le même dessin (#147). Le plus grave de la ligne ne monte pas.
 */
export function monteesDeLaLigne(ligne: readonly { midi: number }[]): number[] {
  const rangs = ligne.map((n) => rangBlanche(n.midi))
  const bas = Math.min(...rangs)
  const pas = Math.min(PAS_DE_MONTEE, MONTEE_MAXIMALE / Math.max(1, Math.max(...rangs) - bas))
  return rangs.map((r) => (r - bas) * pas)
}

/**
 * La place d'une ligne : la hauteur de l'ensemble des ronds, et le décalage de chacun (vers le bas) depuis le
 * milieu de la ligne pour que l'ensemble y soit centré.
 */
export function placerLaLigne(ligne: readonly NoteDessinee[], echelle: number, grossi = 1): { hauteur: number; decalages: number[] } {
  const montees = monteesDeLaLigne(ligne).map((m) => m * grossi)
  const demies = ligne.map((n) => (hauteurRonde(n.midi, n.temps) * echelle) / 2)
  const dessus = Math.max(...montees.map((m, i) => m + demies[i]!))
  const dessous = Math.max(...montees.map((m, i) => demies[i]! - m))
  return { hauteur: dessus + dessous, decalages: montees.map((m) => (dessus - dessous) / 2 - m) }
}

/** Réduit une ligne trop longue pour qu'elle tienne sur un petit téléphone sans passer à la ligne. */
export function echelleDeLigne(ligne: readonly NoteDessinee[], disponible = 288, grossi = 1): number {
  const besoin = ligne.reduce((a, n) => a + largeurRonde(n.midi, n.temps), 0) + (ligne.length - 1) * ECART
  return Math.min(grossi, disponible / besoin)
}

/** Le milieu de chaque note depuis le début de la ligne, à cette échelle : là se centre son mot. */
export function centresDesNotes(ligne: readonly NoteDessinee[], echelle: number): number[] {
  let x = 0
  return ligne.map((n) => {
    const large = largeurRonde(n.midi, n.temps) * echelle
    x += large + ECART * echelle
    return x - ECART * echelle - large / 2
  })
}
