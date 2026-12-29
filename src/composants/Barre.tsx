import { useEffect, useRef } from 'react'
import { lien } from '../route'

export type Ici = 'jouer' | 'instruments' | 'parents'

const LIEUX: readonly [Ici, string, string][] = [
  ['jouer', '', 'Jouer'],
  ['instruments', 'instruments', 'Instruments'],
  ['parents', 'parents', 'Parents'],
]

/** La barre du bas des trois grands lieux (lot 39). Les écrans où l'on joue ou accorde n'en ont pas : la place est à l'instrument. */
export function Barre({ ici }: { ici: Ici }) {
  const barre = useRef<HTMLElement>(null)
  // WebKit ne fait pas défiler un élément déjà en partie visible : le focus du clavier restait sous la barre.
  useEffect(() => {
    const remonter = ({ target }: FocusEvent) => {
      const nav = barre.current
      if (!nav || !(target instanceof HTMLElement) || nav.contains(target) || !target.matches(':focus-visible')) return
      // Après le défilement du navigateur, s'il en fait un.
      requestAnimationFrame(() => {
        const depasse = target.getBoundingClientRect().bottom - nav.getBoundingClientRect().top
        if (depasse > 0 && getComputedStyle(nav).position === 'sticky') window.scrollBy(0, depasse + 8)
      })
    }
    document.addEventListener('focusin', remonter)
    return () => document.removeEventListener('focusin', remonter)
  }, [])
  return (
    <nav ref={barre} className="barre" aria-label="Se repérer">
      {LIEUX.map(([id, route, nom]) => (
        <a key={id} href={lien(route)} aria-current={id === ici ? 'page' : undefined}>
          {nom}
        </a>
      ))}
    </nav>
  )
}
