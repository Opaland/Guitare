import type { ReactNode } from 'react'
import { lien } from '../route'

interface Props {
  titre: string
  retour?: string
  children: ReactNode
}

const CLE = 'doremi.seance-en-cours'

/** On vient d'une étape de séance : les écrans suivants proposent d'y revenir. */
export function partirEnSeance(): void {
  try {
    sessionStorage.setItem(CLE, '1')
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

const CLE_OUVERTE = 'doremi.seance-ouverte'

/** La séance ouverte à la demande, gardée le temps de la visite. */
export function garderSeanceOuverte(numero: number | null): void {
  try {
    if (numero === null) sessionStorage.removeItem(CLE_OUVERTE)
    else sessionStorage.setItem(CLE_OUVERTE, String(numero))
  } catch {
    /* sans stockage, on retombe sur la séance du jour */
  }
}

export function lireSeanceOuverte(): number | null {
  try {
    const n = Number(sessionStorage.getItem(CLE_OUVERTE))
    return Number.isInteger(n) && n >= 1 && n <= 8 ? n : null
  } catch {
    return null
  }
}

function enSeance(): boolean {
  try {
    return sessionStorage.getItem(CLE) === '1'
  } catch {
    return false
  }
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
      {enSeance() && (
        <a className="lien-parents" href={lien('parents')}>
          Revenir à la séance du jour
          <small>La suite des étapes est dans le coin des parents</small>
        </a>
      )}
    </main>
  )
}
