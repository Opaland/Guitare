/**
 * Surveillance du contexte audio pendant une écoute, sans navigateur.
 *
 * Sur iPhone, un contexte audio peut se dire en marche sans avancer (retour
 * d'un appel, d'un verrouillage) : le micro est ouvert, mais l'analyse ne
 * reçoit que du silence, pour toujours. Plutôt qu'un écran muet, on le
 * repère et on le dit.
 */

/** Temps laissé au contexte audio pour se mettre en route, en millisecondes. */
export const DELAI_DE_MISE_EN_ROUTE = 4000

export interface Battement {
  /** Millisecondes écoulées depuis le début de l'écoute. */
  ecoule: number
  /** `currentTime` du contexte audio au début de l'écoute, en secondes. */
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
