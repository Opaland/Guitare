import { noteLaPlusProche, rang } from './notes'

/**
 * Au contrôle du clavier, après avoir compté une touche on attend qu'elle se taise
 * pour ne pas la compter deux fois. Mais un enfant ou un parent pressé enchaîne sans
 * silence : une note différente suffit alors (revue du lot 2, issue 36).
 *
 * `comptee` : rang de la note qu'on vient de compter, ou null si l'on n'attend rien.
 * Rend le rang qu'on attend encore de voir se taire, ou null si l'on peut écouter la suite.
 */
export function toucheEncoreTenue(comptee: number | null, hz: number | null): number | null {
  if (comptee === null || hz === null) return null
  return rang(noteLaPlusProche(hz).midi) === comptee ? comptee : null
}

/** La note qu'on est en train de tenir, et depuis quand. */
export interface Tenue {
  note: number
  depuis: number
}

/**
 * La tenue se compte note par note : quand une autre note arrive sans silence, on
 * repart de zéro, sinon la fin d'une touche compterait pour la suivante.
 */
export function tenir(tenue: Tenue | null, hz: number, maintenant: number): Tenue {
  const note = rang(noteLaPlusProche(hz).midi)
  return tenue?.note === note ? tenue : { note, depuis: maintenant }
}
