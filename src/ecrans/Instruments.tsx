import { reperesCourants } from '../core/notes'
import { insecable } from '../core/typographie'
import { Page } from '../composants/Page'
import { Dessin, type Tuile } from './Accueil'
import { lien } from '../route'

interface Instrument {
  route: string
  dessin: Tuile['dessin']
  nom: string
  /** Ce que l'écran en fait, avant de l'ouvrir. */
  phrase: string
  bouton: string
}

const GUITARE: Instrument = { route: 'guitare', dessin: 'guitare', nom: 'La guitare', phrase: 'L’écran dit si chaque corde est juste, et quel geste faire.', bouton: 'Accorder la guitare' }
/** Un jouet ne s'accorde pas : on en joue, et l'écran reste là pour changer d'avis. */
const GUITARE_JOUET: Instrument = { ...GUITARE, nom: 'La guitare-jouet', phrase: 'Elle reste comme elle est : rien à tourner, rien à tendre.', bouton: 'Jouer avec' }
const PIANO: Instrument = { route: 'piano', dessin: 'piano', nom: 'Le piano', phrase: 'Est-il juste ? L’écran écoute ses touches une par une.', bouton: 'Vérifier le piano' }

/** Pour le parent : une carte par instrument, qui dit quoi en faire (lots 39 et 66). */
export function Instruments({ jouet }: { jouet: boolean }) {
  return (
    <Page titre="Instruments" barre="instruments">
      <nav className="instruments" aria-label="Préparer les instruments">
        {[jouet ? GUITARE_JOUET : GUITARE, PIANO].map((i) => (
          <section key={i.route} className="carte instrument">
            <Dessin quoi={i.dessin} />
            <div>
              <h2>{i.nom}</h2>
              <p>{insecable(i.phrase)}</p>
            </div>
            {/* « Jouer avec », lu seul dans la liste des liens, ne dirait pas avec quoi. */}
            <a className="bouton secondaire" href={lien(i.route)} aria-label={i.bouton === 'Jouer avec' ? 'Jouer avec la guitare-jouet' : undefined}>
              {i.bouton}
            </a>
          </section>
        ))}
      </nav>
      <a className="lien-parents" href={lien('parents/gommettes', 'instruments')}>
        {reperesCourants() === 'piano' ? 'Les dessins du piano' : 'Les gommettes'}
        <small>Ce que l’enfant retrouve à l’écran</small>
      </a>
    </Page>
  )
}
