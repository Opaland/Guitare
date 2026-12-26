import { useEffect, useState } from 'react'

/** Navigation par l'ancre de l'adresse : le bouton « retour » du téléphone marche. */
export function useRoute(): string {
  const lire = () => decodeURIComponent(window.location.hash.replace(/^#\/?/, ''))
  const [route, setRoute] = useState(lire)
  useEffect(() => {
    const suivre = () => {
      setRoute(lire())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', suivre)
    return () => window.removeEventListener('hashchange', suivre)
  }, [])
  return route
}

export function lien(route: string): string {
  return route ? `#/${route}` : '#/'
}
