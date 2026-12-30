import type { ReactNode } from 'react'
import { useTitreDePage } from '../focus'
import { lien, useOrigine } from '../route'
import { Barre, type Ici } from './Barre'

interface Props {
  titre: string
  /** Ce qui distingue cet écran d'un autre de même titre, dans le titre de la page. */
  precision?: string
  /** Faux sur la page de la séance elle-même : pas de lien vers la page où l'on est. */
  retourSeance?: boolean
  /** Où mène « Retour », sauf si le lien suivi a dit d'où l'on vient. */
  retour?: string
  /** La barre du bas, sur les grands lieux seulement. */
  barre?: Ici
  children: ReactNode
}

const CLE = 'doremi.seance-en-cours'
/** La séance dont on fait la dernière activité, et le jour : « 4@2027-01-10 ». */
const CLE_DERNIERE = 'doremi.derniere-activite'

/** On vient d'une étape de séance : les écrans suivants proposent d'y revenir. `derniere` : il ne restera qu'à noter cette séance, ce jour-là. */
export function partirEnSeance({ auConcert = false, derniere }: { auConcert?: boolean; derniere?: { numero: number; jour: string } } = {}): void {
  try {
    if (derniere) sessionStorage.setItem(CLE_DERNIERE, `${derniere.numero}@${derniere.jour}`)
    else sessionStorage.removeItem(CLE_DERNIERE)
    // Le concert (séance 8) : l'enfant choisit dans la liste, et après un morceau il en choisit un autre (lot 24).
    sessionStorage.setItem(CLE, auConcert ? 'concert' : '1')
  } catch {
    /* sans stockage, pas de raccourci : le coin des parents reste à un geste de l'accueil */
  }
}

/** On vient de l'essai en famille : les écrans qu'il fait ouvrir proposent d'y revenir. */
export function partirEnEssai(): void {
  try {
    sessionStorage.setItem(CLE, 'essai')
  } catch {
    /* sans stockage, l'essai se retrouve dans le coin des parents */
  }
}

export function finDeSeance(): void {
  try {
    sessionStorage.removeItem(CLE)
    sessionStorage.removeItem(CLE_DERNIERE)
  } catch {
    /* rien à retirer */
  }
}

const CLE_OUVERTE = 'doremi.seance-ouverte'

/**
 * La séance ouverte à la demande, gardée le temps de la visite — et de la
 * journée seulement : le lendemain, l'accueil annonce la séance du jour, et
 * c'est elle qu'on doit trouver (revue du lot 7, S1).
 */
export function garderSeanceOuverte(numero: number | null, aujourdhui = ''): void {
  try {
    if (numero === null) sessionStorage.removeItem(CLE_OUVERTE)
    else sessionStorage.setItem(CLE_OUVERTE, `${numero}@${aujourdhui}`)
  } catch {
    /* sans stockage, on retombe sur la séance du jour */
  }
}

export function lireSeanceOuverte(aujourdhui: string): number | null {
  try {
    const [numero, jour] = (sessionStorage.getItem(CLE_OUVERTE) ?? '').split('@')
    const n = Number(numero)
    return jour === aujourdhui && Number.isInteger(n) && n >= 1 && n <= 8 ? n : null
  } catch {
    return null
  }
}

function venuDe(quoi: '1' | 'concert' | 'essai'): boolean {
  try {
    return sessionStorage.getItem(CLE) === quoi
  } catch {
    return false
  }
}

export const venuDeLEssai = (): boolean => venuDe('essai')
export const venuDUneSeance = (): boolean => venuDe('1') || venuDe('concert')
/** De retour de la dernière activité de cette séance, commencée ce jour-là : le lendemain, plus rien n'est joué (#143). */
export function venuDeLaDerniereActivite(numero: number, aujourdhui: string): boolean {
  try {
    return sessionStorage.getItem(CLE_DERNIERE) === `${numero}@${aujourdhui}`
  } catch {
    return false
  }
}
export const venuDuConcert = (): boolean => venuDe('concert')

export function Page({ titre, precision, retour = '', retourSeance = true, barre, children }: Props) {
  const origine = useOrigine()
  useTitreDePage(titre, precision)
  return (
    <main className="page">
      <header className="entete">
        <a className="retour" href={lien(origine || retour)} aria-label="Retour">
          <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
        <h1 aria-describedby={precision ? 'precision-du-titre' : undefined}>{titre}</h1>
        {/* Trois jeux d'oreille ont le même titre : au lecteur d'écran, lequel (Inès, revue du lot 50). */}
        {precision && (
          <span id="precision-du-titre" hidden>
            {precision}
          </span>
        )}
      </header>
      {children}
      {retourSeance && venuDeLEssai() && (
        <a className="lien-parents" href={lien('parents/essai')}>
          Revenir à l'essai
        </a>
      )}
      {retourSeance && venuDUneSeance() && (
        <a className="lien-parents" href={lien('parents')}>
          Revenir à la séance
          <small>La suite des étapes est dans le coin des parents</small>
        </a>
      )}
      {barre && <Barre ici={barre} />}
    </main>
  )
}
