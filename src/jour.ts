import { useEffect, useState } from 'react'
import { jour } from './core/seances'

/**
 * Le jour qu'il est, tenu à jour : une application laissée ouverte le soir et
 * reprise le lendemain matin ne doit pas rester sur « à demain ». On regarde
 * de nouveau quand l'écran revient au premier plan, et une fois par minute.
 */
export function useJour(): string {
  const [aujourdhui, setAujourdhui] = useState(() => jour(new Date()))
  useEffect(() => {
    const regarder = () => setAujourdhui(jour(new Date()))
    document.addEventListener('visibilitychange', regarder)
    window.addEventListener('pageshow', regarder)
    const minuteur = window.setInterval(regarder, 60_000)
    return () => {
      document.removeEventListener('visibilitychange', regarder)
      window.removeEventListener('pageshow', regarder)
      window.clearInterval(minuteur)
    }
  }, [])
  return aujourdhui
}
