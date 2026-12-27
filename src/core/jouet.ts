import { CORDE_GRAVE_DEPUIS, MARGE_OCTAVE, type Verdict } from './guitare'

/** Au-delà de cet écart (centièmes), une corde est « très loin » de sa note : plus qu'une guitare oubliée quelques mois. */
export const TRES_LOIN = 250
/** Combien de cordes très loin avant de proposer d'arrêter. */
export const CORDES_LOIN = 3

/** Ce qu'on a entendu d'une corde très loin de sa note : la corde qu'on croit reconnaître, s'il y en a une. */
export type Loin = ReadonlyMap<number, number | null>

/** Ce verdict éloigne-t-il la corde de sa note au point de compter ? */
export function estTresLoin(corde: number, v: Verdict): boolean {
  if (Math.abs(v.cents) <= TRES_LOIN) return false
  // Une grosse corde entendue pile une octave trop haut : c'est souvent le micro (issue 21), pas la guitare.
  return v.entendue !== undefined || corde < CORDE_GRAVE_DEPUIS || Math.abs(v.cents - 1200) > MARGE_OCTAVE
}

/** Note ce qu'on vient d'entendre d'une corde ; revenue près de sa note, elle ne compte plus. */
export function noterCorde(loin: Loin, corde: number, v: Verdict): Loin {
  const suite = new Map(loin)
  if (estTresLoin(corde, v)) suite.set(corde, v.entendue?.numero ?? null)
  else suite.delete(corde)
  return suite
}

/**
 * Trois cordes très loin de leur note : on propose « c'est peut-être un jouet ». Mais si chacune
 * sonne comme une AUTRE corde, différente à chaque fois, la guitare est peut-être juste et c'est
 * l'ordre des cordes qui est inversé : celles-là ne comptent pas (relecture adverse du lot 11 bis).
 */
export function sembleUnJouet(loin: Loin): boolean {
  const entendues = [...loin.values()]
  const comptees = entendues.filter((e) => e === null || entendues.filter((x) => x === e).length > 1)
  return comptees.length >= CORDES_LOIN
}
