import { LA_REFERENCE } from './notes'

/** Réglages gardés sur l'appareil (jamais envoyés). */
const CLE_LA = 'doremi.la'

/** Bornes raisonnables d'un diapason : au-delà, c'est une erreur de mesure. */
export const LA_MIN = 425
export const LA_MAX = 455

export function laValide(hz: number): boolean {
  return Number.isFinite(hz) && hz >= LA_MIN && hz <= LA_MAX
}

export function lireLa(stockage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): number {
  try {
    const hz = Number(stockage?.getItem(CLE_LA))
    return laValide(hz) ? hz : LA_REFERENCE
  } catch {
    return LA_REFERENCE
  }
}

export function ecrireLa(hz: number, stockage: Pick<Storage, 'setItem' | 'removeItem'> | undefined = globalThis.localStorage): void {
  try {
    if (laValide(hz) && Math.abs(hz - LA_REFERENCE) > 0.05) stockage?.setItem(CLE_LA, hz.toFixed(1))
    else stockage?.removeItem(CLE_LA)
  } catch {
    /* navigation privée : le réglage ne tient que le temps de la page */
  }
}

/** Le La d'un clavier décalé de tant de centièmes par rapport à 440 Hz. */
export function laDecale(cents: number): number {
  return LA_REFERENCE * 2 ** (cents / 1200)
}
