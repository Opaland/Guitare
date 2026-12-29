import { useSyncExternalStore } from 'react'

const ancre = () => window.location.hash.replace(/^#\/?/, '').split('?de=')
const lire = () => decodeURIComponent(ancre()[0]!)
const lireOrigine = () => decodeURIComponent(ancre()[1] ?? '')
const ecouter = (change: () => void) => {
  window.addEventListener('hashchange', change)
  return () => window.removeEventListener('hashchange', change)
}
const suivre = (prevenir: () => void) =>
  ecouter(() => {
    prevenir()
    window.scrollTo(0, 0)
  })

/**
 * Navigation par l'ancre de l'adresse : le bouton « retour » du téléphone marche.
 * L'adresse est relue une fois l'écran abonné : un lien suivi entre le premier
 * dessin et l'abonnement restait sans effet (CI du lot 22, iPhone).
 */
export function useRoute(): string {
  return useSyncExternalStore(suivre, lire)
}

/** La même adresse, sans remonter la page : pour ce qui s'affiche à côté de l'écran courant. */
export function useAdresse(): string {
  return useSyncExternalStore(ecouter, lire)
}

/**
 * L'écran d'où l'on vient, quand le lien suivi l'a dit ; vide sinon. Il est dans l'adresse :
 * il survit à un rechargement et ne peut pas rester d'un autre chemin (ticket 120).
 */
export function useOrigine(): string {
  return useSyncExternalStore(ecouter, lireOrigine)
}

/** `de` : l'écran où « Retour » doit ramener, si ce n'est pas celui d'où cet écran s'ouvre d'habitude. */
export function lien(route: string, de = ''): string {
  return `#/${route}${de && `?de=${encodeURIComponent(de)}`}`
}
