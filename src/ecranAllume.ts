import { useEffect } from 'react'

/**
 * L'écran reste allumé tant que quelqu'un en a besoin : le micro, la ronde, « Écouter » (#149).
 * Un seul verrou pour toute l'application : pris au premier demandeur, rendu quand le dernier s'en va.
 */
const demandeurs = new Set<symbol>()
let verrou: Pick<WakeLockSentinel, 'release' | 'released'> | undefined
let enDemande = false
/** Quelqu'un a redemandé pendant une demande en route. */
let aRevoir = false

const utile = () => demandeurs.size > 0 && !document.hidden

function rendre(): void {
  const rendu = verrou
  verrou = undefined
  void rendu?.release().catch(() => undefined)
}

async function ajuster(): Promise<void> {
  // Cachée, la page perd son verrou d'elle-même : on l'oublie, pour le redemander au retour.
  if (!utile()) return rendre()
  if (enDemande) {
    aRevoir = true
    return
  }
  // Le système peut reprendre le verrou, page visible (batterie faible) : le prochain qui demande en prend un autre.
  if (verrou && !verrou.released) return
  verrou = undefined
  enDemande = true
  aRevoir = false
  try {
    // Absent d'un vieux navigateur, ou refusé (batterie faible) : l'écran s'éteindra, rien d'autre ne change.
    verrou = await (navigator as Partial<Pick<Navigator, 'wakeLock'>>).wakeLock?.request('screen')
  } catch {
    /* refusé */
  } finally {
    enDemande = false
  }
  // Accordé trop tard, quand plus personne n'en veut : rendu aussitôt.
  if (!utile()) rendre()
  // Refusé parce que la page se cachait, et la voilà revenue : une fois de plus, pas en boucle.
  else if (aRevoir) void ajuster()
}

/** Garde l'écran allumé ; rend de quoi le laisser s'éteindre. */
export function garderAllume(): () => void {
  if (demandeurs.size === 0) document.addEventListener('visibilitychange', ajuster)
  const moi = Symbol()
  demandeurs.add(moi)
  void ajuster()
  return () => {
    if (!demandeurs.delete(moi)) return
    if (demandeurs.size === 0) document.removeEventListener('visibilitychange', ajuster)
    void ajuster()
  }
}

/** L'écran reste allumé tant que `actif` est vrai, et pas après avoir quitté la page. */
export function useEcranAllume(actif: boolean): void {
  useEffect(() => (actif ? garderAllume() : undefined), [actif])
}
