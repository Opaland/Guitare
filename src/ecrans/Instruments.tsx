import { Page } from '../composants/Page'
import { Dessin, type Tuile } from './Accueil'
import { lien } from '../route'

/** Pour le parent : on prépare les instruments (lot 39, sortis de l'accueil de l'enfant). */
export function Instruments({ outils }: { outils: Tuile[] }) {
  return (
    <Page titre="Instruments" barre="instruments">
      <nav className="outils" aria-label="Préparer les instruments">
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
    </Page>
  )
}
