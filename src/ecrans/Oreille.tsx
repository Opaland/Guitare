import { useRef, useState } from 'react'
import { couperLeSon, jouerNote } from '../audio/synthe'
import { Annonce, useAnnonce } from '../composants/Annonce'
import { Clavier } from '../composants/Clavier'
import { Page } from '../composants/Page'
import { RienGarde } from '../composants/RienGarde'
import { direCouleur, nom } from '../core/notes'
import { apresEcho, apresErreur, apresReponse, DEBUT, DEBUT_ECHO, ERREURS_POUR_RACCOURCIR, NIVEAUX, question, raccourcir, suiteEcho, toucherEcho, type Question, type Voix } from '../core/oreille'
import type { JeuDOreille } from '../core/progres'
import { lireLa } from '../core/reglages'
import { lien, useOrigine } from '../route'
import { AQuiLeTour, Etoiles, EtoilesPourLeParent, fanfare, Lecture, useEtoiles, useMinuteurs, useRappel } from './jeux'
import { Tambour } from './Tambour'

const ANIMAL: Record<Voix, { dessin: string; nom: string; voix: string }> = {
  grave: { dessin: '🐻', nom: 'l’ours', voix: 'grosse voix, grave' },
  aigu: { dessin: '🐦', nom: 'l’oiseau', voix: 'petite voix, aiguë' },
}

function GraveOuAigu() {
  // « La bonne réponse » se lit dans « Pour le parent », mais ne s'annonce jamais avant le toucher de l'enfant (#157).
  const { message, dire } = useAnnonce()
  const [partie, setPartie] = useState(DEBUT)
  const { nombre: etoiles, gagner } = useEtoiles('voix')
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
    jouerNote(midi, 1.3, 'corde', 0, lireLa())
  }
  const poser = (niveau: number) => {
    const nouvelle = question(niveau, Math.random, passees.current)
    passees.current.push(nouvelle.reponse)
    setQ(nouvelle)
    setMontre(false)
    setBravo(null)
    dire('')
    chanter(nouvelle.midi)
  }

  const repondre = (voix: Voix) => {
    // Avant de commencer, toucher un animal fait entendre sa voix.
    if (q === null) return void chanter(voix === 'grave' ? NIVEAUX[0]!.graves[0]! : NIVEAUX[0]!.aigus[0]!)
    if (bravo !== null) return
    vider()
    if (voix !== q.reponse) {
      setMontre(true)
      // Une fois par question : retoucher le même animal fait seulement réentendre la note.
      if (!montre) dire(`C’était ${ANIMAL[q.reponse].nom} : votre enfant le touche et on continue.`)
      setPartie((p) => apresReponse(p, false))
      dans(350, () => chanter(q.midi))
      return
    }
    const suite = montre ? partie : apresReponse(partie, true)
    setPartie(suite)
    if (suite.etoiles > partie.etoiles) gagner()
    setBravo(voix)
    dire(`Oui : c’était ${ANIMAL[voix].nom}.`)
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
        <Etoiles nombre={etoiles} />
      </div>
      {/* Sous le jeu : le refus se dit au parent sans rien déplacer sous le doigt de l'enfant (#178). */}
      <RienGarde courte />
      <section className="carte pour-le-parent">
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
        <EtoilesPourLeParent nombre={etoiles} />
      </section>
      <Annonce message={message} />
    </>
  )
}

function Echo() {
  // La suite à rejouer se lit dans « Pour le parent » ; ici, seulement à qui le tour, et le résultat (#157).
  const { message, dire } = useAnnonce()
  const [partie, setPartie] = useState(DEBUT_ECHO)
  const [suite, setSuite] = useState<number[] | null>(null)
  const [position, setPosition] = useState(0)
  /** La touche que l'écran est en train de montrer ; null quand c'est à l'enfant. */
  const [montree, setMontree] = useState<number | null>(null)
  const [aLui, setALui] = useState(false)
  const { nombre: etoiles, gagner } = useEtoiles('echo')
  const { rappel, rappeler } = useRappel(aLui)
  /** Les erreurs depuis que cette suite a été tirée, raccourcie ou non. */
  const erreurs = useRef(0)
  /** La suite est réussie : l'écran prépare la manche suivante, réécouter l'annulerait. */
  const [gagne, setGagne] = useState(false)
  const { dans, vider } = useMinuteurs(() => {
    if (aLui) return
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
        jouerNote(midi, 0.7, 'clavier', 0, lireLa())
      })
      dans(apres + i * 800 + 600, () => setMontree(null))
    })
    dans(apres + notes.length * 800, () => {
      setALui(true)
      dire('À lui.')
    })
  }
  const lancer = (longueur: number) => {
    const nouvelle = suiteEcho(longueur, Math.random)
    erreurs.current = 0
    setSuite(nouvelle)
    montrer(nouvelle, 300)
  }

  /** L'écran joue, ou prépare la suite : les touches se taisent, une note de plus brouillerait le modèle (#142). */
  const enAttente = suite !== null && !aLui
  const toucher = (midi: number) => {
    if (enAttente) {
      // Réussie, il n'y a rien à écouter : la suite se prépare.
      if (!gagne) rappeler()
      return
    }
    jouerNote(midi, 0.7, 'clavier', 0, lireLa())
    if (suite === null) return
    const resultat = toucherEcho(suite, position, midi)
    if (resultat === 'bonne') return setPosition((p) => p + 1)
    if (resultat === 'fausse') {
      erreurs.current++
      // Il cale : une suite plus courte, pour finir sur une réussite (revue du lot 12, Claire).
      const aRejouer = erreurs.current % ERREURS_POUR_RACCOURCIR === 0 ? raccourcir(suite) : suite
      setPartie(apresErreur(partie, aRejouer.length, erreurs.current))
      setSuite(aRejouer)
      dire(`Pas tout à fait : on réécoute${aRejouer.length < suite.length ? ', en plus court' : ''}.`)
      return montrer(aRejouer, 900)
    }
    const suivante = apresEcho(partie, suite.length, erreurs.current)
    setPartie(suivante)
    gagner()
    setALui(false)
    setGagne(true)
    dire('Oui ! La suite arrive.')
    dans(500, fanfare)
    dans(1600, () => lancer(suivante.longueur))
  }

  const enClair = (notes: number[]) => notes.map((m) => `${nom(m)} (${direCouleur(m)})`).join(', ')
  return (
    <>
      <div className="jeu-oreille" data-testid="echo">
        <div className="tour" data-tour={suite === null ? 'avant' : aLui ? 'enfant' : 'ecran'}>
          <Lecture premier={suite === null} oreille={aLui} inactif={gagne} onClick={() => (suite === null ? lancer(partie.longueur) : montrer(suite))} />
          <AQuiLeTour aLui={aLui} rappel={rappel} />
        </div>
        <div className="clavier-large">
          <Clavier blanches={5} enAttente={enAttente} etiquette="Le clavier à l'écran" enAvant={montree === null ? undefined : new Set([montree])} onJouer={toucher} />
        </div>
        <Etoiles nombre={etoiles} />
      </div>
      <RienGarde courte />
      <section className="carte pour-le-parent">
        <h2>Pour le parent</h2>
        <p data-testid="reponse">
          {suite === null
            ? 'Touchez le gros bouton : l’écran joue une note, votre enfant la rejoue.'
            : aLui
              ? `À lui de rejouer : ${enClair(suite)}${position > 0 ? ` — déjà ${position} sur ${suite.length}` : ''}.`
              : gagne
                ? 'Oui ! La suite arrive.'
                : `Écoutez : ${enClair(suite)}.`}
        </p>
        <p className="discret">
          L'écran joue et allume une touche, puis deux, puis trois, jusqu'à quatre ; quand le doigt apparaît, c'est à lui. Tant que
          l'écran joue, les touches sont pâles et muettes : on écoute, et s'il touche quand même, une oreille le lui rappelle. S'il se trompe, l'écran rejoue simplement la suite, puis une plus courte, qui ne rallonge qu'après trois
          réussites du premier coup. Le bouton fait réécouter autant qu'il veut.
        </p>
        <EtoilesPourLeParent nombre={etoiles} />
      </section>
      <Annonce message={message} />
    </>
  )
}

export function Oreille({ jeu }: { jeu: JeuDOreille }) {
  const origine = useOrigine()
  return (
    <Page titre="Jeux d'oreille" precision={jeu === 'voix' ? "L'ours et l'oiseau" : jeu === 'echo' ? "L'écho" : 'Le tambour'}>
      <nav className="onglets trois" aria-label="Trois jeux">
        <a className="onglet" href={lien('oreille', origine)} aria-current={jeu === 'voix' ? 'page' : undefined}>
          <span aria-hidden="true">🐻 🐦</span> L'ours et l'oiseau
        </a>
        <a className="onglet" href={lien('oreille/echo', origine)} aria-current={jeu === 'echo' ? 'page' : undefined}>
          <span aria-hidden="true">👂 👇</span> L'écho
        </a>
        <a className="onglet" href={lien('oreille/tambour', origine)} aria-current={jeu === 'tambour' ? 'page' : undefined}>
          <span aria-hidden="true">🥁</span> Le tambour
        </a>
      </nav>
      {jeu === 'voix' ? <GraveOuAigu /> : jeu === 'echo' ? <Echo /> : <Tambour />}
    </Page>
  )
}
