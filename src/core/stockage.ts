export type Stockage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** Ce que le navigateur a refusé d'écrire, gardé le temps de la page. */
const memoire = new Map<string, string>()

/**
 * Le stockage de l'appareil, sans mauvaise surprise. Un navigateur peut l'interdire (la seule
 * LECTURE de `localStorage` lève alors une erreur) ou refuser d'écrire (plein, navigation
 * privée) : le choix tient alors jusqu'à la fermeture de la page, et `setItem` lève l'erreur
 * pour que l'écran puisse le dire.
 */
export const STOCKAGE: Stockage = {
  getItem(cle) {
    const garde = memoire.get(cle)
    if (garde !== undefined) return garde
    try {
      return globalThis.localStorage?.getItem(cle) ?? null
    } catch {
      return null
    }
  },
  setItem(cle, valeur) {
    memoire.set(cle, valeur)
    const appareil = globalThis.localStorage as Storage | undefined
    if (!appareil) throw new Error('Aucun stockage sur cet appareil')
    appareil.setItem(cle, valeur)
    memoire.delete(cle)
  },
  removeItem(cle) {
    memoire.delete(cle)
    globalThis.localStorage?.removeItem(cle)
  },
}

/** Ce navigateur garde-t-il quelque chose ? Un essai, aussitôt retiré : mieux vaut le dire avant qu'une étoile se perde. */
export function appareilGarde(): boolean {
  try {
    globalThis.localStorage.setItem('doremi.sonde', '1')
    globalThis.localStorage.removeItem('doremi.sonde')
    return true
  } catch {
    return false
  }
}
