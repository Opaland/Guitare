import { useSyncExternalStore } from 'react'

const lire = () => decodeURIComponent(window.location.hash.replace(/^#\/?/, ''))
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

export function lien(route: string): string {
  return route ? `#/${route}` : '#/'
}
