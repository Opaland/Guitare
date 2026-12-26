import type { ReactNode } from 'react'
import { estPanne, MESSAGES_MICRO, type Ecoute } from '../audio/micro'
import { AIDE_ECOUTE, estAppareilApple } from '../core/aide'

/** Vrai sur iPhone et iPad : l'aide propre à ces appareils ne s'affiche que là. */
export const surAppareilApple = (): boolean => estAppareilApple(navigator.userAgent, navigator.maxTouchPoints)

interface Props {
  ecoute: Ecoute
  /** Texte du gros bouton qui lance l'écoute. */
  inviter: string
  /** Ce qu'on montre avant d'écouter. */
  avant?: ReactNode
  /** Ce qu'on montre pendant l'écoute. */
  children: ReactNode
}

/** Porte d'entrée du micro : demande, refus expliqué en français, puis l'écran d'écoute. */
export function Micro({ ecoute, inviter, avant, children }: Props) {
  if (ecoute.etat === 'ecoute') return <>{children}</>
  if (estPanne(ecoute.etat)) {
    const m = MESSAGES_MICRO[ecoute.etat]
    return (
      <section className="carte alerte" role="alert">
        <h2>{m.titre}</h2>
        <p>{m.aide}</p>
        <div className="boutons">
          <button className="bouton" onClick={() => void ecoute.demarrer()}>
            Réessayer
          </button>
        </div>
      </section>
    )
  }
  return (
    <>
      {avant}
      <div className="boutons centre">
        <button className="bouton grand" disabled={ecoute.etat === 'demande'} onClick={() => void ecoute.demarrer()}>
          <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
            <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
            <path d="M6 11a6 6 0 0012 0M12 17v4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          {ecoute.etat === 'demande' ? 'Autorisez le micro…' : inviter}
        </button>
      </div>
      <p className="discret centre-texte">Le son est écouté sur cet appareil, jamais enregistré ni envoyé.</p>
      {surAppareilApple() && <p className="discret centre-texte">{AIDE_ECOUTE.redemande}</p>}
    </>
  )
}
