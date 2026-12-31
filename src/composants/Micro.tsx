import { useEffect, useRef, useState, type ReactNode } from 'react'
import { estPanne, MESSAGES_MICRO, type Ecoute, type Panne } from '../audio/micro'
import { useSuite } from '../focus'
import { estInstallee } from '../installee'
import { montrerLeResultat } from './montrerLeResultat'
import { insecable } from '../core/typographie'
import { AIDE_ECOUTE, estAppareilApple, navigateurPourLeMicro } from '../core/aide'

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

export function DessinMicro({ taille }: { taille: number }) {
  return (
    <svg viewBox="0 0 24 24" width={taille} height={taille} aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
      <path d="M6 11a6 6 0 0012 0M12 17v4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

/** Sur un morceau, on joue très bien sans micro : une phrase le dit, et les gestes se déplient au besoin (lot 63). */
interface Repli {
  phrase: string
  /** Gardé par le morceau : après un nouvel essai refusé, les gestes que le parent suivait restent sous ses yeux. */
  ouvert: boolean
  surOuvrir: (ouvert: boolean) => void
}

/** Le micro n'arrive pas : ce qui se passe, et les gestes un par un. Un refus se lève ailleurs selon que l'application est installée ou non. */
export function PanneDuMicro({ ecoute, panne, repli }: { ecoute: Ecoute; panne: Panne; repli?: Repli }) {
  const { titre, aide, gestes } = MESSAGES_MICRO[panne]
  // On montre l'alerte une fois, quand elle arrive ; ensuite la page ne bouge plus toute seule :
  // l'enfant continue à l'écran, la note sous les yeux. Plus haute que l'écran, elle se lit par son début.
  const alerte = useRef<HTMLElement>(null)
  const suite = useSuite()
  // Celle de l'arrivée : la changer à la fin du morceau ferait redire l'alerte par-dessus « Bravo ! ».
  const [phrase] = useState(repli?.phrase ?? '')
  // Sur un morceau, elle ne pousse pas dehors la note à jouer, ni sa touche : elle dépasse plutôt en bas (relecture du lot 63).
  // Sans gestes à suivre, « Réessayer » compte plus : on la montre entière.
  const replie = repli !== undefined && gestes !== undefined
  useEffect(() => {
    montrerLeResultat(alerte.current, replie ? [...document.querySelectorAll('.ronde-active, .touche.en-avant, .fil.en-avant')] : [])
  }, [replie])
  const geste = gestes?.[estInstallee() ? 'installee' : navigateurPourLeMicro(navigator.userAgent, navigator.maxTouchPoints)]
  const gestesPuisReessayer = (
    <>
      {geste && (
        <ol>
          {geste.etapes.map((g) => (
            <li key={g}>{insecable(g)}</li>
          ))}
        </ol>
      )}
      {geste?.sinon && <p className="discret">{insecable(geste.sinon)}</p>}
      <div className="boutons">
        <button className="bouton" onClick={() => void ecoute.demarrer()}>
          Réessayer
        </button>
      </div>
    </>
  )
  // Sans gestes à suivre (micro coupé, muet, absent), rien à replier : « Réessayer » reste sous la main.
  if (repli && geste) {
    return (
      <section className="carte alerte refus" role="alert" ref={alerte}>
        <h2 ref={suite}>{titre}</h2>
        <p>{insecable(phrase)}</p>
        <details
          open={repli.ouvert}
          onToggle={(e) => {
            const { open } = e.currentTarget
            // Ouvert par le parent, pas rouvert par nous : la page glisse pour montrer les gestes.
            if (open !== repli.ouvert && open) montrerLeResultat(alerte.current)
            repli.surOuvrir(open)
          }}
        >
          <summary className="bouton secondaire">Comment l’autoriser{'\u00a0'}?</summary>
          <div className="dedans">{gestesPuisReessayer}</div>
        </details>
      </section>
    )
  }
  return (
    <section className="carte alerte" role="alert" ref={alerte}>
      <h2 ref={suite}>{titre}</h2>
      <p>{insecable(aide)}</p>
      {gestesPuisReessayer}
    </section>
  )
}

/** Porte d'entrée du micro : demande, refus expliqué en français, puis l'écran d'écoute. */
export function Micro({ ecoute, inviter, avant, children }: Props) {
  const suite = useSuite()
  const demande = ecoute.etat === 'demande'
  if (ecoute.etat === 'ecoute') return <>{children}</>
  if (estPanne(ecoute.etat)) {
    return <PanneDuMicro ecoute={ecoute} panne={ecoute.etat} />
  }
  return (
    <>
      {avant}
      <div className="boutons centre">
        {/* Pas `disabled` : le bouton touché perdrait le focus (#158). Après « Réessayer », il vient ici. */}
        <button ref={demande ? suite : undefined} className="bouton grand" aria-disabled={demande || undefined} onClick={() => { if (!demande) void ecoute.demarrer() }}>
          <DessinMicro taille={28} />
          {demande ? 'Autorisez le micro…' : inviter}
        </button>
      </div>
      <p className="discret centre-texte">Le son est écouté sur cet appareil, jamais enregistré ni envoyé.</p>
      {surAppareilApple() && <p className="discret centre-texte">{AIDE_ECOUTE.redemande}</p>}
    </>
  )
}
