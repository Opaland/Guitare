import { useEffect } from 'react'
import { DessinGuitare } from '../composants/DessinGuitare'
import { reperesCourants } from '../core/notes'
import { finDeSeance, venuDUneSeance } from '../composants/Page'
import { Pastille } from '../composants/Pastille'
import { RienGarde } from '../composants/RienGarde'
import { Version } from '../composants/Version'
import type { Programme } from '../core/seances'
import { insecable } from '../core/typographie'
import { lien } from '../route'

export interface Tuile {
  route: string
  titre: string
  sousTitre: string
  dessin: 'guitare' | 'piano' | 'morceaux' | 'accords' | 'libre' | 'oreille'
  teinte: string
}

const GAMME = [60, 62, 64, 65, 67, 69, 71]

function Dessin({ quoi }: { quoi: Tuile['dessin'] }) {
  const trait = { fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  // La guitare a ses couleurs à elle : celles du jouet de la famille.
  if (quoi === 'guitare') return <DessinGuitare taille={52} />
  return (
    <svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
      {quoi === 'piano' && (
        <>
          <rect {...trait} x="6" y="14" width="52" height="36" rx="5" />
          <path {...trait} d="M19 14v36M32 14v36M45 14v36" />
          <path d="M15 15h8v20h-8zM28 15h8v20h-8zM41 15h8v20h-8z" fill="currentColor" />
        </>
      )}
      {quoi === 'morceaux' && (
        <>
          <ellipse cx="18" cy="46" rx="9" ry="7" fill="currentColor" />
          <ellipse cx="44" cy="40" rx="9" ry="7" fill="currentColor" />
          <path {...trait} strokeWidth={4} d="M26 46V14l26-6v32M26 22l26-6" />
        </>
      )}
      {quoi === 'libre' && (
        <>
          <path {...trait} d="M10 40c0-10 6-14 12-14s8 6 14 6 8-10 18-10" />
          <circle cx="14" cy="50" r="5" fill="currentColor" />
          <circle cx="32" cy="46" r="5" fill="currentColor" />
          <circle cx="50" cy="50" r="5" fill="currentColor" />
          <path {...trait} d="M24 12l2 5M40 8v6M52 12l-2 5" />
        </>
      )}
      {quoi === 'oreille' && (
        <>
          <path {...trait} d="M22 44c-6-6-8-12-8-18a16 16 0 0 1 32 0c0 8-6 10-8 14s0 12-8 12c-4 0-6-2-6-6" />
          <path {...trait} d="M24 28a7 7 0 0 1 13-2c1 4-3 5-5 8" />
          <path {...trait} d="M52 14c3 4 4 8 4 12M8 34c-1-3-1-6 0-9" />
        </>
      )}
      {quoi === 'accords' && (
        <>
          <path {...trait} d="M32 6l6 14 15 2-11 10 3 15-13-8-13 8 3-15L11 22l15-2z" />
          <path {...trait} d="M10 52l6 6M54 52l-6 6M32 54v6" />
        </>
      )}
    </svg>
  )
}

/** Ce que l'accueil annonce au parent, en deux lignes : quoi faire aujourd'hui. */
export function annonce(p: Programme): { titre: string; detail: string } {
  if (p.quoi === 'a-faire') return { titre: 'Séance du jour · 5 minutes', detail: insecable(`n° ${p.seance.numero} — ${p.seance.titre}`) }
  if (p.quoi === 'a-demain') return { titre: 'C’est fait pour aujourd’hui : à demain !', detail: p.prochaine ? insecable(`La prochaine fois : n° ${p.prochaine.numero} — ${p.prochaine.titre}`) : 'Demain, un autre jeu' }
  return { titre: 'Séance du jour · 5 minutes', detail: insecable(p.seance.titre) }
}

export function Accueil({ tuiles, outils, programme }: { tuiles: Tuile[]; outils: Tuile[]; programme: Programme }) {
  const a = annonce(programme)
  // De retour à l'accueil, la séance commencée est quittée : la suite se joue librement (relecture du lot 20).
  useEffect(() => {
    if (venuDUneSeance()) finDeSeance()
  }, [])
  return (
    <main className="page accueil">
      <header className="banniere">
        <div className="arc" aria-hidden="true">
          {GAMME.map((m, i) => (
            <span key={m} style={{ transform: `translateY(${Math.abs(i - 3) ** 1.6 * 4}px)` }}>
              <Pastille midi={m} taille={28} muette />
            </span>
          ))}
        </div>
        <h1>Do Ré Mi Couleurs</h1>
        <p>La musique à quatre ans, avec un grand à côté.</p>
      </header>

      <a className={`lien-seance${programme.quoi === 'a-demain' ? ' faite' : ''}`} href={lien('parents')} data-testid="annonce">
        <strong>{a.titre}</strong>
        <small>{a.detail}</small>
      </a>

      <nav className="tuiles" aria-label="Activités">
        {tuiles.map((t) => (
          <a key={t.route} className="tuile" href={lien(t.route)} style={{ background: t.teinte }}>
            <Dessin quoi={t.dessin} />
            <span>
              <strong>{t.titre}</strong>
              <small>{t.sousTitre}</small>
            </span>
          </a>
        ))}
      </nav>

      <nav className="outils" aria-label="Pour les parents : préparer les instruments">
        {outils.map((t) => (
          <a key={t.route} className="outil" href={lien(t.route)} style={{ background: t.teinte }}>
            <Dessin quoi={t.dessin} />
            <span>
              <strong>{t.titre}</strong>
              <small>{t.sousTitre}</small>
            </span>
          </a>
        ))}
      </nav>

      <RienGarde />

      <a className="lien-parents" href={lien('parents')}>
        Coin des parents
        <small>Séances, {reperesCourants() === 'piano' ? 'dessins du piano' : 'gommettes'}, conseils, nouveautés</small>
      </a>

      <Version />
    </main>
  )
}
