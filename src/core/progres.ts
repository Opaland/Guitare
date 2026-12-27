import { STOCKAGE, type Stockage } from './stockage'

/** Les étoiles gagnées, gardées sur l'appareil. Une étoile par morceau joué jusqu'au bout. */
const CLE = 'doremi.etoiles'


export function lireEtoiles(stockage: Stockage | undefined = STOCKAGE): Record<string, number> {
  try {
    const brut: unknown = JSON.parse(stockage?.getItem(CLE) ?? '{}')
    if (typeof brut !== 'object' || brut === null || Array.isArray(brut)) return {}
    return Object.fromEntries(Object.entries(brut).filter((e): e is [string, number] => Number.isInteger(e[1]) && (e[1] as number) > 0))
  } catch {
    return {}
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
}
