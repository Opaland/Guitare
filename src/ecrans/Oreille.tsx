import { useCallback, useEffect, useRef, useState } from 'react'
import { couperLeSon, jouerNote } from '../audio/synthe'
import { Clavier } from '../composants/Clavier'
import { Page } from '../composants/Page'
import { couleur, nom, rang } from '../core/notes'
import { apresReponse, DEBUT, NIVEAUX, question, raccourcir, suiteEcho, toucherEcho, type Question, type Voix } from '../core/oreille'
import { lien } from '../route'
import { Etoile } from './Morceaux'

const ANIMAL: Record<Voix, { dessin: string; nom: string; voix: string }> = {
  grave: { dessin: '🐻', nom: 'l’ours', voix: 'grosse voix, grave' },
  aigu: { dessin: '🐦', nom: 'l’oiseau', voix: 'petite voix, aiguë' },
}

/**
 * Des minuteurs qu'on rend en quittant l'écran, avec le son. Même chose quand l'application passe
 * derrière une autre ; `auRetrait` remet alors le jeu dans un état d'où l'enfant peut repartir.
 */
function useMinuteurs(auRetrait: () => void) {
  const retrait = useRef(auRetrait)
  useEffect(() => {
    retrait.current = auRetrait
  })
  const liste = useRef<number[]>([])
  const vider = useCallback(() => {
    liste.current.forEach((m) => window.clearTimeout(m))
    liste.current = []
  }, [])
  const dans = useCallback((ms: number, quoi: () => void) => {
    liste.current.push(window.setTimeout(quoi, ms))
  }, [])
  useEffect(() => {
    const cacher = () => {
      if (!document.hidden) return
      vider()
      couperLeSon()
      retrait.current()
    }
    document.addEventListener('visibilitychange', cacher)
    return () => {
      document.removeEventListener('visibilitychange', cacher)
      vider()
      couperLeSon()
    }
  }, [vider])
  return { dans, vider }
}

function fanfare() {
  ;[0, 4, 7].forEach((intervalle, i) => jouerNote(72 + intervalle, 0.4, 'clavier', i * 0.1))
}

function Etoiles({ nombre }: { nombre: number }) {
  return (
    <p className="rang-etoiles" role="img" aria-label={`${nombre} étoile${nombre > 1 ? 's' : ''}`} data-testid="etoiles">
      {Array.from({ length: Math.min(nombre, 10) }, (_, i) => (
        <Etoile key={i} taille={30} />
      ))}
      {nombre > 10 && <strong> +{nombre - 10}</strong>}
    </p>
  )
}

/** Un seul bouton du début à la fin, dont le dessin change : au clavier d'ordinateur, on ne le perd pas. */
function Lecture({ onClick, premier, oreille = false, inactif = false }: { onClick: () => void; premier: boolean; oreille?: boolean; inactif?: boolean }) {
  return (
    <button
      className={`bouton grand rond${premier ? ' appelle' : ''}${oreille ? ' secondaire' : ''}`}
      aria-label={premier ? 'Commencer : écouter' : 'Réécouter'}
      aria-disabled={inactif || undefined}
      onClick={inactif ? undefined : onClick}
    >
      {oreille ? (
        <span className="oreille-dessin" aria-hidden="true">
          👂
        </span>
      ) : (
        <svg viewBox="0 0 24 24" width="40" height="40" aria-hidden="true">
          <path d="M7 4.5v15l12.5-7.5z" fill="currentColor" />
        </svg>
      )}
    </button>
  )
}

function GraveOuAigu() {
  const [partie, setPartie] = useState(DEBUT)
  const [q, setQ] = useState<Question | null>(null)
  /** L'enfant s'est trompé sur cette question : on lui montre, il se corrige, sans étoile. */
  const [montre, setMontre] = useState(false)
  const [bravo, setBravo] = useState<Voix | null>(null)
  const passees = useRef<Voix[]>([])
  const { dans, vider } = useMinuteurs(() => {
    // La question suivante n'arrivera pas toute seule : le gros bouton la relancera.
    if (bravo === null) return
    setQ(null)
    setBravo(null)
    setMontre(false)
  })

  /** Une seule voix à la fois : deux notes mêlées fausseraient l'écoute. */
  const chanter = (midi: number) => {
    couperLeSon()
    jouerNote(midi, 1.3, 'corde')
  }
  const poser = (niveau: number) => {
    const nouvelle = question(niveau, Math.random, passees.current)
    passees.current.push(nouvelle.reponse)
    setQ(nouvelle)
    setMontre(false)
    setBravo(null)
    chanter(nouvelle.midi)
  }

  const repondre = (voix: Voix) => {
    // Avant de commencer, toucher un animal fait entendre sa voix.
    if (q === null) return void chanter(voix === 'grave' ? NIVEAUX[0]!.graves[0]! : NIVEAUX[0]!.aigus[0]!)
    if (bravo !== null) return
    vider()
    if (voix !== q.reponse) {
      setMontre(true)
      setPartie((p) => apresReponse(p, false))
      dans(350, () => chanter(q.midi))
      return
    }
    const suite = montre ? partie : apresReponse(partie, true)
    setPartie(suite)
    setBravo(voix)
    fanfare()
    dans(1500, () => poser(suite.niveau))
  }

  return (
    <>
      <div className="jeu-oreille" data-testid="grave-aigu">
        <Lecture premier={q === null} inactif={bravo !== null} onClick={() => (q === null ? poser(partie.niveau) : chanter(q.midi))} />
        <div className="animaux">
          {(['grave', 'aigu'] as const).map((voix) => (
            <button
              key={voix}
              className={`animal${bravo === voix ? ' bravo' : ''}${montre && q?.reponse === voix ? ' montre' : ''}`}
              aria-label={`${ANIMAL[voix].nom}, ${ANIMAL[voix].voix}`}
              onClick={() => repondre(voix)}
            >
              <span aria-hidden="true">{ANIMAL[voix].dessin}</span>
            </button>
          ))}
        </div>
        <Etoiles nombre={partie.etoiles} />
      </div>
      <section className="carte pour-le-parent" aria-live="polite">
        <h2>Pour le parent</h2>
        <p data-testid="reponse">
          {q === null
            ? 'Touchez l’ours puis l’oiseau pour entendre leurs voix, puis le gros bouton pour commencer.'
            : bravo !== null
              ? `Oui : c’était ${ANIMAL[q.reponse].nom}.`
              : montre
                ? `C’était ${ANIMAL[q.reponse].nom} (${ANIMAL[q.reponse].voix}) : il gigote, votre enfant le touche et on continue.`
                : `La bonne réponse : ${ANIMAL[q.reponse].nom} (${ANIMAL[q.reponse].voix}).`}
        </p>
        <p className="discret">
          L'écran joue une note : est-ce la grosse voix de l'ours, ou la petite voix de l'oiseau ? Une erreur ne retire rien. Après trois
          bonnes réponses de suite, les deux voix se rapprochent
          {partie.niveau > 0 ? ` (niveau ${partie.niveau + 1} sur ${NIVEAUX.length})` : ''}. Montez le volume du téléphone : sa petite enceinte
          rend mal les sons graves.
        </p>
      </section>
    </>
  )
}

function Echo() {
  const [manche, setManche] = useState(1)
  const [suite, setSuite] = useState<number[] | null>(null)
  const [position, setPosition] = useState(0)
  /** La touche que l'écran est en train de montrer ; null quand c'est à l'enfant. */
  const [montree, setMontree] = useState<number | null>(null)
  const [aLui, setALui] = useState(false)
  const [etoiles, setEtoiles] = useState(0)
  const erreurs = useRef(0)
  /** La suite est réussie : l'écran prépare la manche suivante, réécouter l'annulerait. */
  const [gagne, setGagne] = useState(false)
  const { dans, vider } = useMinuteurs(() => {
    if (aLui) return
    if (gagne) setManche((n) => n + 1)
    setSuite(null)
    setGagne(false)
    setMontree(null)
  })

  const montrer = (notes: number[], apres = 0) => {
    vider()
    setMontree(null)
    setALui(false)
    setGagne(false)
    setPosition(0)
    notes.forEach((midi, i) => {
      dans(apres + i * 800, () => {
        setMontree(midi)
        jouerNote(midi, 0.7, 'clavier')
      })
      dans(apres + i * 800 + 600, () => setMontree(null))
    })
    dans(apres + notes.length * 800, () => setALui(true))
  }
  const lancer = (numero: number) => {
    const nouvelle = suiteEcho(numero, Math.random)
    erreurs.current = 0
    setManche(numero)
    setSuite(nouvelle)
    montrer(nouvelle, 300)
  }

  const toucher = (midi: number) => {
    jouerNote(midi, 0.7, 'clavier')
    if (suite === null || !aLui) return
    const resultat = toucherEcho(suite, position, midi)
    if (resultat === 'bonne') return setPosition((p) => p + 1)
    if (resultat === 'fausse') {
      erreurs.current++
      if (erreurs.current < 2) return montrer(suite, 900)
      // Il cale : une suite plus courte, pour finir sur une réussite (revue du lot 12, Claire).
      erreurs.current = 0
      const courte = raccourcir(suite)
      setSuite(courte)
      return montrer(courte, 900)
    }
    setEtoiles((n) => n + 1)
    setALui(false)
    setGagne(true)
    dans(500, fanfare)
    dans(1600, () => lancer(manche + 1))
  }

  const dire = (notes: number[]) => notes.map((m) => `${nom(m)} (${couleur(m).nom})`).join(', ')
  return (
    <>
      <div className="jeu-oreille" data-testid="echo">
        <div className="tour" data-tour={suite === null ? 'avant' : aLui ? 'enfant' : 'ecran'}>
          <Lecture premier={suite === null} oreille={aLui} inactif={gagne} onClick={() => (suite === null ? lancer(manche) : montrer(suite))} />
          <span className={`a-toi${aLui ? ' oui' : ''}`} aria-hidden="true">
            👇
          </span>
        </div>
        <div className="clavier-large">
          <Clavier blanches={5} etiquette="Le clavier à l'écran" enAvant={montree === null ? undefined : new Set([rang(montree)])} onJouer={toucher} />
        </div>
        <Etoiles nombre={etoiles} />
      </div>
      <section className="carte pour-le-parent" aria-live="polite">
        <h2>Pour le parent</h2>
        <p data-testid="reponse">
          {suite === null
            ? 'Touchez le gros bouton : l’écran joue une note, votre enfant la rejoue.'
            : aLui
              ? `À lui de rejouer : ${dire(suite)}${position > 0 ? ` — déjà ${position} sur ${suite.length}` : ''}.`
              : gagne
                ? 'Oui ! La suite arrive.'
                : `Écoutez : ${dire(suite)}.`}
        </p>
        <p className="discret">
          L'écran joue et allume une touche, puis deux, puis trois, jusqu'à quatre ; quand le doigt apparaît, c'est à lui. S'il se trompe, l'écran rejoue
          simplement la suite, puis une plus courte. Le bouton fait réécouter autant qu'il veut.
        </p>
      </section>
    </>
  )
}

export function Oreille({ jeu }: { jeu: 'voix' | 'echo' }) {
  return (
    <Page titre="Jeux d'oreille">
      <nav className="onglets" aria-label="Deux jeux">
        <a className="onglet" href={lien('oreille')} aria-current={jeu === 'voix' ? 'page' : undefined}>
          <span aria-hidden="true">🐻 🐦</span> L'ours et l'oiseau
        </a>
        <a className="onglet" href={lien('oreille/echo')} aria-current={jeu === 'echo' ? 'page' : undefined}>
          <span aria-hidden="true">👂 👇</span> L'écho
        </a>
      </nav>
      {jeu === 'voix' ? <GraveOuAigu /> : <Echo />}
    </Page>
  )
}
