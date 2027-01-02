import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSilenceEnPartant } from '../audio/silence'
import { couperLeSon, jouerAccord, jouerNote, reposer } from '../audio/synthe'
import { Annonce, useAnnonce } from '../composants/Annonce'
import { Clavier } from '../composants/Clavier'
import { Diagramme } from '../composants/Diagramme'
import { Page } from '../composants/Page'
import { Pastille } from '../composants/Pastille'
import { Signe } from '../composants/Signe'
import { accord, clavierDecale, consigneEnfant, DEBUT_DE_RONDE, doigts, notesDuDoigte, RONDE, RONDE_SANS_PERSONNE, TEMPS, toucherLaRonde, type Accord } from '../core/accords'
import { couleur, direCouleur, nom, reperesCourants } from '../core/notes'
import { TOUCHES_BLANCHES } from '../core/piano'
import { lireClavier, lireGuitareJouet, lireLa } from '../core/reglages'
import { useEcranAllume } from '../ecranAllume'
import { Etoile } from './Morceaux'

type Instrument = 'clavier' | 'guitare'
type Qui = 'enfant' | 'parent'

/** Le temps que le signe d'une bonne touche reste à l'écran, en millisecondes. */
const DUREE_DU_SIGNE = 900
/** L'étoile gagnée se regarde plus longtemps : deux temps environ. */
const DUREE_DE_L_ETOILE = 1800
/** Le son de l'étoile, en secondes : quand part chacune de ses notes, combien elle dure, et le temps qu'elle met à s'éteindre. */
const SON_DE_L_ETOILE = { departs: [0.15, 0.24, 0.33], duree: 0.4, extinction: 0.17 }
/** Au-delà, un nombre : la rangée tient à côté des battements sur un petit téléphone. */
const ETOILES_MONTREES = 5
const TOUR = [...RONDE, 'mim'] as const

function notesJouees(a: Accord, instrument: Instrument, qui: Qui): number[] {
  if (instrument === 'guitare') return notesDuDoigte(qui === 'enfant' ? a.guitare.facile : a.guitare.complet)
  return qui === 'enfant' ? [a.fondamentale] : [...a.clavier]
}

const NOMBRE_DE_DOIGTS = ['sans l’autre main', 'avec un doigt de l’autre main', 'avec deux doigts de l’autre main', 'avec trois doigts de l’autre main']

export function Accords({ depart, instrumentDeDepart }: { depart?: Accord['id']; instrumentDeDepart?: Instrument }) {
  const [choisi, setChoisi] = useState<Accord['id']>(depart ?? 'do')
  const [instrument, setInstrument] = useState<Instrument>(instrumentDeDepart ?? 'clavier')
  const la = useMemo(lireLa, [])
  const [qui, setQui] = useState<Qui>('enfant')
  const [ronde, setRonde] = useState(false)
  /**
   * Quand la place manque (petit écran, texte agrandi), le dessin et sa consigne passent devant les choix,
   * et y restent : rien ne saute sous le doigt quand la ronde s'arrête.
   */
  const [dessinDevant, setDessinDevant] = useState(false)
  const [battement, setBattement] = useState(0)
  const minuteur = useRef<number | null>(null)
  /** L'accord qui sonne et celui d'avant, à l'instant du toucher, sans attendre le prochain dessin. */
  const moment = useRef<{ id: Accord['id']; precedent: Accord['id'] | null; depart: number; passage: number } | null>(null)
  const [partie, setPartie] = useState(DEBUT_DE_RONDE)
  const [fetee, setFetee] = useState<{ midi: number; fois: number } | null>(null)
  const finDuSigne = useRef<number | undefined>(undefined)
  /** L'étoile qu'on vient de gagner, en grand sur la touche qui l'a donnée. */
  const [gagnee, setGagnee] = useState<{ midi: number; fois: number } | null>(null)
  const finDeLEtoile = useRef<number | undefined>(undefined)
  const derniereAction = useRef(0)
  const [arreteeSeule, setArreteeSeule] = useState(false)
  // Deux voix : l'étoile et l'accord suivant peuvent arriver ensemble, aucune n'efface l'autre.
  const { message, dire } = useAnnonce()
  const { message: messageDeLEtoile, dire: direEtoile } = useAnnonce()
  const decale = useMemo(() => clavierDecale(lireClavier(), la), [la])
  const instrumentALEcran = useRef<HTMLDivElement>(null)
  const accordsALEcran = useRef<HTMLDivElement>(null)
  const consigneALEcran = useRef<HTMLElement>(null)
  const a = accord(choisi)
  const teinte = couleur(a.fondamentale)

  const arreter = useCallback(() => {
    if (minuteur.current !== null) window.clearInterval(minuteur.current)
    minuteur.current = null
    moment.current = null
    window.clearTimeout(finDuSigne.current)
    window.clearTimeout(finDeLEtoile.current)
    couperLeSon()
    setRonde(false)
    setArreteeSeule(false)
    setFetee(null)
    setGagnee(null)
    setPartie(DEBUT_DE_RONDE)
  }, [])
  // La ronde se tait quand l'application passe derrière une autre, et quand on quitte l'écran.
  useSilenceEnPartant(arreter)
  useEffect(() => arreter, [arreter])
  // On joue sur le vrai clavier pendant qu'elle tourne : personne ne touche l'écran (#149).
  useEcranAllume(ronde)
  // Tout geste sur l'écran compte, pas seulement les touches : tant qu'il y a quelqu'un, elle tourne.
  useEffect(() => {
    if (!ronde) return
    const agir = () => { derniereAction.current = performance.now() }
    window.addEventListener('pointerdown', agir)
    window.addEventListener('keydown', agir)
    // Un lecteur d'écran n'envoie que des clics.
    window.addEventListener('click', agir)
    return () => {
      window.removeEventListener('pointerdown', agir)
      window.removeEventListener('keydown', agir)
      window.removeEventListener('click', agir)
    }
  }, [ronde])
  // À l'ouverture, une fois : si la consigne sort par le bas, les choix lui laissent la place. Jamais ensuite, un choix
  // qui déplacerait les boutons les ôterait de sous le doigt. Couché, le dessin est à côté : les choix restent.
  useLayoutEffect(() => {
    const bas = consigneALEcran.current?.getBoundingClientRect().bottom ?? 0
    if (window.innerHeight > window.innerWidth && bas > window.innerHeight) setDessinDevant(true)
  }, [])
  // La ronde lancée, ce qu'il faut toucher vient sous elle, et la page glisse juste assez pour le montrer (#91).
  useLayoutEffect(() => {
    if (!ronde) return
    const dessin = instrumentALEcran.current?.querySelector('.clavier, .diagramme')
    const accords = accordsALEcran.current
    if (!dessin || !accords) return
    const bas = dessin.getBoundingClientRect().bottom
    const haut = accords.getBoundingClientRect().top - 8
    // Les choix ne cèdent leur place que si les accords et le dessin ne tiennent pas ensemble autrement. Côte à côte, il n'y a rien à céder.
    if (!dessinDevant && dessin.getBoundingClientRect().left < accords.getBoundingClientRect().right && bas - haut > window.innerHeight) return setDessinDevant(true)
    // Jamais au point de cacher les accords, quitte à remonter : « Stop » et l'accord en cours restent à l'écran.
    const pas = Math.min(Math.max(bas - window.innerHeight, 0), haut)
    if (pas !== 0) window.scrollBy(0, pas)
  }, [ronde, dessinDevant])

  const sonner = (id: Accord['id']) => {
    const x = accord(id)
    // On entend toujours l'accord entier, quel que soit ce que l'enfant joue par-dessus.
    jouerAccord(instrument === 'guitare' ? notesDuDoigte(x.guitare.complet) : [x.fondamentale - 12, ...x.clavier], TEMPS * 3.6, instrument === 'guitare' ? 'corde' : 'clavier', 0, la)
  }

  const lancer = () => {
    arreter()
    derniereAction.current = performance.now()
    let n = 0
    const battre = () => {
      const temps = n % 4
      // Plus personne depuis longtemps : elle finit son tour, se tait, et laisse l'écran s'éteindre (règle 5).
      if (n % (4 * RONDE.length) === 0 && performance.now() - derniereAction.current >= RONDE_SANS_PERSONNE) {
        arreter()
        reposer()
        setArreteeSeule(true)
        return
      }
      const id = RONDE[Math.floor(n / 4) % RONDE.length]!
      if (temps === 0) {
        moment.current = { id, precedent: moment.current?.id ?? null, depart: performance.now(), passage: n / 4 }
        setChoisi(id)
        sonner(id)
      }
      setBattement(n)
      n++
    }
    battre()
    minuteur.current = window.setInterval(battre, TEMPS * 1000)
    setRonde(true)
  }

  const choisir = (id: Accord['id']) => {
    arreter()
    setChoisi(id)
    sonner(id)
  }

  const toucher = (midi: number) => {
    jouerNote(midi, 1, 'clavier', 0, la)
    const m = moment.current
    if (!m) return
    const suite = toucherLaRonde(partie, midi, { ...m, depuis: performance.now() - m.depart })
    // Une autre touche sonne, et rien d'autre : rien à l'écran ne dit « raté ».
    if (!suite.bonne) return
    setPartie(suite.partie)
    setFetee((f) => ({ midi, fois: (f?.fois ?? 0) + 1 }))
    window.clearTimeout(finDuSigne.current)
    finDuSigne.current = window.setTimeout(() => setFetee(null), DUREE_DU_SIGNE)
    if (suite.partie.etoiles === partie.etoiles) return
    // Les notes de l'accord qui sonne, une octave plus haut et plus doux : l'étoile s'entend sans rien brouiller.
    // Gagnée tard, elle se presse pour finir avant l'accord suivant ; trop tard, elle se tait.
    const { departs, duree, extinction } = SON_DE_L_ETOILE
    const reste = 4 * TEMPS - (performance.now() - m.depart) / 1000
    const allure = Math.min(1, (reste - extinction) / (departs.at(-1)! + duree))
    if (allure >= 0.5) accord(m.id).clavier.forEach((n, i) => jouerNote(n + 12, duree * allure, 'clavier', departs[i]! * allure, la, 60))
    setGagnee({ midi, fois: suite.partie.etoiles })
    window.clearTimeout(finDeLEtoile.current)
    finDeLEtoile.current = window.setTimeout(() => setGagnee(null), DUREE_DE_L_ETOILE)
  }

  // Pendant la ronde, l'accord change toutes les trois secondes : deux mots, pas la consigne entière par-dessus la musique.
  useEffect(() => {
    if (!ronde) return dire(arreteeSeule ? 'La ronde s’est arrêtée.' : '')
    dire(`À jouer : ${instrument === 'clavier' && qui === 'enfant' ? nom(a.fondamentale) : a.nomComplet}`)
  }, [ronde, arreteeSeule, a, instrument, qui, dire])
  useEffect(() => direEtoile(ronde && partie.etoiles > 0 ? 'Étoile !' : ''), [ronde, partie.etoiles, direEtoile])

  const jouees = notesJouees(a, instrument, qui)
  const doigte = qui === 'enfant' ? a.guitare.facile : a.guitare.complet

  const choix = (
    <div key="choix" className="choix">
      <div className="onglets" role="group" aria-label="Instrument">
        {(['clavier', 'guitare'] as const).map((i) => (
          <button key={i} className="onglet" aria-pressed={instrument === i} onClick={(e) => {
            // La ronde lancée garde le son de son instrument : on l'arrête plutôt que de mentir.
            if (i !== instrument) {
              // Ce qui est au-dessus change de hauteur (la ronde s'arrête, le dessin change) : la page suit pour garder le bouton sous le doigt,
              // autant qu'elle peut glisser. Tout en haut, elle ne peut pas descendre : le bouton remonte de la ligne des battements.
              const bouton = e.currentTarget
              const avant = bouton.getBoundingClientRect().top
              arreter()
              window.requestAnimationFrame(() => window.scrollBy(0, bouton.getBoundingClientRect().top - avant))
            }
            setInstrument(i)
          }}>
            {i === 'clavier' ? 'Au clavier' : 'À la guitare'}
          </button>
        ))}
      </div>
      <div className="onglets" role="group" aria-label="Qui joue">
        {(['enfant', 'parent'] as const).map((q) => (
          <button key={q} className="onglet" aria-pressed={qui === q} onClick={() => setQui(q)}>
            {q === 'enfant' ? 'Version enfant' : 'Version parent'}
          </button>
        ))}
      </div>
    </div>
  )
  const dessin =
    instrument === 'clavier' ? (
      <div ref={instrumentALEcran} className="clavier-large">
        <Clavier blanches={7} enAvant={new Set(jouees)} fetee={fetee} onJouer={toucher} etiquette="Les touches de l'accord" />
        {/* Sur le haut de la touche gagnante : ni sous le doigt, ni devant un rond. */}
        {gagnee && (
          <span key={gagnee.fois} className="etoile-gagnee" style={{ left: `${((TOUCHES_BLANCHES.findIndex((m) => m === gagnee.midi) + 0.5) / 7) * 100}%` }} aria-hidden="true">
            <Etoile taille={72} />
            {/* Des rayons entre ses branches : l'étoile seule est aussi le signe du Fa (Noé). */}
            <svg className="rayons" viewBox="-12 -12.3 24 24" aria-hidden="true">
              {[36, 108, 180, 252, 324].map((angle) => (
                <line key={angle} y1={-7.6} y2={-11} transform={`rotate(${angle})`} />
              ))}
            </svg>
          </span>
        )}
      </div>
    ) : (
      <div ref={instrumentALEcran} className="carte centre-diagramme">
        <Diagramme doigte={doigte} titre={`${a.nomComplet}, version ${qui}`} />
      </div>
    )
  const consigne = (
    <section ref={consigneALEcran} className="carte chef" aria-live={ronde ? 'off' : 'polite'} data-testid="chef">
      <Pastille midi={a.fondamentale} taille={96} />
      <div>
        <p className="consigne">{a.nomComplet}</p>
        <p>
          {instrument === 'clavier'
            ? qui === 'enfant'
              ? decale
                ? `L'enfant touche le ${nom(a.fondamentale)} (${direCouleur(a.fondamentale)}) `
                : `L'enfant appuie sur la touche ${nom(a.fondamentale)} (${direCouleur(a.fondamentale)}), celle du dessin : c'est la note du chef.`
              : `Trois touches ensemble : ${a.clavier.map((m) => nom(m)).join(', ')}${decale ? ', ' : '.'}`
            : qui === 'enfant'
              ? consigneEnfant(a)
              : `L'accord complet, ${NOMBRE_DE_DOIGTS[doigts(doigte)]}.`}
          {/* Dans la consigne, pas en plus : elle reste entière sur un petit téléphone (#139). */}
          {instrument === 'clavier' && decale && <span data-testid="clavier-decale">sur l’écran : votre clavier ne sonne pas comme la ronde.</span>}
        </p>
      </div>
    </section>
  )

  // Sous le dessin, jamais au-dessus : les touches restent sous le doigt. Née avec son texte, elle ne se
  // dirait pas : c'est « Annonce » qui la dit.
  const arret = arreteeSeule && (
    <p className="carte arretee-seule" data-testid="arretee-seule">
      Personne n’a touché l’écran depuis {RONDE_SANS_PERSONNE / 60_000} minutes : la ronde s’est arrêtée. <span className="encore">Pour jouer encore, faites-la repartir.</span>
    </p>
  )

  // Ensemble : couché, une colonne à eux trois, sans rien devoir à la hauteur des accords d'à côté (#177).
  const aJouer = (
    <div key="a-jouer" className="a-jouer">
      {dessin}
      {arret}
      {consigne}
    </div>
  )

  return (
    <Page titre="Accords magiques">
      <section className="carte" aria-labelledby="t-ronde">
        <h2 id="t-ronde">La ronde magique</h2>
        <div ref={accordsALEcran} className="ronde-magique" role="group" aria-label="Les quatre accords magiques, dans l'ordre">
          {TOUR.map((id) => {
            const x = accord(id)
            const c = couleur(x.fondamentale)
            return (
              <button
                key={id}
                className={`accord${id === choisi ? ' choisi' : ''}${id === 'mim' ? ' bonus' : ''}`}
                style={{ background: c.fond, color: c.texte }}
                aria-pressed={id === choisi}
                aria-label={`${x.nomComplet}, ${c.nom}`}
                onClick={() => choisir(id)}
              >
                {/* Avec le piano de la famille, deux accords sont verts : le rond ou le lapin les sépare. */}
                {reperesCourants() === 'piano' && <Signe midi={x.fondamentale} taille={18} />}
                {x.nom}
              </button>
            )
          })}
        </div>
        <div className="commande">
          <button className="bouton grand" onClick={ronde ? arreter : lancer}>
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
              {ronde ? <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /> : <path d="M7 4l13 8-13 8z" fill="currentColor" />}
            </svg>
            {ronde ? 'Stop' : 'Faire tourner la ronde'}
          </button>
          {/* Arrêtée seule, son rang garde sa place : le clavier ne bouge pas pendant qu'un enfant revient. */}
          {arreteeSeule && <div className="rang-de-la-ronde" />}
          {ronde && (
            <div className="rang-de-la-ronde" data-testid="rang-de-la-ronde">
              <p className="battements" aria-hidden="true">
                {[0, 1, 2, 3].map((t) => (
                  <span key={t} className={battement % 4 === t ? 'bat' : ''} style={{ background: teinte.fond }} />
                ))}
              </p>
              {partie.etoiles > 0 && (
                <p className="etoiles" role="img" aria-label={`${partie.etoiles} étoile${partie.etoiles > 1 ? 's' : ''}`} data-testid="etoiles-ronde">
                  {Array.from({ length: Math.min(partie.etoiles, ETOILES_MONTREES) }, (_, i) => (
                    <span key={i} className="pluie">
                      <Etoile taille={28} />
                    </span>
                  ))}
                  {partie.etoiles > ETOILES_MONTREES && <strong> +{partie.etoiles - ETOILES_MONTREES}</strong>}
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Les deux choix avant le dessin : on les voit à l'ouverture (revue globale, S5).
          Si la place manque, le dessin et la consigne passent devant : la touche à jouer et le geste restent avec l'accord (#91). */}
      {dessinDevant ? [aJouer, choix] : [choix, aJouer]}

      {instrument === 'guitare' && lireGuitareJouet() && (
        <p className="discret" data-testid="guitare-jouet">
          Votre guitare est notée comme un jouet : ces accords n'y sonneront pas comme à l'écran. Pour jouer ensemble, prenez le clavier{decale && ' de l’écran : le vrai ne sonne pas comme lui'}.
        </p>
      )}

      {/* Après la consigne : sur un petit téléphone, le geste à faire se voit avec le dessin. */}
      {instrument === 'guitare' && (
        <p className="discret">
          La grosse corde est à gauche. Un rond de couleur = un doigt, juste derrière la barrette ; un petit cercle vide, en haut = corde grattée sans doigt. Deux ronds reliés par une barre sombre = un
          seul doigt couché sur les deux cordes. Une croix = corde qu'on ne gratte pas.
        </p>
      )}

      <section className="carte" aria-labelledby="t-conseil">
        <h2 id="t-conseil">Pour le parent</h2>
        <p>
          {instrument === 'clavier'
            ? 'Au clavier, les quatre accords tiennent sur les sept premières touches blanches. À 4 ans, une seule touche suffit : celle qui a la couleur et le dessin de l’accord, pendant que la ronde tourne. Sur l’écran, son rond saute quand c’est elle ; une étoile arrive quand il a trouvé les quatre.'
            : qui === 'enfant'
              ? a.conseil
              : `Version parent : l’accord complet du diagramme. Jouez-le pendant qu’il gratte les cordes fines, ou pendant qu’il joue la note du chef au clavier${decale ? ' de l’écran' : ''}.`}
        </p>
        <p className="discret">Le Mi mineur, à droite, est le cadeau de la guitare : en version enfant, il se joue sans appuyer sur aucune corde.</p>
        <details className="curieux">
          <summary>Pourquoi « magiques » ?</summary>
          <p>
            C’est notre mot pour ces quatre accords, qui tournent toujours dans le même ordre : Do, Sol, La mineur, Fa. Au clavier, une seule touche suffit à l’enfant : elle fait partie de l’accord que
            joue l’écran.
          </p>
        </details>
      </section>
      <Annonce message={message} />
      <Annonce message={messageDeLEtoile} />
    </Page>
  )
}
