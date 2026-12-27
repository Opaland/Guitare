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
