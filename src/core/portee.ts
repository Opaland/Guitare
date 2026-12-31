import { rangBlanche } from './morceaux'
import { estCouche, hauteurRonde, largeurRonde, lignesVisibles, placePourUneRangee } from './partition'

/**
 * La vraie portée, au choix du parent : les mêmes ronds et les mêmes lapins, posés sur les cinq lignes ou entre elles,
 * en clé de sol. Un degré est un demi-interligne : 0 = la ligne du bas (Mi), 1 = l'espace au-dessus (Fa), 8 = la ligne
 * du haut (Fa aigu).
 */
const MI_DE_LA_LIGNE_DU_BAS = 64
export const LIGNES_DE_PORTEE = [0, 2, 4, 6, 8] as const
/** La ligne où s'enroule la clé de sol : la deuxième, celle du Sol. */
export const LIGNE_DE_LA_CLE = 2

export const degre = (midi: number) => rangBlanche(midi) - rangBlanche(MI_DE_LA_LIGNE_DU_BAS)

/** Les petites lignes ajoutées pour une note hors de la portée : une pour le Do du milieu, deux pour le La et le Sol graves. */
export function lignesAjoutees(midi: number): number[] {
  const d = degre(midi)
  const lignes: number[] = []
  for (let l = -2; l >= d; l -= 2) lignes.push(l)
  for (let l = 10; l <= d; l += 2) lignes.push(l)
  return lignes
}

/** La clé de sol, en interlignes : ce qu'elle prend au-dessus et au-dessous de sa ligne, et la place qu'on lui laisse à gauche. */
export const CLE = { dessus: 4.39, dessous: 2.63, place: 2.8 } as const

/** Un rond d'un temps, à l'échelle 1 : c'est lui qui remplit un interligne. */
const ROND = hauteurRonde(MI_DE_LA_LIGNE_DU_BAS, 1)
/** Ce qu'il faut entre deux portées pour qu'une note cerclée ne touche pas la suivante. */
export const ENTRE_PORTEES = 20
/** L'espace entre deux ronds, en interlignes : assez pour l'anneau de la note à jouer, sans éparpiller la ligne. */
const ECART_AU_MOINS = 0.3
const ECART_AU_PLUS = 0.7
/** Ce que les mots chantés ajoutent sous une rangée. */
export const PLACE_DES_MOTS = 32
/** Petit téléphone tenu droit : au micro, ce qu'on entend s'ajoute entre l'instrument et « Écouter ». */
const PLACE_DU_MICRO = 36

type NoteDessinee = { midi: number; temps: number }

export interface Portee {
  /** L'écart entre deux lignes, en pixels : la taille d'un rond. */
  interligne: number
  /** La hauteur d'une rangée, clé et petites lignes comprises. */
  hauteur: number
  /** Où est la ligne du bas, depuis le haut de la rangée. */
  bas: number
  /** Combien de portées l'écran montre à la fois. */
  combien: number
  echelle: number
  /** Par ligne, l'espace entre deux ronds : ils s'étalent quand il y a la place. */
  ecarts: number[]
  /** De combien descendre un rond depuis le milieu de sa rangée. */
  decalage: (midi: number) => number
}

/**
 * Une seule portée pour tout le morceau : la même note est au même endroit, à la même taille, sur chacune de ses lignes.
 * `disponible` : la largeur d'une ligne ; `hauteurMax` : la place de toutes les rangées ensemble ; `mots` : ce que les
 * paroles ajoutent sous chaque rangée ; `auPlus` : le nombre de rangées à ne pas dépasser.
 */
export function placerSurPortee(lignes: readonly (readonly NoteDessinee[])[], disponible: number, hauteurMax: number, mots = 0, auPlus = 1, grossi = 1): Portee {
  /** Les ronds d'une ligne, en interlignes. */
  const ronds = lignes.map((l) => l.reduce((a, n) => a + largeurRonde(n.midi, n.temps), 0) / ROND)
  const large = Math.max(...lignes.map((l, i) => ronds[i]! + (l.length - 1) * ECART_AU_MOINS)) + CLE.place
  const degres = lignes.flat().map((n) => degre(n.midi))
  // En interlignes, depuis la ligne du bas.
  const dessus = Math.max(1 + CLE.dessus, (Math.max(...degres) + 1) / 2)
  const dessous = Math.max(CLE.dessous - 1, (1 - Math.min(...degres)) / 2)
  const interligne = Math.min(ROND * 0.75 * grossi, disponible / large, (hauteurMax - mots) / (dessus + dessous))
  const hauteur = (dessus + dessous) * interligne
  const echelle = interligne / ROND
  return {
    interligne,
    hauteur,
    bas: dessus * interligne,
    combien: Math.max(1, Math.min(auPlus, Math.floor((hauteurMax + ENTRE_PORTEES) / (hauteur + mots + ENTRE_PORTEES)))),
    echelle,
    ecarts: lignes.map((l, i) => Math.min(ECART_AU_PLUS * interligne, (disponible - (ronds[i]! + CLE.place) * interligne) / Math.max(1, l.length - 1))),
    decalage: (midi) => (dessus - degre(midi) / 2) * interligne - hauteur / 2,
  }
}

/** La place de toutes les rangées de portée ensemble : celle qu'auraient prise les rangées de ronds. */
export function placePourLesPortees(largeur: number, hauteur: number, chantee: boolean): number {
  const rangees = (placePourUneRangee(largeur, hauteur, chantee) + (chantee ? PLACE_DES_MOTS : 0)) * lignesVisibles(hauteur)
  return rangees - (hauteur <= 720 && !estCouche(largeur, hauteur) ? PLACE_DU_MICRO : 0)
}

/** De combien une petite ligne dépasse du rond : jamais jusqu'à celle d'à côté, sinon elles feraient une sixième ligne. */
export const debordDesPetitesLignes = (ecart: number) => Math.min(7, ecart * 0.35)
