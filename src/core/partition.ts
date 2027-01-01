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

/** Au piano, sous le Do du milieu : le Si et le Sol graves s'annoncent ainsi, sans quoi ils se disent comme les aigus (#205). */
export const estGrave = (midi: number) => midi < 60

/** Ce qui se dessine d'une note : sa hauteur et sa durée en temps. */
type NoteDessinee = { midi: number; temps: number }

/** L'écart le plus petit entre deux ronds, à l'échelle 1. */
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

/** De combien un rond monte quand on passe à la touche voisine : assez pour se voir en gris (#179). */
export const PAS_DE_MONTEE = 6
/** Sur un petit téléphone, un peu moins : les ronds, les mots et les touches y gardent leur place. */
export const PAS_SERRE = 5
/** Une touche que le morceau saute ne monte que de cela : du Sol grave au Do de « Frère Jacques », personne ne joue. */
export const PAS_SAUTE = 2
/** Et pas plus de tant de touches : les deux Mi de la guitare, une octave et demie plus loin, n'en demandent pas plus. */
export const SAUT_MAXIMAL = 4

/**
 * De combien monte chaque note de ces notes-là, en pixels : plus elle est aiguë, plus elle est haute, comme sur une
 * portée. En gris, le Do et le Sol du piano de la famille sont le même dessin (#147). La plus grave ne monte pas.
 * On donne le morceau entier : une même note a alors la même hauteur sur toutes ses lignes (#179).
 */
export function monteesDe(notes: readonly { midi: number }[], pas = PAS_DE_MONTEE): Map<number, number> {
  const midis = [...new Set(notes.map((n) => n.midi))].sort((a, b) => a - b)
  let montee = 0
  return new Map(midis.map((midi, i) => {
    if (i > 0) montee += pas + PAS_SAUTE * Math.min(SAUT_MAXIMAL, rangBlanche(midi) - rangBlanche(midis[i - 1]!) - 1)
    return [midi, montee]
  }))
}

/** Même quand la hauteur manque, un rond qui avait la place d'être gros garde 48 px : l'enfant s'y repère. */
export const PLANCHER = 48 / 56

/**
 * La hauteur qu'une rangée de ronds peut prendre, sans ses mots : la note à jouer, sa touche et « Écouter » restent
 * ensemble à l'écran. C'est la place réelle, partagée entre les lignes montrées : tout ce qui n'est pas une rangée a été
 * mesuré dans une police large (`styles.css`, #179). Une ligne sans paroles récupère la place des mots.
 */
export function placePourUneRangee(largeur: number, hauteur: number, chantee: boolean): number {
  const sansMots = chantee ? 0 : 20
  // Couché, l'instrument est à côté : seule la partition doit tenir.
  if (estCouche(largeur, hauteur)) return 77 + (hauteur - 320) / 2 + sansMots
  // Jusqu'à 720 px, le clavier rend 28 % de ce que l'écran perd.
  if (hauteur <= 720) return 83 + 0.36 * (hauteur - 568) + sansMots
  return (hauteur - (hauteur <= 1000 ? 466 : 490)) / lignesVisibles(hauteur) - 32 + sansMots
}

/**
 * La place du morceau entier. Une seule échelle de hauteurs pour toutes ses lignes : le centre d'une note est à la même
 * hauteur d'une ligne à l'autre, et quand on ne joue qu'une ligne (#179). La taille des ronds, elle, est celle de chaque
 * ligne : la plus longue ne rapetisse pas les autres, l'enfant se repère à la couleur et au signe. `hauteur` : celle d'une
 * rangée ; `decalage` : de combien descendre un rond depuis le milieu de sa rangée ; `echelles` et `ecarts` (l'espace
 * entre les ronds) : par ligne.
 */
export function placerLeMorceau(lignes: readonly (readonly NoteDessinee[])[], disponible = 288, grossi = 1, hauteurMax = Infinity): { echelles: number[]; hauteur: number; decalage: (midi: number) => number; ecarts: number[] } {
  const naturelles = lignes.map((l) => echelleDeLigne(l, disponible, grossi))
  const mesurer = (pas: number, plafond: number) => {
    const montees = new Map([...monteesDe(lignes.flat(), pas)].map(([midi, m]) => [midi, m * grossi]))
    const echelles = naturelles.map((e) => Math.min(e, plafond))
    const ronds = lignes.flatMap((ligne, l) => ligne.map((n) => ({ montee: montees.get(n.midi)!, demie: (hauteurRonde(n.midi, n.temps) * echelles[l]!) / 2 })))
    // Ce que les ronds prennent au-dessus et au-dessous de la note la plus grave.
    const dessus = Math.max(...ronds.map((r) => r.montee + r.demie))
    const dessous = Math.max(...ronds.map((r) => r.demie - r.montee))
    return { echelles, hauteur: dessus + dessous, decalage: (midi: number) => (dessus - dessous) / 2 - montees.get(midi)! }
  }
  // Trop haut ? On serre d'abord la montée, puis les plus gros ronds seulement, jusqu'au plancher.
  let plafond = Math.max(...naturelles)
  const pas = mesurer(PAS_DE_MONTEE, plafond).hauteur <= hauteurMax ? PAS_DE_MONTEE : PAS_SERRE
  // Si même le plancher ne suffit pas, inutile de rapetisser un rond qui ne gagne rien.
  const visee = Math.max(hauteurMax, mesurer(pas, PLANCHER).hauteur)
  while (plafond > PLANCHER && mesurer(pas, plafond).hauteur > visee) plafond = Math.max(PLANCHER, plafond - 0.01)
  const place = mesurer(pas, plafond)
  // Une ligne aux ronds serrés garde la largeur qu'elle avait : ses mots aussi.
  const ecarts = lignes.map((l, i) => {
    const ronds = l.reduce((a, n) => a + largeurRonde(n.midi, n.temps), 0)
    const largeur = (ronds + (l.length - 1) * ECART) * naturelles[i]!
    return l.length > 1 ? (largeur - ronds * place.echelles[i]!) / (l.length - 1) : 0
  })
  return { ...place, ecarts }
}

/** Réduit une ligne trop longue pour qu'elle tienne sur un petit téléphone sans passer à la ligne. */
export function echelleDeLigne(ligne: readonly NoteDessinee[], disponible = 288, grossi = 1): number {
  const besoin = ligne.reduce((a, n) => a + largeurRonde(n.midi, n.temps), 0) + (ligne.length - 1) * ECART
  return Math.min(grossi, disponible / besoin)
}

/** Le milieu de chaque note depuis le début de la ligne, à cette échelle et avec cet écart : là se centre son mot. */
export function centresDesNotes(ligne: readonly NoteDessinee[], echelle: number, ecart = ECART * echelle): number[] {
  let x = 0
  return ligne.map((n) => {
    const large = largeurRonde(n.midi, n.temps) * echelle
    x += large + ecart
    return x - ecart - large / 2
  })
}
