import { reperesCourants } from '../core/notes'
import { Page } from '../composants/Page'
import { Pastille } from '../composants/Pastille'
import { RienGarde } from '../composants/RienGarde'
import { apercuDe, MORCEAUX, type Morceau } from '../core/morceaux'
import { lireEtoiles } from '../core/progres'
import { estOurs, monteesDe } from '../core/partition'
import { lien, useIci, useOrigine } from '../route'

export function Etoile({ taille = 22, pleine = true }: { taille?: number; pleine?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width={taille} height={taille} aria-hidden="true">
      <path
        d="M12 2.5l2.9 6.2 6.6.8-4.9 4.6 1.3 6.6L12 17.4l-5.9 3.3 1.3-6.6L2.5 9.5l6.6-.8z"
        fill={pleine ? '#f5b400' : 'none'}
        stroke={pleine ? '#b98500' : '#b9a98f'}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function Carte({ m, etoiles, de }: { m: Morceau; etoiles: number; de: string }) {
  const apercu = apercuDe(m)
  const montees = monteesDe(apercu)
  const plusHaut = Math.max(...montees.values())
  return (
    <a className="carte-morceau" href={lien(`morceaux/${m.id}`, de)} aria-label={`${m.titre}${m.noel ? ', air de Noël' : ''}${etoiles ? `, ${etoiles} étoile${etoiles > 1 ? 's' : ''}` : ''}`}>
      <span className="apercu" aria-hidden="true">
        {apercu.map((n, i) => (
          // Même repère que sur la partition : les aigus plus haut, d'un pas qui se voit en gris (#147, #179). Une seule rangée : sur une carte étroite, tous rapetissent ensemble.
          <span key={i} style={{ flexBasis: estOurs(n.midi) ? 38 : 30, marginBlock: `${plusHaut - montees.get(n.midi)!}px ${montees.get(n.midi)}px` }}>
            <Pastille midi={n.midi} taille={estOurs(n.midi) ? 38 : 30} muette />
          </span>
        ))}
      </span>
      <strong>{m.titre}</strong>
      {m.noel && (
        <span className="sapin" aria-hidden="true">
          🎄
        </span>
      )}
      <span className="etoiles" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <Etoile key={i} pleine={i < etoiles} />
        ))}
      </span>
    </a>
  )
}

export function Morceaux() {
  const etoiles = lireEtoiles()
  const ici = useIci()
  const origine = useOrigine()
  const groupe = (instrument: Morceau['instrument']) => MORCEAUX.filter((m) => m.instrument === instrument).sort((a, b) => a.niveau - b.niveau)
  return (
    <Page titre="Jouer un morceau">
      {/* L'étoile qu'il vient de gagner se voit ici : si elle ne sera pas gardée, c'est ici que cela se dit (#153). */}
      <RienGarde courte />
      {(
        [
          ['clavier', 'Au clavier'],
          ['guitare', 'À la guitare'],
        ] as const
      ).map(([instrument, titre]) => (
        <section key={instrument} className="groupe-morceaux" aria-labelledby={`t-${instrument}`}>
          <h2 id={`t-${instrument}`}>{titre}</h2>
          <div className="liste-morceaux">
            {groupe(instrument).map((m) => (
              <Carte key={m.id} m={m} etoiles={etoiles[m.id] ?? 0} de={origine && ici} />
            ))}
          </div>
        </section>
      ))}
      <p className="discret">Du plus simple au plus difficile.</p>
      <a className="lien-parents" href={lien('parents/gommettes', ici)}>
        {reperesCourants() === 'piano' ? 'Les dessins du piano, et les gommettes de la guitare' : 'Quelles gommettes coller ?'}
        <small>Tout est dans le coin des parents</small>
      </a>
    </Page>
  )
}
