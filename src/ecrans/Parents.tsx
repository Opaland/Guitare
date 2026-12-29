import { useEffect, useMemo, useRef, useState } from 'react'
import { JOURNAL } from '../composants/journal'
import { finDeSeance, garderSeanceOuverte, lireSeanceOuverte, Page, partirEnSeance, venuDeLEssai, venuDUneSeance } from '../composants/Page'
import { useJour } from '../jour'
import { Pastille } from '../composants/Pastille'
import { RienGarde } from '../composants/RienGarde'
import { dateEnFrancais } from '../core/journal'
import { attribuer, attributionCourante, couleur, direCouleurs, echanger, estParDefaut, reperesCourants, utiliserReperes, ATTRIBUTION_PAR_DEFAUT, NOTES_BLANCHES, PALETTE, PIANO_DE_LA_FAMILLE, type IdCouleur, type Reperes } from '../core/notes'
import { ecrireCouleurs, ecrireReperes, lireGuitareJouet } from '../core/reglages'
import { ENSUITE, seanceEnsuite } from '../core/ensuite'
import { effacerEtoiles, lireEtoiles, lireLignes } from '../core/progres'
import { effacerSeances, finirPourAujourdhui, jour, lireDerniere, lireSeancesFaites, marquerSeance, programme, seance, seanceDuJour, seancesPour } from '../core/seances'
import { surAppareilApple } from '../composants/Micro'
import { montrer, Repli } from '../composants/Repli'
import { montrerLeResultat } from '../composants/montrerLeResultat'
import { estInstallee } from '../installee'
import { insecable } from '../core/typographie'
import { lien, useOrigine } from '../route'

const GAMME = [60, 62, 64, 65, 67, 69, 71]

export function Gommettes({ retour = null, onChange }: { retour?: 'seance' | 'essai' | null; onChange?: () => void }) {
  const [couleurs, setCouleurs] = useState(attributionCourante)
  const [reperes, setReperes] = useState(reperesCourants)
  const piano = reperes === 'piano'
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
          <summary>Mon piano a déjà ses couleurs</summary>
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

/** Dans cette séance-là, et elle seule, l'enfant enchaîne les morceaux qu'il choisit. */
const CONCERT = 8

function Seances() {
  const reperes = reperesCourants()
  const SEANCES = useMemo(() => seancesPour(lireGuitareJouet(), reperes), [reperes])
  const [faites, setFaites] = useState(lireSeancesFaites)
  const [derniere, setDerniere] = useState(lireDerniere)
  /** Une séance ouverte à la demande depuis la liste, ou la suivante réclamée après « à demain ». */
  // Gardée le temps de la visite : suivre une étape quitte cette page, et au retour
  // on retrouve la séance qu'on était en train de faire (relecture du lot 7).
  const aujourdhui = useJour()
  // Le jour est gardé avec le numéro, dans l'état aussi : si le téléphone refuse le stockage,
  // la séance s'ouvre quand même (relecture adverse du lot 8).
  const [choisie, setChoisie] = useState<{ numero: number; jour: string } | null>(() => {
    const j = jour(new Date())
    const numero = lireSeanceOuverte(j)
    return numero === null ? null : { numero, jour: j }
  })
  const setOuverte = (numero: number | null) => {
    const j = jour(new Date())
    garderSeanceOuverte(numero, j)
    setChoisie(numero === null ? null : { numero, jour: j })
  }
  // Passé minuit, la séance choisie la veille ne tient plus.
  const ouverte = choisie !== null && choisie.jour === aujourdhui ? choisie.numero : null
  const carte = useRef<HTMLElement>(null)
  // « C'est fait » raccourcit la carte : « C'est noté » resterait au-dessus de l'écran (#104).
  const vientDeFinir = useRef(false)
  useEffect(() => {
    if (!vientDeFinir.current) return
    vientDeFinir.current = false
    montrerLeResultat(carte.current)
  }, [derniere])
  const toutFait = faites.length === SEANCES.length
  const duJour = toutFait ? seanceEnsuite(aujourdhui, lireEtoiles(), lireLignes()) : seanceDuJour(faites, SEANCES)
  const ou = programme(faites, derniere, aujourdhui, SEANCES, () => duJour)
  const montree = ouverte !== null ? seance(ouverte, SEANCES)! : ou.quoi === 'a-demain' ? null : duJour
  const ouvrir = (numero: number) => {
    setOuverte(numero)
    carte.current?.scrollIntoView({ block: 'start' })
  }

  const liste = (
    <Repli
      id="seances"
      titre="Les huit séances"
      resume={insecable(`${faites.length ? `${faites.length} ${faites.length > 1 ? 'faites' : 'faite'} sur ${SEANCES.length}. ` : ''}Il vous manque du matériel ? Choisissez-en une autre.`)}
    >
      <p className="discret">Touchez un titre pour ouvrir cette séance aujourd'hui.</p>
      <ul className="liste-seances">
        {SEANCES.map((s) => {
          const faite = faites.includes(s.numero)
          return (
            <li key={s.numero} className={faite ? 'faite' : ''}>
              <button className="ouvrir-seance" aria-label={`Ouvrir la séance ${s.numero}, ${s.titre}`} aria-describedby={`il-faut-${s.numero}`} aria-current={montree?.numero === s.numero ? 'true' : undefined} onClick={() => ouvrir(s.numero)}>
                {s.numero}. {s.titre}
                <small id={`il-faut-${s.numero}`}>{insecable(s.bref ?? '')}</small>
              </button>
              <button
                aria-pressed={faite}
                aria-label={`Séance ${s.numero}, ${s.titre} : ${faite ? 'faite' : 'à faire'}`}
                onClick={() => {
                  setFaites(marquerSeance(s.numero, !faite))
                  if (derniere?.numero === s.numero) setDerniere(null)
                }}
              >
                {faite ? '✓ faite' : 'à faire'}
              </button>
            </li>
          )
        })}
      </ul>
    </Repli>
  )

  // Une séance a été finie aujourd'hui : on félicite et on s'arrête là. La suivante
  // n'est montrée que si on la demande.
  if (montree === null) {
    const prochaine = ou.quoi === 'a-demain' ? ou.prochaine : null
    return (
      <>
        <section className="carte seance-du-jour reussite" role="status" data-testid="seance-du-jour" ref={carte}>
          <h2>C'est noté, à demain&nbsp;!</h2>
          <p>{insecable(prochaine ? `La prochaine fois : séance n° ${prochaine.numero}, « ${prochaine.titre} ».` : 'Demain, un autre jeu, et peut-être un autre air. Les huit séances se rejouent autant qu’il veut.')}</p>
          <p className="discret">{insecable('Une séance par jour suffit : il reviendra plus volontiers demain.')}</p>
          <div className="boutons">
            {prochaine && (
              <button className="bouton secondaire" onClick={() => ouvrir(prochaine.numero)}>
                Voir la prochaine séance
              </button>
            )}
            {/* La séance d'après les huit n'est pas dans la liste : elle ne peut pas s'y décocher (revue du lot 21). */}
            {derniere && (
              <button
                className="bouton secondaire"
                onClick={() => {
                  setFaites(marquerSeance(derniere.numero, false))
                  setDerniere(null)
                }}
              >
                Touché trop tôt&nbsp;? Annuler
              </button>
            )}
          </div>
        </section>
        {liste}
      </>
    )
  }

  const aLaDemande = montree.numero !== duJour.numero || ou.quoi === 'a-demain'
  const dejaFaite = faites.includes(montree.numero)
  return (
    <>
      <section className="carte seance-du-jour" aria-labelledby="t-seance" data-testid="seance-du-jour" ref={carte}>
        <h2 id="t-seance">
          <small>
            {aLaDemande
              ? `Séance à la demande · 5 minutes · n° ${montree.numero} sur ${SEANCES.length}`
              : montree.numero === ENSUITE
                ? 'Séance du jour · 5 minutes'
                : `Séance du jour · 5 minutes · n° ${montree.numero} sur ${SEANCES.length}`}
          </small>
          {insecable(montree.titre)}
        </h2>
        <p>
          <strong>Il vous faut&nbsp;:</strong> {insecable(direCouleurs(montree.materiel))}
        </p>
        {montree.accorder && (
          <div className="boutons">
            <a className="bouton secondaire" href={lien('guitare', 'parents')} onClick={() => partirEnSeance()}>
              Accorder la guitare{montree.numero === 7 ? ', si vous la prenez' : ''}
            </a>
          </div>
        )}
        <ol className="etapes-seance">
          {montree.etapes.map((e) => (
            // Une étape qui reste au coin des parents (« Voir où coller ») ne quitte pas la séance :
            // pas de lien « Revenir à la séance » vers la page où l'on est déjà (revue globale, S4).
            <li key={e.texte}>
              <span>{insecable(direCouleurs(e.texte))}</span>
              {e.route && (
                <a className="bouton secondaire" href={lien(e.route, 'parents')} onClick={e.route.startsWith('parents') ? () => montrer(e.route!.split('/')[1]!) : () => partirEnSeance(montree.numero === CONCERT && e.route === 'morceaux')}>
                  {e.bouton && insecable(e.bouton)}
                </a>
              )}
            </li>
          ))}
        </ol>
        <div className="boutons">
          {!dejaFaite && (
            <button
              className="bouton"
              onClick={() => {
                // Le jour est celui du geste, pas celui de l'affichage (page ouverte avant minuit) ;
                // et il tient en mémoire même si l'appareil refuse de l'enregistrer.
                const maintenant = jour(new Date())
                vientDeFinir.current = true
                setFaites(finirPourAujourdhui(montree.numero, maintenant))
                setDerniere({ numero: montree.numero, jour: maintenant })
                setOuverte(null)
              }}
            >
              C'est fait pour aujourd'hui
            </button>
          )}
          {aLaDemande && ou.quoi !== 'a-demain' && (
            <button className="bouton secondaire" onClick={() => setOuverte(null)}>
              Revenir à la séance du jour{toutFait ? '' : ` (n° ${duJour.numero})`}
            </button>
          )}
        </div>
        <p className="discret">
          {dejaFaite ? 'Cette séance est déjà cochée : elle se rejoue autant qu’il veut. ' : ''}Cinq minutes, pas plus. On s'arrête sur une réussite, avant qu'il en ait assez.
        </p>
      </section>

      {liste}
    </>
  )
}

function Conseils({ onEfface }: { onEfface: () => void }) {
  const [efface, setEfface] = useState(false)
  return (
    <>
      <Repli id="conseils" titre="À 4 ans, ce qui marche" resume="Sept conseils courts, pour vous.">
        <ul>
          <li>Cinq minutes par jour valent mieux qu'une demi-heure le dimanche.</li>
          <li>Vous à côté, toujours : c'est un jeu à deux, pas un devoir.</li>
          <li>Une fausse note n'est pas une faute. On rit et on recommence.</li>
          <li>
            À la guitare, pincer une corde à vide est déjà de la musique. Appuyer sur une case en même temps vient souvent vers 5 ou 6 ans : les
            accords « à un doigt » sont là pour essayer, sans insister — posez le doigt pour lui si besoin.
          </li>
          <li>Chantez le morceau avec lui avant de le jouer : une chanson qu'on a dans l'oreille se retrouve souvent mieux sous les doigts.</li>
          <li>
            {reperesCourants() === 'piano' ? 'Les dessins sont un départ : quand un morceau est su, cachez-en un ou deux avec un papier' : 'Les gommettes sont un départ : quand un morceau est su, retirez-en une ou deux'} et laissez-le chercher la touche à l'oreille.
          </li>
          <li>Rangez les instruments à sa hauteur : il y retournera tout seul.</li>
        </ul>
      </Repli>
      {/* Déjà installée : plus rien à faire, on n'en parle plus (lot 23). */}
      {!estInstallee() && (
      <Repli id="installer" titre="Sur l'écran d'accueil du téléphone" resume="À faire une fois, avant de commencer : l'application garde alors ses étoiles.">
        <ul>
          <li>
            <strong>iPhone, iPad :</strong> dans Safari, bouton Partager, puis « Sur l'écran d'accueil ».
          </li>
          <li>
            <strong>Android :</strong> dans Chrome, menu ⋮, puis « Installer l'application ».
          </li>
        </ul>
        <p>
          <strong>Installez-la avant de commencer.</strong> Installée, l'application garde les étoiles et les séances cochées. Ouverte seulement
          dans Safari, l'iPhone peut les effacer après une semaine sans visite — et l'application installée ne reprend pas celles gagnées dans
          Safari.
        </p>
      </Repli>
      )}
      {/* L'explication part avec la carte d'installation : l'essentiel se lit ici, même plié (revue du lot 23, Cédric). */}
      <Repli
        id="etoiles"
        titre="Repartir de zéro"
        resume={`${efface ? 'Tout est effacé.' : 'Pour un petit frère ou une petite sœur.'}${estInstallee() && surAppareilApple() ? " Les étoiles gagnées dans Safari avant l'installation ne sont pas reprises ici." : ''}`}
      >
        <p>{efface ? 'Les étoiles et les séances cochées sont effacées.' : 'Pour recommencer avec un petit frère ou une petite sœur : efface les étoiles et les séances cochées.'}</p>
        <div className="boutons">
          <button
            className="bouton secondaire"
            disabled={efface}
            onClick={() => {
              effacerEtoiles()
              effacerSeances()
              setEfface(true)
              garderSeanceOuverte(null)
              onEfface()
            }}
          >
            Tout remettre à zéro
          </button>
        </div>
      </Repli>
    </>
  )
}

const direVersion = (v: (typeof JOURNAL)[number]) => (
  <article key={v.version} className="version">
    <h3>
      {insecable(v.titre)} <small>{dateEnFrancais(v.date)}</small>
    </h3>
    <ul>
      {v.lignes.map((l) => (
        <li key={l}>{insecable(l)}</li>
      ))}
    </ul>
  </article>
)

export function Parents({ ancre }: { ancre?: string }) {
  const [generation, setGeneration] = useState(0)
  const [, setTeinte] = useState(0)
  // Lu avant que la page n'oublie d'où l'on vient.
  const [depuisLEssai] = useState(venuDeLEssai)
  const [depuisLaSeance] = useState(venuDUneSeance)
  const origine = useOrigine()
  // Venu d'un autre écran pour les repères : on y retourne ensuite, l'essai ou la séance continue, même après un rechargement.
  const enPassant = Boolean(ancre?.startsWith('gommettes')) && origine !== '' && origine !== 'parents'
  useEffect(() => {
    if (!enPassant) finDeSeance()
  }, [enPassant])
  useEffect(() => {
    if (ancre) montrer(ancre)
  }, [ancre])
  return (
    <Page titre="Coin des parents" retourSeance={false} barre="parents">
      <RienGarde />
      <Seances key={generation} />
      {/* Les phrases des séances, au-dessus, suivent tout de suite les couleurs choisies. */}
      <Gommettes retour={enPassant && depuisLEssai ? 'essai' : (enPassant && depuisLaSeance) || (origine === 'parents' && ancre) ? 'seance' : null} onChange={() => setTeinte((t) => t + 1)} />
      <Repli id="essai" titre="L'essai en famille" resume="Dix minutes pour mesurer votre guitare et votre piano.">
        <p>
          L'application a été essayée sur des sons fabriqués, pas sur des instruments comme les vôtres. En dix minutes, elle mesure votre guitare telle
          qu'elle est et reprend les mesures du piano ; vous répondez à cinq questions, et elle rend un compte rendu à copier.
        </p>
        <div className="boutons">
          <a className="bouton secondaire" href={lien('parents/essai')}>
            Faire l'essai
          </a>
        </div>
      </Repli>
      <Conseils onEfface={() => setGeneration((g) => g + 1)} />
      <Repli id="neuf" titre={insecable('Quoi de neuf ?')} resume={insecable(JOURNAL[0]!.titre)}>
        {JOURNAL.slice(0, 1).map(direVersion)}
        {/* Repliées : déroulé en entier, le journal faisait les trois quarts de la page (lot 20). */}
        <details className="anciennes">
          <summary>Les versions précédentes</summary>
          {JOURNAL.slice(1).map(direVersion)}
        </details>
      </Repli>
      {/* La licence demande que l'auteur reste cité : son nom et elle se lisent sans déplier. */}
      <Repli id="sons" titre="Les sons" resume="De Nicholaus P. Brosowsky, licence CC BY 3.0.">
        <p>Sons de piano (VSO2) et de guitare (Freesound) réunis par Nicholaus P. Brosowsky, raccourcis et allégés ici.</p>
        <div className="boutons">
          <a className="bouton secondaire" href="https://github.com/nbrosowsky/tonejs-instruments">
            tonejs-instruments
          </a>
          <a className="bouton secondaire" href="https://creativecommons.org/licenses/by/3.0/deed.fr">
            CC BY 3.0
          </a>
        </div>
      </Repli>
      <p className="discret centre-texte">Une fois ouverte, l'application marche sans réseau. Le micro n'écoute que pendant un exercice, et rien n'est enregistré.</p>
    </Page>
  )
}
