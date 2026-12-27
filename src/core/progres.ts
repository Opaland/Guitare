import type { Morceau } from './morceaux'
import { STOCKAGE, type Stockage } from './stockage'

/** Les étoiles gagnées, gardées sur l'appareil. Une étoile par morceau joué jusqu'au bout. */
const CLE = 'doremi.etoiles'
/** La dernière ligne jouée de chaque morceau appris une ligne à la fois (séance du jour, lot 21). */
const CLE_LIGNES = 'doremi.lignes'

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

export function ajouterEtoile(id: string, stockage: Stockage | undefined = STOCKAGE): number {
  const etoiles = lireEtoiles(stockage)
  etoiles[id] = (etoiles[id] ?? 0) + 1
  try {
    stockage?.setItem(CLE, JSON.stringify(etoiles))
  } catch {
    /* navigation privée : l'étoile ne tient que le temps de la page */
  }
  return etoiles[id]
}

export function effacerEtoiles(stockage: Stockage | undefined = STOCKAGE): void {
  try {
    stockage?.removeItem(CLE)
  } catch {
    /* rien à effacer */
  }
  try {
    stockage?.removeItem(CLE_LIGNES)
  } catch {
    /* rien à effacer */
  }
}
