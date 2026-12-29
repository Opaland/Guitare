/**
 * Surveillance du contexte audio pendant une écoute, sans navigateur.
 *
 * Sur iPhone, un contexte audio peut se dire en marche sans avancer (retour
 * d'un appel, d'un verrouillage) : le micro est ouvert, mais l'analyse ne
 * reçoit que du silence, pour toujours. Plutôt qu'un écran muet, on le
 * repère et on le dit.
 */

/** Temps laissé au contexte audio pour avancer (au démarrage comme en cours d'écoute), en millisecondes. */
export const DELAI_DE_MISE_EN_ROUTE = 4000

/**
 * Piste muette plus longtemps que cela : l'appareil a gardé le micro (appel, Siri), on le dit (#150).
 * Plus court, c'est un à-coup dont il revient seul. En millisecondes.
 */
export const MUET_TROP_LONGTEMPS = 2000

/** Au-delà, l'écran était gelé : personne n'écoutait, ce temps-là ne compte pas. En millisecondes. */
const TRAME_LA_PLUS_LONGUE = 250

/** Durée de piste muette après une trame muette de plus ; `null` : elle ne l'était pas à la trame d'avant. */
export function dureeMuette(avant: number | null, depuisLaDerniereTrame: number): number {
  return avant === null ? 0 : avant + Math.min(depuisLaDerniereTrame, TRAME_LA_PLUS_LONGUE)
}

export interface Battement {
  /** Millisecondes écoulées depuis la dernière fois qu'on a vu le contexte avancer (ou depuis le début). */
  ecoule: number
  /** `currentTime` du contexte audio à ce moment-là, en secondes. */
  tempsAuDepart: number
  /** `currentTime` du contexte audio maintenant, en secondes. */
  temps: number
}

/** Vrai quand le contexte audio n'a toujours pas avancé une fois le délai de mise en route passé. */
export function contexteFige({ ecoule, tempsAuDepart, temps }: Battement): boolean {
  return ecoule >= DELAI_DE_MISE_EN_ROUTE && temps <= tempsAuDepart
}

/** Un contexte audio est à reprendre dès qu'il ne tourne pas : en pause, ou « interrompu » (iPhone). */
export function aReprendre(etat: string): boolean {
  return etat !== 'running' && etat !== 'closed'
}
