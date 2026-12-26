import type { ReactNode } from 'react'
import { lien } from '../route'

interface Props {
  titre: string
  retour?: string
  children: ReactNode
}

const CLE = 'doremi.seance-en-cours'

/** On vient d'une étape de séance : les écrans suivants proposent d'y revenir. */
export function partirEnSeance(retour = 'parents'): void {
  try {
    sessionStorage.setItem(CLE, retour)
  } catch {
    /* sans stockage, pas de raccourci : le coin des parents reste à un geste de l'accueil */
  }
}

export function finDeSeance(): void {
  try {
    sessionStorage.removeItem(CLE)
  } catch {
    /* rien à retirer */
  }
}

/** La route de la séance d'où l'on vient (celle du jour, ou une séance ouverte à la demande), ou null. */
function seanceEnCours(): string | null {
  try {
    const route = sessionStorage.getItem(CLE)
    return route === null ? null : /^parents\/seance\/[1-8]$/.test(route) ? route : 'parents'
  } catch {
    return null
  }
}

export function Page({ titre, retour = '', children }: Props) {
  const seance = seanceEnCours()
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
      {seance !== null && (
        <a className="lien-parents" href={lien(seance)}>
          {seance === 'parents' ? 'Revenir à la séance du jour' : 'Revenir à la séance'}
          <small>La suite des étapes est dans le coin des parents</small>
        </a>
      )}
    </main>
  )
}
