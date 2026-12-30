import type { Morceau } from './morceaux'
import { STOCKAGE, type Stockage } from './stockage'

/** Les étoiles gagnées, gardées sur l'appareil. Une étoile par morceau joué jusqu'au bout. */
const CLE = 'doremi.etoiles'
/** La dernière ligne jouée de chaque morceau appris une ligne à la fois (séance du jour, lot 21). */
const CLE_LIGNES = 'doremi.lignes'
/** Celles des jeux d'oreille, à part : la séance du jour lit les autres pour savoir quels morceaux sont sus (#178). */
const CLE_JEUX = 'doremi.etoiles-jeux'

export type JeuDOreille = 'voix' | 'echo' | 'tambour'

function lireComptes(cle: string, stockage: Stockage | undefined): Record<string, number> {
  try {
    const brut: unknown = JSON.parse(stockage?.getItem(cle) ?? '{}')
    if (typeof brut !== 'object' || brut === null || Array.isArray(brut)) return {}
    return Object.fromEntries(Object.entries(brut).filter((e): e is [string, number] => Number.isInteger(e[1]) && (e[1] as number) > 0))
  } catch {
    return {}
  }
}

export const lireEtoiles = (stockage: Stockage | undefined = STOCKAGE): Record<string, number> => lireComptes(CLE, stockage)
export const lireLignes = (stockage: Stockage | undefined = STOCKAGE): Record<string, number> => lireComptes(CLE_LIGNES, stockage)

/** La ligne `ligne` (à partir de 1) est jouée : on ne recule jamais. */
export function retenirLigne(m: Morceau, ligne: number, stockage: Stockage | undefined = STOCKAGE): void {
  const lignes = lireLignes(stockage)
  try {
    stockage?.setItem(CLE_LIGNES, JSON.stringify({ ...lignes, [m.id]: Math.max(lignes[m.id] ?? 0, ligne) }))
  } catch {
    /* navigateur qui refuse : la même ligne sera reproposée */
  }
}

export const lireEtoilesDuJeu = (jeu: JeuDOreille, stockage: Stockage | undefined = STOCKAGE): number => lireComptes(CLE_JEUX, stockage)[jeu] ?? 0

function ajouter(cle: string, id: string, stockage: Stockage | undefined): number {
  const etoiles = lireComptes(cle, stockage)
  etoiles[id] = (etoiles[id] ?? 0) + 1
  try {
    stockage?.setItem(cle, JSON.stringify(etoiles))
  } catch {
    /* navigation privée : l'étoile ne tient que le temps de la page */
  }
  return etoiles[id]
}

export const ajouterEtoile = (id: string, stockage: Stockage | undefined = STOCKAGE): number => ajouter(CLE, id, stockage)
export const ajouterEtoileDuJeu = (jeu: JeuDOreille, stockage: Stockage | undefined = STOCKAGE): number => ajouter(CLE_JEUX, jeu, stockage)

export function effacerEtoiles(stockage: Stockage | undefined = STOCKAGE): void {
  for (const cle of [CLE, CLE_LIGNES, CLE_JEUX]) {
    try {
      stockage?.removeItem(cle)
    } catch {
      /* rien à effacer */
    }
  }
}
