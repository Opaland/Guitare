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
