import { useCallback, useEffect, useRef, useState } from 'react'

/** `fois` change à chaque annonce, même si le texte est le même. */
export interface Message {
  texte: string
  fois: number
}

/** Une zone à peine née n'est pas encore surveillée par le lecteur d'écran : ce qu'on y écrit aussitôt se perd. */
const ZONE_CONNUE = 500

/** `dire('')` se tait. Le message va dans `<Annonce>`, posée une fois dans l'écran. */
export function useAnnonce() {
  const [message, setMessage] = useState<Message>({ texte: '', fois: 0 })
  const dire = useCallback((texte: string) => setMessage((m) => ({ texte, fois: m.fois + 1 })), [])
  return { message, dire }
}

/**
 * La voix de l'écran, pour le lecteur d'écran seul. Deux zones à tour de rôle : une zone dont le
 * texte ne change pas ne dit rien, et la même note se joue souvent deux fois de suite (#156).
 */
export function Annonce({ message }: { message: Message }) {
  const [montre, setMontre] = useState<Message>({ texte: '', fois: 0 })
  const nee = useRef<number | null>(null)
  useEffect(() => {
    nee.current ??= performance.now()
    const attente = message.texte ? nee.current + ZONE_CONNUE - performance.now() : 0
    if (attente <= 0) return setMontre(message)
    const minuteur = window.setTimeout(() => setMontre(message), attente)
    return () => window.clearTimeout(minuteur)
  }, [message])
  return (
    <div className="hors-ecran" data-testid="annonce">
      {[0, 1].map((zone) => (
        <p key={zone} aria-live="polite" aria-atomic="true">
          {montre.fois % 2 === zone ? montre.texte : ''}
        </p>
      ))}
    </div>
  )
}
