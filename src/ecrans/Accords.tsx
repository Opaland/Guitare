import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSilenceEnPartant } from '../audio/silence'
import { couperLeSon, jouerAccord, jouerNote } from '../audio/synthe'
import { Clavier } from '../composants/Clavier'
import { Diagramme } from '../composants/Diagramme'
import { Page } from '../composants/Page'
import { Pastille } from '../composants/Pastille'
import { Signe } from '../composants/Signe'
import { accord, clavierDecale, consigneEnfant, DEBUT_DE_RONDE, doigts, notesDuDoigte, RONDE, TEMPS, toucherLaRonde, type Accord } from '../core/accords'
import { couleur, direCouleur, nom, reperesCourants } from '../core/notes'
import { lireClavier, lireGuitareJouet, lireLa } from '../core/reglages'
import { useEcranAllume } from '../ecranAllume'
import { Etoile } from './Morceaux'

type Instrument = 'clavier' | 'guitare'
type Qui = 'enfant' | 'parent'

/** Le temps que le signe d'une bonne touche reste à l'écran, en millisecondes. */
const DUREE_DU_SIGNE = 900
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
   * Quand glisser ne suffit pas à montrer le dessin sous les accords (texte agrandi), il passe devant les
   * choix, et y reste : rien ne saute sous le doigt quand la ronde s'arrête.
   */
  const [dessinDevant, setDessinDevant] = useState(false)
  const [battement, setBattement] = useState(0)
  const minuteur = useRef<number | null>(null)
  /** L'accord qui sonne et celui d'avant, à l'instant du toucher, sans attendre le prochain dessin. */
  const moment = useRef<{ id: Accord['id']; precedent: Accord['id'] | null; depart: number; passage: number } | null>(null)
  const [partie, setPartie] = useState(DEBUT_DE_RONDE)
  const [fetee, setFetee] = useState<{ midi: number; fois: number } | null>(null)
  const finDuSigne = useRef<number | undefined>(undefined)
  const decale = useMemo(() => clavierDecale(lireClavier(), la), [la])
  const instrumentALEcran = useRef<HTMLDivElement>(null)
  const accordsALEcran = useRef<HTMLDivElement>(null)
  const a = accord(choisi)
  const teinte = couleur(a.fondamentale)

  const arreter = useCallback(() => {
    if (minuteur.current !== null) window.clearInterval(minuteur.current)
    minuteur.current = null
    moment.current = null
    window.clearTimeout(finDuSigne.current)
    couperLeSon()
    setRonde(false)
    setFetee(null)
    setPartie(DEBUT_DE_RONDE)
  }, [])
  // La ronde se tait quand l'application passe derrière une autre, et quand on quitte l'écran.
  useSilenceEnPartant(arreter)
  useEffect(() => arreter, [arreter])
  // On joue sur le vrai clavier pendant qu'elle tourne : personne ne touche l'écran (#149).
  useEcranAllume(ronde)
  // La ronde lancée, ce qu'il faut toucher vient sous elle, et la page glisse juste assez pour le montrer (#91).
  useLayoutEffect(() => {
    if (!ronde) return
    const dessin = instrumentALEcran.current?.querySelector('.clavier, .diagramme')
    const accords = accordsALEcran.current
    if (!dessin || !accords) return
    const bas = dessin.getBoundingClientRect().bottom
    const haut = accords.getBoundingClientRect().top - 8
    // Les choix ne cèdent leur place que si les accords et le dessin ne tiennent pas ensemble autrement.
    if (!dessinDevant && bas - haut > window.innerHeight) return setDessinDevant(true)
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
    let n = 0
    const battre = () => {
      const temps = n % 4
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
  }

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
      <div key="dessin" ref={instrumentALEcran} className="clavier-large">
        <Clavier blanches={7} enAvant={new Set(jouees)} fetee={fetee} onJouer={toucher} etiquette="Les touches de l'accord" />
      </div>
    ) : (
      <div key="dessin" ref={instrumentALEcran} className="carte centre-diagramme">
        <Diagramme doigte={doigte} titre={`${a.nomComplet}, version ${qui}`} />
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
        <div className="boutons centre">
          <button className="bouton grand" onClick={ronde ? arreter : lancer}>
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
              {ronde ? <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /> : <path d="M7 4l13 8-13 8z" fill="currentColor" />}
            </svg>
            {ronde ? 'Stop' : 'Faire tourner la ronde'}
          </button>
        </div>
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
      </section>

      {/* Les deux choix avant le dessin : on les voit à l'ouverture (revue globale, S5).
          Si la place manque pendant la ronde, le dessin passe devant : la touche à jouer reste avec l'accord (#91). */}
      {dessinDevant ? [dessin, choix] : [choix, dessin]}

      {instrument === 'guitare' && lireGuitareJouet() && (
        <p className="discret" data-testid="guitare-jouet">
          Votre guitare est notée comme un jouet : ces accords n'y sonneront pas comme à l'écran. Pour jouer ensemble, prenez le clavier{decale && ' de l’écran : le vrai ne sonne pas comme lui'}.
        </p>
      )}

      <section className="carte chef" aria-live="polite" data-testid="chef">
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
          Do, Sol, La mineur, Fa, dans cet ordre et en boucle : ces quatre accords accompagnent des centaines de chansons.
          </p>
        </details>
      </section>
    </Page>
  )
}
