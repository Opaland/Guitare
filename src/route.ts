import { useSyncExternalStore } from 'react'

const lire = () => decodeURIComponent(window.location.hash.replace(/^#\/?/, ''))
const suivre = (prevenir: () => void) => {
  const change = () => {
    prevenir()
    window.scrollTo(0, 0)
  }
  window.addEventListener('hashchange', change)
  return () => window.removeEventListener('hashchange', change)
}

/**
 * Navigation par l'ancre de l'adresse : le bouton « retour » du téléphone marche.
 * L'adresse est relue une fois l'écran abonné : un lien suivi entre le premier
 * dessin et l'abonnement restait sans effet (CI du lot 22, iPhone).
 */
export function useRoute(): string {
  return useSyncExternalStore(suivre, lire)
}

export function lien(route: string): string {
  return route ? `#/${route}` : '#/'
}
