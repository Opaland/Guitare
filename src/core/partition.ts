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
