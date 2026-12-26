import journalBrut from '../../CHANGELOG.md?raw'
import { Page } from '../composants/Page'
import { Pastille } from '../composants/Pastille'
import { dateEnFrancais, lireJournal } from '../core/journal'
import { COULEURS } from '../core/notes'

const GAMME = [60, 62, 64, 65, 67, 69, 71]
const JOURNAL = lireJournal(journalBrut)

export function Gommettes() {
  return (
    <section className="carte" aria-labelledby="t-gommettes">
      <h2 id="t-gommettes">Les gommettes</h2>
      <p>
        Votre enfant ne lit pas encore : il suit les couleurs. Collez une gommette sur chaque touche blanche du clavier, de Do à Si,
        avec ces sept couleurs. L'application utilise partout les mêmes.
      </p>
      <ul className="gamme" aria-label="Une couleur par note">
        {GAMME.map((m) => (
          <li key={m}>
            <Pastille midi={m} taille={44} />
            <small>{Object.values(COULEURS)[GAMME.indexOf(m)]!.nom}</small>
          </li>
        ))}
      </ul>
      <p className="discret">
        Trouver le Do : c'est la touche blanche juste à gauche d'un groupe de <strong>deux</strong> touches noires. Commencez par le Do du
        milieu du clavier.
      </p>
      <h3>Sur la guitare</h3>
      <p>
        Trois gommettes suffisent pour commencer, collées sur le chevalet (la barre où les cordes sont attachées, sur le corps de la guitare),
        chacune en face de sa corde : <strong>bleu</strong> pour la 3e corde en partant de la plus fine (Sol), <strong>rose</strong> pour la 2e
        (Si), <strong>jaune</strong> pour la plus fine (Mi). La plus grosse corde est un Mi aussi : jaune, si vous voulez.
      </p>
    </section>
  )
}

export function Parents({ children }: { children?: React.ReactNode }) {
  return (
    <Page titre="Coin des parents">
      {children}
      <Gommettes />
      <section className="carte" aria-labelledby="t-neuf">
        <h2 id="t-neuf">Quoi de neuf ?</h2>
        {JOURNAL.map((v) => (
          <article key={v.version} className="version">
            <h3>
              {v.titre} <small>{dateEnFrancais(v.date)}</small>
            </h3>
            <ul>
              {v.lignes.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </article>
        ))}
      </section>
    </Page>
  )
}
