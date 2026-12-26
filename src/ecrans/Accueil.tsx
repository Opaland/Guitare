import { Pastille } from '../composants/Pastille'
import { lien } from '../route'

export interface Tuile {
  route: string
  titre: string
  sousTitre: string
  dessin: 'guitare' | 'piano' | 'morceaux' | 'accords'
  teinte: string
}

const GAMME = [60, 62, 64, 65, 67, 69, 71]

function Dessin({ quoi }: { quoi: Tuile['dessin'] }) {
  const trait = { fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  return (
    <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
      {quoi === 'guitare' && (
        <>
          <path {...trait} d="M40 24L56 8M52 6l6 6" />
          <path {...trait} d="M38 22c-6-2-10 2-12 6-2 4-8 2-12 6-6 6-4 16 2 20s14 4 20-2c4-4 2-10 6-12 4-2 8-6 6-12" />
          <circle {...trait} cx="27" cy="39" r="5" />
        </>
      )}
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
      {quoi === 'accords' && (
        <>
          <path {...trait} d="M32 6l6 14 15 2-11 10 3 15-13-8-13 8 3-15L11 22l15-2z" />
          <path {...trait} d="M10 52l6 6M54 52l-6 6M32 54v6" />
        </>
      )}
    </svg>
  )
}

export function Accueil({ tuiles, parents }: { tuiles: Tuile[]; parents: string }) {
  return (
    <main className="page accueil">
      <header className="banniere">
        <div className="arc" aria-hidden="true">
          {GAMME.map((m, i) => (
            <span key={m} style={{ transform: `translateY(${Math.abs(i - 3) ** 1.6 * 5}px)` }}>
              <Pastille midi={m} taille={34} muette />
            </span>
          ))}
        </div>
        <h1>Do Ré Mi Couleurs</h1>
      </header>

      {/* Avant les tuiles : la séance du jour se voit sans faire défiler (revue globale, Samia). */}
      <a className="lien-parents" href={lien('parents')}>
        Coin des parents
        <small>{parents}</small>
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
      <p className="devise">La musique à quatre ans, avec un grand à côté.</p>
    </main>
  )
}
