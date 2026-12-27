import { useEffect, useRef } from 'react'
import { reposer } from './synthe'

/**
 * Quitter un écran, ou passer à une autre application, coupe le son et met le synthé en pause
 * (règle 5). `auRetrait` est appelé quand l'application est cachée, pour que l'écran puisse
 * se remettre dans un état d'où repartir.
 */
export function useSilenceEnPartant(auRetrait?: () => void): void {
  const retrait = useRef(auRetrait)
  useEffect(() => {
    retrait.current = auRetrait
  })
  useEffect(() => {
    const cacher = () => {
      if (!document.hidden) return
      retrait.current?.()
      reposer()
    }
    document.addEventListener('visibilitychange', cacher)
    return () => {
      document.removeEventListener('visibilitychange', cacher)
      reposer()
    }
  }, [])
}
