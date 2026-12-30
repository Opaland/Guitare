import { useState } from 'react'
import { attribuer, attributionCourante, couleur, direCouleurs, echanger, estParDefaut, reperesCourants, utiliserReperes, ATTRIBUTION_PAR_DEFAUT, NOTES_BLANCHES, PALETTE, PIANO_DE_LA_FAMILLE, type IdCouleur, type Reperes } from '../core/notes'
import { ecrireCouleurs, ecrireReperes, lireGuitareJouet } from '../core/reglages'
import { useSuite } from '../focus'
import { lien } from '../route'
import { Pastille } from './Pastille'
import { Repli } from './Repli'

const GAMME = [60, 62, 64, 65, 67, 69, 71]

export function Gommettes({ retour = null, vers, onChange }: { retour?: 'seance' | 'essai' | null; vers?: string; onChange?: () => void }) {
  const [couleurs, setCouleurs] = useState(attributionCourante)
  const [reperes, setReperes] = useState(reperesCourants)
  const piano = reperes === 'piano'
  const suite = useSuite()
  const [nonGarde, setNonGarde] = useState(false)
  const changerReperes = (r: Reperes) => {
    setNonGarde(!ecrireReperes(r))
    setReperes(utiliserReperes(r))
    onChange?.()
  }
  const [guitareJouet] = useState(lireGuitareJouet)
  const choisir = (a: typeof couleurs) => {
    const couleursGardees = ecrireCouleurs(a)
    // Choisir ses couleurs, c'est rester aux gommettes, même après être revenu à celles de l'application.
    const reperesGardes = ecrireReperes('gommettes')
    setNonGarde(!couleursGardees || !reperesGardes)
    setCouleurs(attribuer(a))
    onChange?.()
  }
  return (
    <Repli
      id="gommettes"
      titre={piano ? 'Les dessins du piano' : 'Les gommettes'}
      resume={piano ? `Les ronds et les lapins de votre piano${guitareJouet ? '' : ', les gommettes de la guitare'} ; ou sept gommettes.` : `Quelle couleur et quel signe, sur quelle touche${guitareJouet ? '' : ' et quelle corde'} ; ou votre piano a déjà les siennes.`}
    >
      <fieldset className="choix-reperes">
        <legend>Les repères à l'écran</legend>
        <label>
          <input type="radio" name="reperes" checked={piano} onChange={() => changerReperes('piano')} /> Mon piano : ronds et lapins
        </label>
        <label>
          <input type="radio" name="reperes" checked={!piano} onChange={() => changerReperes('gommettes')} /> Sept gommettes
        </label>
      </fieldset>
      {nonGarde && (
        <p className="carte alerte" role="alert" data-testid="reperes-non-gardes">
          Ce choix n’a pas pu être gardé : il vaut jusqu’à la fermeture de l’application.
        </p>
      )}
      {piano ? (
        <>
          <p>
            Votre enfant ne lit pas encore : il suit les couleurs et les dessins. L'écran montre ceux du piano de la famille, un rond ou un
            lapin au-dessus de chaque touche blanche : rien à coller sur le clavier. Les dessins rapetissent vers l'aigu. Certains
            enfants confondent le rouge et le vert, sans que personne le sache : Do et Sol sont deux ronds, montrez alors la place, Do est la 1re
            touche blanche et Sol la 5e.
          </p>
          <ul className="gamme onze" aria-label="Les touches blanches du piano">
            {PIANO_DE_LA_FAMILLE.map((t) => (
              <li key={t.midi}>
                <Pastille midi={t.midi} taille={44} />
                <small>{couleur(t.midi).nom}</small>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <p>
          Votre enfant ne lit pas encore : il suit les couleurs. Collez une gommette sur chaque touche blanche du clavier, de Do à Si,
          avec ces sept couleurs. L'application utilise partout les mêmes.
        </p>
        <ul className="gamme" aria-label="Une couleur par note">
          {GAMME.map((m, i) => (
            <li key={m}>
              <Pastille midi={m} taille={44} />
              <small>{PALETTE[couleurs[NOTES_BLANCHES[i]!]].nom}</small>
            </li>
          ))}
        </ul>
        <details className="mes-couleurs">
          <summary ref={suite}>Mon piano a déjà ses couleurs</summary>
          <p>
            Beaucoup de petits pianos portent déjà une pastille de couleur au-dessus de chaque touche. Inutile de coller par-dessus : dites
            ici quelle couleur est au-dessus de quelle touche, et toute l'application prendra les couleurs de votre piano. Deux notes ne
            peuvent pas porter la même couleur : si vous en donnez une déjà prise, les deux notes échangent.
          </p>
          {NOTES_BLANCHES.map((n) => (
            <fieldset key={n} className="choix-couleur">
              <legend>
                {n} : <strong>{PALETTE[couleurs[n]].nom}</strong>
              </legend>
              {(Object.keys(PALETTE) as IdCouleur[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  className="echantillon"
                  aria-pressed={couleurs[n] === id}
                  aria-label={`${n} en ${PALETTE[id].nom}`}
                  style={{ background: PALETTE[id].fond, color: PALETTE[id].texte }}
                  onClick={() => choisir(echanger(couleurs, n, id))}
                >
                  {couleurs[n] === id ? '✓' : ''}
                </button>
              ))}
            </fieldset>
          ))}
          {!estParDefaut(couleurs) && !guitareJouet && (
            <p data-testid="recoller">
              Les cordes de la guitare suivent les mêmes couleurs. Si des gommettes y sont déjà collées, changez-les : {direCouleurs('{Sol}')} pour
              le Sol, {direCouleurs('{Si}')} pour le Si, {direCouleurs('{Mi}')} pour les deux Mi.
            </p>
          )}
          {!estParDefaut(couleurs) && (
            <button type="button" className="bouton secondaire" onClick={() => choisir(ATTRIBUTION_PAR_DEFAUT)}>
              Revenir aux couleurs de l'application
            </button>
          )}
          <p className="discret">
            Si le dernier Do de votre piano, tout à droite, a une autre couleur que le premier, l'application le montre quand même de la
            couleur du premier : dites à votre enfant que ce sont « les deux Do ».
          </p>
        </details>
        <p className="discret">
          Chaque note a aussi son signe (rond, triangle, carré, étoile, cœur, lune, croix), le même sur la partition, les touches et les cordes. Dessinez
          le signe au feutre sur chaque gommette, même si votre enfant semble bien voir les couleurs : certains confondent le rouge et le
          vert, ou le bleu et le violet, sans que personne le sache encore.
        </p>
        </>
      )}
      <p className="discret">
        Trouver le Do : c'est la touche blanche juste à gauche d'un groupe de <strong>deux</strong> touches noires. Commencez par le Do du
        milieu du clavier.
      </p>
      <p className="discret">
        Dans un morceau, plus le rond est haut, plus la note est aiguë, au piano comme à la guitare. La même note est à la même hauteur sur
        toutes les lignes.
      </p>
      {/* Les cordes d'une guitare-jouet ne donnent pas ces notes, et aucune séance ne s'en sert (audit du lot 25). */}
      {!guitareJouet && (
        <>
      <h3 id="t-gommettes-guitare">Sur la guitare</h3>
      <p>
        Quatre gommettes en tout, collées sur le chevalet (la barre où les cordes sont attachées, sur le corps de la guitare),
        chacune en face de sa corde : <strong>{direCouleurs('{Sol}')}</strong> pour la 3e corde en partant de la plus fine (Sol),{' '}
        <strong>{direCouleurs('{Si}')}</strong> pour la 2e (Si), <strong>{direCouleurs('{Mi}')}</strong> pour la plus fine (Mi). La plus
        grosse corde est un Mi aussi : une gommette {direCouleurs('de couleur {Mi}')} sur laquelle vous dessinez deux oreilles — c'est « l'ours », comme à l'écran. {piano ? 'Dessinez sur chaque gommette le rond ou le lapin de sa note.' : 'Là aussi, dessinez sur chaque gommette le signe de sa note.'}
      </p>
        </>
      )}
      {retour === 'essai' && (
        <div className="boutons">
          <a className="bouton secondaire" href={lien('parents/essai')}>
            Revenir à l'essai
          </a>
        </div>
      )}
      {/* Venu d'un autre écran, hors séance et essai : « Retour » est loin, tout en haut (revue du lot 40). */}
      {!retour && vers && (
        <div className="boutons">
          <a className="bouton secondaire" href={lien(vers)}>
            Revenir à l'écran d'avant
          </a>
        </div>
      )}
      {retour === 'seance' && (
        <div className="boutons">
          {/* La séance est plus haut sur cette même page : on y remonte d'un geste (revue du lot 9a). */}
          <a className="bouton secondaire" href={lien('parents')} onClick={() => window.scrollTo({ top: 0 })}>
            Revenir à la séance
          </a>
        </div>
      )}
    </Repli>
  )
}
