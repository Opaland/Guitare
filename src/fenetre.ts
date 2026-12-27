import { useEffect, useState } from 'react'

export interface Fenetre {
  largeur: number
  hauteur: number
}

const mesurer = (): Fenetre => ({ largeur: window.innerWidth, hauteur: window.innerHeight })

/** La taille de la fenêtre, tenue à jour quand on tourne l'appareil ou qu'on redimensionne. */
export function useFenetre(): Fenetre {
  const [fenetre, setFenetre] = useState(mesurer)
  useEffect(() => {
    const regarder = () => setFenetre(mesurer())
    window.addEventListener('resize', regarder)
    return () => window.removeEventListener('resize', regarder)
  }, [])
  return fenetre
}
