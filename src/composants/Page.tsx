import type { ReactNode } from 'react'
import { lien } from '../route'

interface Props {
  titre: string
  retour?: string
  children: ReactNode
}

export function Page({ titre, retour = '', children }: Props) {
  return (
    <main className="page">
      <header className="entete">
        <a className="retour" href={lien(retour)} aria-label="Retour">
          <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
        <h1>{titre}</h1>
      </header>
      {children}
    </main>
  )
}
