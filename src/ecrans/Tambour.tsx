import { useRef, useState } from 'react'
import { couperLeSon, jouerTambour } from '../audio/synthe'
import { Annonce, useAnnonce } from '../composants/Annonce'
import { RienGarde } from '../composants/RienGarde'
import { apresReponse, DEBUT, NIVEAUX } from '../core/oreille'
import { FIN, memeRythme, plusSimple, REBOND, rythmeDuNiveau, TEMPS, type Rythme } from '../core/rythme'
import { AQuiLeTour, Etoiles, EtoilesPourLeParent, fanfare, Lecture, useEtoiles, useMinuteurs, useRappel } from './jeux'

/** Il s'est arrêté en route : on lui rejoue le rythme, sans compter d'erreur. */
const PATIENCE = 3000

/** Il tapait déjà pendant la démonstration : on attend que sa main se pose avant de compter. */
const MAIN_POSEE = 400

/** Ce qui vient de se passer, dit au parent avec le geste à faire. */
type Avis = 'rate' | 'arrete' | 'simple'
const AVIS: Record<Avis, string> = {
  rate: 'Pas tout à fait : écoutez encore ensemble, puis il retape.',
  arrete: 'Il s’est arrêté en route : on réécoute, puis il retape jusqu’au dernier rond.',
  simple: 'C’était difficile : en voici un plus simple. Tapez-le avec lui.',
}

/** Le même avis pour le lecteur d'écran, plus court : le tambour rejoue aussitôt (#157). */
const AVIS_DIT: Record<Avis, string> = {
  rate: 'Pas tout à fait : on réécoute.',
  arrete: 'Il s’est arrêté en route : on réécoute.',
  simple: 'En voici un plus simple.',
}

const MOT = (temps: number) => (temps >= 2 ? 'long' : temps < 1 ? 'court' : 'moyen')

/** Le rythme en mots, pour le parent : « pan… pan pan ». */
const enMots = (r: Rythme) => r.map((t) => (t >= 2 ? 'paaan' : t < 1 ? 'pa' : 'pan')).join(' ')

export function Tambour() {
  // Le rythme se lit dans « Pour le parent » ; ici, seulement à qui le tour, et le résultat (#157).
  const { message, dire } = useAnnonce()
  const [partie, setPartie] = useState(DEBUT)
  const { nombre: etoiles, gagner } = useEtoiles('tambour')
  const [rythme, setRythme] = useState<Rythme | null>(null)
  const [aLui, setALui] = useState(false)
  const { rappel, rappeler } = useRappel(aLui)
  const [gagne, setGagne] = useState(false)
  /** Le coup que l'écran est en train de jouer. */
  const [joue, setJoue] = useState<number | null>(null)
  const [frappes, setFrappes] = useState(0)
  const [avis, setAvis] = useState<Avis | null>(null)
  /** Entre deux rythmes : « Réécouter » annulerait celui qui arrive. */
  const [entreDeux, setEntreDeux] = useState(false)
  const dernierContact = useRef(-Infinity)
  const instants = useRef<number[]>([])
  const erreurs = useRef(0)
  const dernier = useRef<Rythme | undefined>(undefined)
  const { dans, vider } = useMinuteurs(() => {
    setJoue(null)
    // Au retour, l'écart contiendrait toute l'absence : ses coups d'avant ne comptent plus.
    instants.current = []
    setFrappes(0)
    if (aLui) return
    setRythme(null)
    setAvis(null)
    setEntreDeux(false)
    setGagne(false)
  })

  const montrer = (r: Rythme, apres = 200) => {
    vider()
    couperLeSon()
    instants.current = []
    setFrappes(0)
    setALui(false)
    setGagne(false)
    setEntreDeux(false)
    setJoue(null)
    let quand = apres
    r.forEach((temps, i) => {
      // Le son est posé sur l'horloge audio : c'est elle qui tient le rythme, pas les minuteurs.
      jouerTambour(quand / 1000)
      dans(quand, () => setJoue(i))
      dans(quand + 180, () => setJoue(null))
      quand += temps * TEMPS
    })
    dans(quand, () => {
      setALui(true)
      dire('À lui.')
    })
  }
  const lancer = (nouveau: Rythme) => {
    dernier.current = nouveau
    erreurs.current = 0
    setRythme(nouveau)
    montrer(nouveau)
  }
  const suivant = (niveau: number) => {
    setAvis(null)
    lancer(rythmeDuNiveau(niveau, Math.random, dernier.current))
  }

  const avertir = (a: Avis) => {
    setAvis(a)
    dire(AVIS_DIT[a])
  }

  /** Il a fini de taper : c'est le même rythme, ou non. */
  const juger = (r: Rythme) => {
    if (memeRythme(r, instants.current)) {
      const suite = apresReponse(partie, erreurs.current === 0)
      setPartie(suite)
      if (suite.etoiles > partie.etoiles) gagner()
      setALui(false)
      setGagne(true)
      dire('Oui ! Le suivant arrive.')
      setAvis(null)
      fanfare()
      dans(1500, () => suivant(suite.niveau))
      return
    }
    erreurs.current++
    if (erreurs.current < 2) {
      avertir('rate')
      return montrer(r, 700)
    }
    // Il cale : un rythme plus simple, pour finir sur une réussite.
    const autre = plusSimple(partie.niveau, r, Math.random)
    setPartie({ ...partie, niveau: autre.niveau, serie: 0 })
    setALui(false)
    setEntreDeux(true)
    avertir('simple')
    dans(700, () => lancer(autre.rythme))
  }

  const frapper = () => {
    const maintenant = performance.now()
    const depuis = maintenant - dernierContact.current
    dernierContact.current = maintenant
    if (depuis < REBOND) return
    if (rythme === null) return jouerTambour()
    // Pendant que l'écran joue, le tambour se tait : son coup se mélangerait au modèle.
    if (!aLui) {
      // Réussi, il n'y a rien à écouter : le suivant se prépare.
      if (!gagne) rappeler()
      return
    }
    if (instants.current.length === 0 && depuis < MAIN_POSEE) return
    jouerTambour()
    instants.current.push(maintenant)
    const n = instants.current.length
    setFrappes(n)
    vider()
    if (n >= rythme.length) return dans(FIN, () => juger(rythme))
    dans(PATIENCE, () => {
      avertir('arrete')
      montrer(rythme)
    })
  }

  return (
    <>
      <div className="jeu-oreille" data-testid="tambour">
        <div className="tour" data-tour={rythme === null ? 'avant' : aLui ? 'enfant' : 'ecran'}>
          <Lecture premier={rythme === null} oreille={aLui} inactif={gagne || entreDeux} onClick={() => (rythme === null ? suivant(partie.niveau) : montrer(rythme))} />
          <AQuiLeTour aLui={aLui} rappel={rappel} />
        </div>
        <div className="cote-tambour">
          <div className="coups" aria-hidden="true">
            {(rythme ?? []).map((temps, i) => (
              <span key={i} className={`coup ${MOT(temps)}${joue === i ? ' frappe' : ''}${gagne || i < frappes ? ' plein' : ''}`} />
            ))}
          </div>
          <button
            className={`tambour${joue !== null ? ' frappe' : ''}${rythme !== null && !aLui && !gagne ? ' ecoute' : ''}`}
            aria-label="Le tambour"
            onPointerDown={frapper}
            onClick={(e) => {
              if (e.detail === 0) frapper()
            }}
          >
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <path d="M12 44v38c0 14 22 24 48 24s48-10 48-24V44" fill="#c49a6c" stroke="#2b2140" strokeWidth="4" />
              <path d="M14 56l18 40M46 64L32 96M46 64l14 41M74 64l-14 41M74 64l14 32M106 56L88 96" fill="none" stroke="#fff3d6" strokeWidth="4" strokeLinecap="round" />
              <ellipse cx="60" cy="42" rx="48" ry="24" fill="#fff8e8" stroke="#2b2140" strokeWidth="4" />
            </svg>
          </button>
        </div>
        <Etoiles nombre={etoiles} />
      </div>
      <RienGarde courte />
      <section className="carte pour-le-parent">
        <h2>Pour le parent</h2>
        <p data-testid="reponse" className={gagne ? 'avis juste' : avis ? 'avis presque' : undefined}>
          {rythme === null
            ? 'Touchez le gros bouton : le tambour joue un rythme, votre enfant le retape.'
            : gagne
              ? 'Oui ! Le suivant arrive.'
              : `${avis ? `${AVIS[avis]} ` : ''}${aLui ? 'À lui' : 'Écoutez'} : ${rythme.length} coups, « ${enMots(rythme)} ».`}
        </p>
        <p className="discret">
          Un rond allongé est un coup suivi d'une longue attente ; deux petits ronds vont vite. Il peut taper plus lentement que l'écran : ce qui compte, c'est
          le nombre de coups, et d'attendre quand c'est long. Le tambour ne sonne pas pendant que l'écran joue : on écoute, puis on tape ; s'il tape trop tôt, une oreille le lui rappelle. Une erreur ne retire rien
          {partie.niveau > 0 ? ` (niveau ${partie.niveau + 1} sur ${NIVEAUX.length})` : ''}. Sans téléphone, le jeu marche aussi : tapez dans vos mains, votre enfant répond.
        </p>
        <EtoilesPourLeParent nombre={etoiles} />
      </section>
      <Annonce message={message} />
    </>
  )
}
