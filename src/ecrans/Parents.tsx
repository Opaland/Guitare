import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { JOURNAL } from '../composants/journal'
import { finDeSeance, garderSeanceOuverte, lireSeanceOuverte, Page, partirEnSeance, venuDeLaDerniereActivite, venuDeLEssai, venuDUneSeance } from '../composants/Page'
import { useJour } from '../jour'
import { Gommettes } from '../composants/Gommettes'
import { RienGarde } from '../composants/RienGarde'
import { clavierDecale } from '../core/accords'
import { dateEnFrancais } from '../core/journal'
import { direCouleurs, reperesCourants } from '../core/notes'
import { lireClavier, lireGuitareJouet, lireLa } from '../core/reglages'
import { ENSUITE, seanceEnsuite } from '../core/ensuite'
import { effacerEtoiles, lireEtoiles, lireLignes } from '../core/progres'
import { derniereActivite, effacerSeances, etapesALire, finirPourAujourdhui, jour, lireDerniere, lireSeancesFaites, marquerSeance, programme, seance, seanceDuJour, seancesPour } from '../core/seances'
import { APPAREIL, ecritureRefusee, suivreLeStockage } from '../core/stockage'
import { surAppareilApple } from '../composants/Micro'
import { montrer, Repli } from '../composants/Repli'
import { montrerLeResultat } from '../composants/montrerLeResultat'
import { estInstallee } from '../installee'
import { Materiel } from '../composants/Materiel'
import { insecable } from '../core/typographie'
import { veille, type SansReseau as EtatSansReseau } from '../miseAJour'
import { allerA, aNavigue, useSuite } from '../focus'
import { lien, useAdresse, useOrigine } from '../route'

/** Dans cette séance-là, et elle seule, l'enfant enchaîne les morceaux qu'il choisit. */
const CONCERT = 8

function Seances() {
  const reperes = reperesCourants()
  const SEANCES = useMemo(() => seancesPour(lireGuitareJouet(), reperes, clavierDecale(lireClavier(), lireLa())), [reperes])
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
  // L'appareil accepte enfin, ou un autre onglet a tout effacé : l'écran montre ce qui est vrai maintenant.
  useEffect(
    () =>
      suivreLeStockage(() => {
        setFaites(lireSeancesFaites())
        setDerniere(lireDerniere())
      }),
    [],
  )
  const refusee = ecritureRefusee()
  // Ce que l'application retrouvera en rouvrant : une case refusée ne doit pas passer pour gardée (#153).
  const gardees = lireSeancesFaites(APPAREIL)
  const pasGardee = (numero: number) => refusee && faites.includes(numero) !== gardees.includes(numero)
  const carte = useRef<HTMLElement>(null)
  const suite = useSuite()
  // « C'est fait » raccourcit la carte : « C'est noté » resterait au-dessus de l'écran (#104).
  const vientDeFinir = useRef(false)
  useEffect(() => {
    if (!vientDeFinir.current) return
    vientDeFinir.current = false
    montrerLeResultat(carte.current)
    // Rien n'a été gardé : c'est cela qu'il faut lire d'abord (#153).
    if (ecritureRefusee()) document.getElementById('rien-garde')?.scrollIntoView({ block: 'start' })
  }, [derniere])
  // Refusée, la case s'allonge d'une phrase, et l'alerte pousse la page : la ligne touchée reste sous les yeux (#153).
  const touchee = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (ecritureRefusee()) montrerLeResultat(touchee.current)
    touchee.current = null
  }, [faites])
  const toutFait = faites.length === SEANCES.length
  const duJour = toutFait ? seanceEnsuite(aujourdhui, lireEtoiles(), lireLignes()) : seanceDuJour(faites, SEANCES)
  const ou = programme(faites, derniere, aujourdhui, SEANCES, () => duJour)
  const montree = ouverte !== null ? seance(ouverte, SEANCES)! : ou.quoi === 'a-demain' ? null : duJour
  // Après la dernière activité, il ne reste qu'à noter : la page descend jusqu'au bouton, que la barre cachait (#143).
  // Déjà faite, il n'y a plus rien à noter. Lu au premier dessin : la page oublie ensuite d'où l'on vient.
  const [resteANoter] = useState(() => montree !== null && !faites.includes(montree.numero) && venuDeLaDerniereActivite(montree.numero, aujourdhui))
  const noter = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (resteANoter) montrerLeResultat(noter.current)
  }, [resteANoter])
  // Ouverte depuis la liste, la séance s'affiche plus haut : le focus va à son titre (Inès, revue du lot 50).
  const demandee = useRef(false)
  useLayoutEffect(() => {
    if (!demandee.current) return
    demandee.current = false
    const titre = carte.current?.querySelector('h2')
    if (titre) allerA(titre)
  }, [choisie])
  const ouvrir = (numero: number) => {
    demandee.current = true
    setOuverte(numero)
    carte.current?.scrollIntoView({ block: 'start' })
  }

  const compte = faites.length || montree === null ? `${faites.length} ${faites.length > 1 ? 'faites' : 'faite'} sur ${SEANCES.length}.` : ''
  // Après « à demain », rien n'est à choisir : une séance par jour suffit (revue du lot 41).
  const autre = montree === null ? '' : 'Il vous manque du matériel ? Choisissez-en une autre.'
  const liste = (
    <Repli
      id="seances"
      titre="Les huit séances"
      resume={insecable([compte, autre].filter(Boolean).join(' '))}
    >
      <p className="discret">Touchez un titre pour ouvrir cette séance aujourd'hui.</p>
      <ul className="liste-seances">
        {SEANCES.map((s) => {
          const faite = faites.includes(s.numero)
          const perdue = pasGardee(s.numero)
          return (
            <li key={s.numero} className={faite ? 'faite' : ''}>
              <button className="ouvrir-seance" aria-label={`Ouvrir la séance ${s.numero}, ${s.titre}`} aria-describedby={`il-faut-${s.numero}`} aria-current={montree?.numero === s.numero ? 'true' : undefined} onClick={() => ouvrir(s.numero)}>
                {s.numero}. {s.titre}
                <small id={`il-faut-${s.numero}`}>{insecable(s.bref ?? '')}</small>
              </button>
              <button
                aria-pressed={faite}
                aria-label={`Séance ${s.numero}, ${s.titre} : ${faite ? 'faite' : 'à faire'}${perdue ? ', pas gardé' : ''}`}
                onClick={(e) => {
                  touchee.current = e.currentTarget.closest('li')
                  setFaites(marquerSeance(s.numero, !faite))
                  if (derniere?.numero === s.numero) setDerniere(null)
                }}
              >
                {perdue ? 'pas gardé' : faite ? '✓ faite' : 'à faire'}
              </button>
              {/* L'alerte est en haut de la page, loin du doigt : le refus se dit aussi ici. */}
              {perdue && (
                <small className="pas-gardee" role="status">
                  {insecable('Ce navigateur a refusé : ce sera oublié en fermant.')}
                </small>
              )}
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
    const perdue = derniere !== null && pasGardee(derniere.numero)
    const rouverte = seanceDuJour(gardees, SEANCES).numero
    return (
      <>
        <section className="carte seance-du-jour reussite" role="status" data-testid="seance-du-jour" ref={carte}>
          {/* Refusée par l'appareil, la séance n'est pas notée : l'alerte le dit, au-dessus (#153). */}
          <h2 ref={suite}>{refusee ? 'Bravo' : "C'est noté"}, à demain&nbsp;!</h2>
          <p>{insecable(perdue ? `Cette séance n'est pas gardée : en rouvrant, l'application proposera la n° ${rouverte}.${prochaine && prochaine.numero !== rouverte ? ` Ensuite vient la n° ${prochaine.numero}, « ${prochaine.titre} ».` : ''}` : prochaine ? `La prochaine fois : séance n° ${prochaine.numero}, « ${prochaine.titre} ».` : 'Demain, un autre jeu, et peut-être un autre air. Les huit séances se rejouent autant qu’il veut.')}</p>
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
        <h2 id="t-seance" ref={suite}>
          <small>
            {aLaDemande
              ? `Séance à la demande · 5 minutes · n° ${montree.numero} sur ${SEANCES.length}`
              : montree.numero === ENSUITE
                ? 'Séance du jour · 5 minutes'
                : `Séance du jour · 5 minutes · n° ${montree.numero} sur ${SEANCES.length}`}
          </small>
          {insecable(montree.titre)}
        </h2>
        <p id="t-materiel">
          <strong>Il vous faut&nbsp;:</strong>
        </p>
        <Materiel choses={montree.materiel} />
        {montree.accorder && (
          <div className="boutons">
            <a className="bouton secondaire" href={lien('guitare', 'parents')} onClick={() => partirEnSeance()}>
              Accorder la guitare{montree.numero === 7 ? ', si vous la prenez' : ''}
            </a>
          </div>
        )}
        <ol className="etapes-seance">
          {etapesALire(montree, dejaFaite).map((e) => (
            // Une étape qui reste au coin des parents (« Voir où coller ») ne quitte pas la séance :
            // pas de lien « Revenir à la séance » vers la page où l'on est déjà (revue globale, S4).
            <li key={e.texte}>
              <span>{insecable(direCouleurs(e.texte))}</span>
              {e.route && (
                <a className="bouton secondaire" href={lien(e.route, 'parents')} onClick={e.route.startsWith('parents') ? () => montrer(e.route!.split('/')[1]!) : () => partirEnSeance({ auConcert: montree.numero === CONCERT && e.route === 'morceaux', derniere: e.route === derniereActivite(montree) ? { numero: montree.numero, jour: jour(new Date()) } : undefined })}>
                  {e.bouton && insecable(e.bouton)}
                </a>
              )}
            </li>
          ))}
        </ol>
        <div className="boutons" ref={noter}>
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
      <Repli id="conseils" titre="À 4 ans, ce qui marche" resume="Conseils courts, pour vous.">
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
      <Repli id="installer" titre="Sur l'écran d'accueil du téléphone" resume="Installez-la avant de commencer : l'application garde alors ses étoiles.">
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
        resume={`${efface ? 'Étoiles et séances effacées.' : 'Pour un petit frère ou une petite sœur.'}${estInstallee() && surAppareilApple() ? " Les étoiles gagnées dans Safari avant l'installation ne sont pas reprises ici." : ''}`}
      >
        <p role="status">{efface ? 'Les étoiles et les séances cochées sont effacées.' : "Efface les étoiles des morceaux et des jeux d'oreille, et les séances cochées."}</p>
        <div className="boutons">
          <button
            className="bouton secondaire"
            aria-disabled={efface || undefined}
            onClick={() => {
              // Pas `disabled` : le bouton touché perdrait le focus (#158).
              if (efface) return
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

/** Rien tant qu'on ne sait pas : la phrase ne change pas sous les yeux. */
function SansReseau() {
  const [prete, setPrete] = useState<EtatSansReseau | null>(null)
  useEffect(() => veille.suivreSansReseau(setPrete), [])
  if (!veille.possible) return <>{insecable('Dans ce navigateur, il faut du réseau pour ouvrir l’application. ')}</>
  if (prete === null) return null
  if (prete === 'refuse') return <>{insecable('Ce navigateur ne garde pas l’application : il faut du réseau pour l’ouvrir. Pour qu’il la garde, autorisez les cookies et données de site dans ses réglages. ')}</>
  return <>{insecable(prete ? 'Application prête sans réseau. ' : 'Pas encore prête sans réseau : gardez-la ouverte un moment, connectée. ')}</>
}

export function Parents({ ancre }: { ancre?: string }) {
  const [generation, setGeneration] = useState(0)
  const [, setTeinte] = useState(0)
  // Lu avant que la page n'oublie d'où l'on vient.
  const [depuisLEssai] = useState(venuDeLEssai)
  const [depuisLaSeance] = useState(venuDUneSeance)
  const origine = useOrigine()
  const adresse = useAdresse()
  // Venu d'un autre écran pour les repères : on y retourne ensuite, l'essai ou la séance continue, même après un rechargement.
  const enPassant = Boolean(ancre?.startsWith('gommettes')) && origine !== '' && origine !== 'parents'
  useEffect(() => {
    // Page quittée : après un rechargement, elle l'apprend avant l'application, et finirait la séance où l'on retourne.
    if (!enPassant && adresse.startsWith('parents')) finDeSeance()
  }, [enPassant, adresse])
  useEffect(() => {
    if (ancre) montrer(ancre, aNavigue())
  }, [ancre])
  return (
    <Page titre="Coin des parents" retourSeance={false} barre="parents">
      <RienGarde />
      <Seances key={generation} />
      {/* Les phrases des séances, au-dessus, suivent tout de suite les couleurs choisies. */}
      <Gommettes retour={enPassant && depuisLEssai ? 'essai' : (enPassant && depuisLaSeance) || (origine === 'parents' && ancre) ? 'seance' : null} vers={enPassant ? origine : undefined} onChange={() => setTeinte((t) => t + 1)} />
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
      <p className="discret centre-texte"><SansReseau />Le micro n'écoute que pendant un exercice, et rien n'est enregistré.</p>
    </Page>
  )
}
