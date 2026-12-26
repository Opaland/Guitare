import { useEffect, useState } from 'react'
import journalBrut from '../../CHANGELOG.md?raw'
import { finDeSeance, Page, partirEnSeance } from '../composants/Page'
import { Pastille } from '../composants/Pastille'
import { dateEnFrancais, lireJournal } from '../core/journal'
import { COULEURS } from '../core/notes'
import { effacerEtoiles } from '../core/progres'
import { effacerSeances, jourLocal, lireJourDeSeance, lireSeancesFaites, marquerSeance, noterJourDeSeance, seanceDuJour, seanceFaiteAujourdhui, SEANCES } from '../core/seances'
import { lien } from '../route'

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
        (Si), <strong>jaune</strong> pour la plus fine (Mi). La plus grosse corde est un Mi aussi : une gommette jaune sur laquelle vous dessinez deux oreilles — c'est « l'ours », comme à l'écran.
      </p>
    </section>
  )
}

function Seances({ ouverte }: { ouverte?: number }) {
  const [faites, setFaites] = useState(lireSeancesFaites)
  const [jour, setJour] = useState(lireJourDeSeance)
  const duJour = seanceDuJour(faites)
  const toutFait = faites.length === SEANCES.length
  // Une séance ouverte depuis la liste (« à la demande ») passe devant celle du jour.
  const finiPourAujourdhui = seanceFaiteAujourdhui(jour, new Date())
  // (Ouvrir depuis la liste la séance qui est déjà celle du jour ne change rien — sauf
  // si la journée est close : c'est alors prendre de l'avance, à la demande.)
  const aLaDemande = SEANCES.find((s) => s.numero === ouverte && (s.numero !== duJour.numero || toutFait || finiPourAujourdhui))
  const montree = aLaDemande ?? duJour
  const liste = (
    <section className="carte" aria-labelledby="t-seances">
      <h2 id="t-seances">Les huit séances</h2>
      <p className="discret">Touchez une séance pour l'ouvrir, même si ce n'est pas son tour.</p>
      <ul className="liste-seances">
        {SEANCES.map((s) => {
          const faite = faites.includes(s.numero)
          return (
            <li key={s.numero} className={faite ? 'faite' : ''}>
              <a href={lien(`parents/seance/${s.numero}`)} aria-label={`${s.numero}. ${s.titre} — ouvrir cette séance`}>
                {s.numero}. {s.titre}
              </a>
              <button
                aria-pressed={faite}
                aria-label={`Séance ${s.numero}, ${s.titre} : ${faite ? 'faite' : 'à faire'}`}
                onClick={() => {
                  // Décocher, c'est corriger : on oublie aussi le « à demain ».
                  if (faite) {
                    noterJourDeSeance(null)
                    setJour(null)
                  }
                  setFaites(marquerSeance(s.numero, !faite))
                }}
              >
                {faite ? '✓ faite' : 'à faire'}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )

  // Une séance a été faite aujourd'hui : on félicite et on s'arrête là jusqu'à demain,
  // sans afficher déjà la suivante — sauf si le parent la demande.
  if (finiPourAujourdhui && !aLaDemande) {
    return (
      <>
        <section className="carte seance-du-jour reussite" role="status" data-testid="seance-du-jour">
          <h2>C'est noté, à demain !</h2>
          <p>{toutFait ? 'Les huit séances sont faites. Le concert se rejoue autant qu’il veut.' : `La prochaine fois : séance n° ${duJour.numero}, « ${duJour.titre} ».`}</p>
          <div className="boutons">
            {/* Un lien, pas un état : la séance ouverte reste la même quand on revient d'une étape. */}
            <a className="bouton secondaire" href={lien(`parents/seance/${duJour.numero}`)}>
              {toutFait ? 'Rejouer le concert' : 'Voir la prochaine séance'}
            </a>
          </div>
        </section>
        {liste}
      </>
    )
  }

  const dejaFaite = faites.includes(montree.numero)
  return (
    <>
      <section className="carte seance-du-jour" aria-labelledby="t-seance" data-testid="seance-du-jour">
        <h2 id="t-seance">
          <small>
            {aLaDemande
              ? `Séance à la demande · 5 minutes · n° ${montree.numero} sur ${SEANCES.length}`
              : toutFait
                ? 'Toutes les séances sont faites — à rejouer :'
                : `Séance du jour · 5 minutes · n° ${montree.numero} sur ${SEANCES.length}`}
          </small>
          {montree.titre}
        </h2>
        <p>
          <strong>Il vous faut :</strong> {montree.materiel}
        </p>
        <ol className="etapes-seance">
          {montree.etapes.map((e) => (
            <li key={e.texte}>
              <span>{e.texte}</span>
              {e.route && (
                <a className="bouton secondaire" href={lien(aLaDemande && e.route.startsWith('parents/') ? `${e.route}/${montree.numero}` : e.route)} onClick={() => partirEnSeance(aLaDemande ? `parents/seance/${montree.numero}` : 'parents')}>
                  {e.bouton}
                </a>
              )}
            </li>
          ))}
        </ol>
        <div className="boutons">
          {(!dejaFaite || aLaDemande) && (
            <button
              className="bouton"
              onClick={() => {
                const aujourdhui = jourLocal(new Date())
                noterJourDeSeance(aujourdhui)
                setJour(aujourdhui)
                setFaites(marquerSeance(montree.numero, true))
                if (aLaDemande) location.hash = lien('parents')
              }}
            >
              C'est fait pour aujourd'hui
            </button>
          )}
          {aLaDemande && (
            <a className="bouton secondaire" href={lien('parents')}>
              Revenir à la séance du jour
            </a>
          )}
        </div>
        <p className="discret">Cinq minutes, pas plus. On s'arrête sur une réussite, avant qu'il en ait assez.</p>
        {!aLaDemande && <p className="discret">Il vous manque quelque chose ? Touchez une autre séance dans la liste, juste en dessous.</p>}
      </section>

      {liste}
    </>
  )
}

function Conseils({ onEfface }: { onEfface: () => void }) {
  const [efface, setEfface] = useState(false)
  return (
    <>
      <section className="carte" aria-labelledby="t-conseils">
        <h2 id="t-conseils">À 4 ans, ce qui marche</h2>
        <ul>
          <li>Cinq minutes par jour valent mieux qu'une demi-heure le dimanche.</li>
          <li>Vous à côté, toujours : c'est un jeu à deux, pas un devoir.</li>
          <li>Une fausse note n'est pas une faute. On rit et on recommence.</li>
          <li>
            À la guitare, pincer une corde à vide est déjà de la musique. Appuyer sur une case en même temps vient souvent vers 5 ou 6 ans : les
            accords « à un doigt » sont là pour essayer, sans insister — posez le doigt pour lui si besoin.
          </li>
          <li>Rangez les instruments à sa hauteur : il y retournera tout seul.</li>
        </ul>
      </section>
      <section className="carte" aria-labelledby="t-installer">
        <h2 id="t-installer">Sur l'écran d'accueil du téléphone</h2>
        <ul>
          <li>
            <strong>iPhone, iPad :</strong> dans Safari, bouton Partager, puis « Sur l'écran d'accueil ».
          </li>
          <li>
            <strong>Android :</strong> dans Chrome, menu ⋮, puis « Installer l'application ».
          </li>
        </ul>
        <p className="discret">Une fois ouverte, l'application marche sans réseau. Le micro n'écoute que pendant un exercice, et rien n'est enregistré.</p>
      </section>
      <section className="carte" aria-labelledby="t-etoiles">
        <h2 id="t-etoiles">Repartir de zéro</h2>
        <p>{efface ? 'Les étoiles et les séances cochées sont effacées.' : 'Pour recommencer avec un petit frère ou une petite sœur : efface les étoiles et les séances cochées.'}</p>
        <div className="boutons">
          <button
            className="bouton secondaire"
            disabled={efface}
            onClick={() => {
              effacerEtoiles()
              effacerSeances()
              setEfface(true)
              onEfface()
            }}
          >
            Tout remettre à zéro
          </button>
        </div>
      </section>
    </>
  )
}

export function Parents({ ancre, seance }: { ancre?: string; seance?: number }) {
  const [generation, setGeneration] = useState(0)
  useEffect(finDeSeance, [])
  useEffect(() => {
    if (ancre) document.getElementById(`t-${ancre}`)?.scrollIntoView()
    else if (seance !== undefined) window.scrollTo({ top: 0 })
  }, [ancre, seance])
  return (
    <Page titre="Coin des parents">
      <Seances key={generation} ouverte={seance} />
      <Gommettes />
      <Conseils onEfface={() => setGeneration((g) => g + 1)} />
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
