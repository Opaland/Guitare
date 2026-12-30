import { CORDE_GRAVE_DEPUIS, MARGE_OCTAVE, type Verdict } from './guitare'
import { ETABLI, SILENCE } from './pincements'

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

/** Une voisine qui résonne une fois ou deux, c'est courant ; trois pincements de suite sans une note nette, on pose la question. */
export const DOUTES_DE_SUITE = 3

/**
 * Un jouet peut donner « Deux sons ? » à chaque pincement : aucune corde n'est alors « très loin », et la question
 * ne viendrait jamais (Tonton Marc). On compte les pincements douteux de suite, sur n'importe quelle corde ; un
 * seul pincement net remet à zéro. Un son compte s'il tient, et une seule fois tant qu'il n'y a pas eu de silence.
 */
export class Doutes {
  private suite = 0
  private son: 'doute' | 'net' | null = null
  private depuis = 0
  private silenceDepuis: number | null = null
  /** Ce que ce pincement a déjà donné. */
  private rendu: 'doute' | 'net' | null = null

  get repetes(): boolean {
    return this.suite >= DOUTES_DE_SUITE
  }

  /** Une trame : ce que l'écran affiche du son en cours (null : silence), et l'heure en ms. */
  entendre(son: 'doute' | 'net' | null, maintenant: number): void {
    if (son === null) {
      this.silenceDepuis ??= maintenant
      return
    }
    if (this.silenceDepuis !== null && maintenant - this.silenceDepuis >= SILENCE) this.son = this.rendu = null
    this.silenceDepuis = null
    if (son !== this.son) {
      this.son = son
      this.depuis = maintenant
    }
    if (maintenant - this.depuis < ETABLI || this.rendu === 'net') return
    if (son === 'net') this.suite = 0
    else if (this.rendu === null) this.suite++
    this.rendu = son
  }
}
