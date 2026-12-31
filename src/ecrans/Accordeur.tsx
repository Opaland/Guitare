import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useEcoute } from '../audio/micro'
import { useSilenceEnPartant } from '../audio/silence'
import { jouerNote } from '../audio/synthe'
import { DessinGuitare } from '../composants/DessinGuitare'
import { Micro, surAppareilApple } from '../composants/Micro'
import { montrerLeResultat } from '../composants/montrerLeResultat'
import { AIDE_ECOUTE } from '../core/aide'
import { Page, venuDUneSeance } from '../composants/Page'
import { Pastille } from '../composants/Pastille'
import { Repli } from '../composants/Repli'
import { insecable } from '../core/typographie'
import { VOLUME_AUDIBLE } from '../core/essai'
import { CORDES, CORDES_NEUVES, gesteAvecProgres, gesteDansLeDoute, jugerEcoute, parleDeLaCorde, positionAiguille, type Corde, type Verdict, PLAGE_GUITARE } from '../core/guitare'
import { Doutes, noterCorde, sembleUnJouet, type Loin } from '../core/jouet'
import { LA_REFERENCE, nom } from '../core/notes'
import { Extinction, malgreLExtinction, Pincements, SILENCE, type Tenu } from '../core/pincements'
import { ecrireGuitareJouet, ecrireLa, lireGuitareJouet, lireLa } from '../core/reglages'
import { allerA, useSuite } from '../focus'
import { lien, useIci } from '../route'

/** Temps pendant lequel un verdict doit tenir pour cocher ou décocher la corde. */
const TENUE = 600
/** Un son sans note pendant ce temps (ms) : ce n'est plus l'attaque d'une corde, c'est du bruit. */
const BRUIT = 500
/** Le temps d'écouter la note juste, micro sourd (ms). */
const SOURDINE = 2900
/** Temps sans danger (ms) avant qu'une nouvelle salve de vibrations ait un sens. */
const REPIT_VIBRATION = 3000

const ECOUTE = { ...PLAGE_GUITARE, melanges: true }

const CLASSE: Record<Verdict['etat'], string> = {
  juste: 'juste',
  'presque-grave': 'presque',
  'presque-aigu': 'presque',
  'trop-grave': 'loin',
  'trop-aigu': 'loin',
  danger: 'danger',
  'autre-corde': 'loin',
  melange: 'loin',
}

/** Les deux plus longs de ces mots : leur place est réservée, sinon la ligne passe à deux en gros texte et pousse la fin du geste sous l'écran (lot 52). */
const REPINCEZ = 'Dernière mesure : repincez'
const SANS_NOTE = 'Un son sans note : repincez'
/** Ce que le micro entend en ce moment : sans ce mot, un vieux « Tendez » passe pour une nouvelle mesure (#133). */
type Oreille = 'note' | 'bruit' | 'silence' | 'sourd'
function direOreille(oreille: Oreille, mesure: boolean): string {
  if (oreille === 'note') return 'J’entends une note'
  // L'application joue la note juste, micro sourd : ce n'est pas le moment de repincer.
  if (oreille === 'sourd') return 'Écoutez : le micro attend'
  if (oreille === 'bruit') return SANS_NOTE
  return mesure ? REPINCEZ : 'J’écoute'
}

/** Ce que prend un bouton au-dessus du geste, en lettres de ce geste. */
const LETTRES_DU_BOUTON = 90
/** En très gros texte, le geste grandit selon sa longueur : deux fois plus de lettres, deux fois plus de surface (styles.css, #173). */
const placeDuGeste = (geste: string, bouton: boolean) =>
  ({ '--geste': (1 / Math.sqrt(geste.length + (bouton ? LETTRES_DU_BOUTON : 0))).toFixed(4) }) as CSSProperties

/** Sur la guitare de la famille, les six cordes ont la même grosseur : c'est à cela qu'on reconnaît le jouet (#134). */
const SIX_PAREILLES = 'Si les six sont de la même grosseur, c’est un jouet : il ne s’accorde pas.'

function Cadran({ verdict, fige }: { verdict: Verdict | null; fige: boolean }) {
  const position = verdict ? positionAiguille(verdict.cents) : 0
  return (
    <div className={`cadran${fige ? ' fige' : ''}`} aria-hidden="true">
      <div className="cadran-piste">
        <span className="cadran-vert" />
        {verdict && <span className={`cadran-aiguille ${CLASSE[verdict.etat]}`} style={{ left: `${50 + position * 50}%` }} />}
      </div>
      <div className="cadran-legende">
        <span>trop grave</span>
        <span>juste</span>
        <span>trop aigu</span>
      </div>
    </div>
  )
}

function PasGarde() {
  return <p role="alert">Ce navigateur refuse de garder ce choix en mémoire (navigation privée ?) : il faudra le redire à la prochaine ouverture.</p>
}

export function Accordeur() {
  const ici = useIci()
  const suite = useSuite()
  const ecoute = useEcoute(ECOUTE)
  const [corde, setCorde] = useState<Corde>(CORDES[0]!)
  const [accordees, setAccordees] = useState<ReadonlySet<number>>(new Set())
  const [dernier, setDernier] = useState<Verdict | null>(null)
  const [jouet, setJouet] = useState(lireGuitareJouet)
  // Les cordes entendues très loin de leur note : à trois, c'est peut-être un jouet (revue de Tonton Marc).
  const [loin, setLoin] = useState<Loin>(new Map())
  // « Deux sons ? » à chaque pincement : la même question, sans attendre des notes que ce jouet ne donne pas (lot 52).
  const doutes = useRef(new Doutes())
  const [doutesRepetes, setDoutesRepetes] = useState(false)
  const [pasGarde, setPasGarde] = useState(false)
  const issue = useRef<HTMLElement>(null)
  const titreIssue = useRef<HTMLHeadingElement>(null)
  const loinDepuis = useRef<number | null>(null)
  const justeDepuis = useRef<number | null>(null)
  const fauxDepuis = useRef<number | null>(null)
  // Vibration : depuis quand l'écran n'entend plus de danger, et si la salve de cette corde est partie.
  const calmeDepuis = useRef<number | null>(null)
  const secoue = useRef(false)
  const [la, setLa] = useState(lireLa)
  // « C'est la corde N que je pince » : la corde d'avant reste à vérifier, et le son en cours ne valide rien (lot 19).
  const [doute, setDoute] = useState<Corde | null>(null)
  const [aRepincer, setARepincer] = useState(false)
  // Corde quittée → corde désignée par ce bouton : si la première sonne encore comme la seconde, celle-ci a été cochée à sa place.
  const [designees, setDesignees] = useState<ReadonlyMap<number, number>>(new Map())
  const silenceDepuis = useRef<number | null>(null)
  // Du pincement d'avant à celui-ci, la corde a-t-elle bougé ? (#132)
  const pincements = useRef(new Pincements())
  const [avant, setAvant] = useState<number | null>(null)
  const [avantDAvant, setAvantDAvant] = useState<number | null>(null)
  const [debut, setDebut] = useState<number | null>(null)
  const bruitDepuis = useRef<number | null>(null)
  const calmeDepuisLeBruit = useRef<number | null>(null)
  const [bruit, setBruit] = useState(false)
  useSilenceEnPartant()

  // Le verdict établi par ce pincement : un doute qui naît pendant que la corde s'éteint ne le remplace pas.
  const extinction = useRef(new Extinction())
  const [tenu, setTenu] = useState<Tenu | null>(null)

  const brut = useMemo(() => {
    if (ecoute.hz === null || aRepincer) return null
    const designee = designees.get(corde.numero)
    return jugerEcoute(ecoute.hz, ecoute.indices, corde, la, designee === undefined ? accordees : new Set([...accordees, designee]))
  }, [ecoute.hz, ecoute.indices, corde, la, accordees, designees, aRepincer])
  const verdict = malgreLExtinction(brut, tenu)

  useEffect(() => {
    if (ecoute.hz !== null) {
      silenceDepuis.current = null
      return
    }
    silenceDepuis.current ??= performance.now()
    if (performance.now() - silenceDepuis.current >= SILENCE) setARepincer(false)
  }, [ecoute.hz, ecoute.trame])

  // Avant de peindre : le geste et le progrès arrivent ensemble, le lecteur d'écran ne lit qu'une phrase.
  useLayoutEffect(() => {
    const maintenant = performance.now()
    extinction.current.entendre(brut, ecoute.niveau, maintenant)
    setTenu(extinction.current.tenu)
    // Le niveau, pas le volume de la note : lui tombe à zéro quand le détecteur hésite, et tout semblerait remonter.
    pincements.current.entendre(pincements.current.lire(brut), ecoute.niveau, maintenant)
    setAvant(pincements.current.avant)
    setAvantDAvant(pincements.current.avantDAvant)
    setDebut(pincements.current.actuel)
  }, [brut, ecoute.niveau, ecoute.trame])

  useEffect(() => {
    // Micro sourd, ou son qui traîne d'une corde à l'autre : ni un silence, ni un pincement de plus.
    if (ecoute.sourd || aRepincer) return
    doutes.current.entendre(verdict && (verdict.etat === 'melange' ? 'doute' : 'net'), performance.now())
    setDoutesRepetes(doutes.current.repetes)
  }, [verdict, ecoute.sourd, ecoute.trame, aRepincer])

  useEffect(() => {
    const maintenant = performance.now()
    if (ecoute.hz !== null || ecoute.etat !== 'ecoute') {
      bruitDepuis.current = null
      calmeDepuisLeBruit.current = null
      setBruit(false)
    } else if (ecoute.niveau > VOLUME_AUDIBLE) {
      calmeDepuisLeBruit.current = null
      bruitDepuis.current ??= maintenant
      if (maintenant - bruitDepuis.current >= BRUIT) setBruit(true)
    } else {
      calmeDepuisLeBruit.current ??= maintenant
      if (maintenant - calmeDepuisLeBruit.current < SILENCE) return
      bruitDepuis.current = null
      setBruit(false)
    }
  }, [ecoute.hz, ecoute.etat, ecoute.niveau, ecoute.trame])

  useEffect(() => {
    if (!verdict) {
      // Un silence remet les compteurs à zéro : la tenue doit être continue (revue du lot 2).
      justeDepuis.current = null
      fauxDepuis.current = null
      loinDepuis.current = null
      return
    }
    setDernier(verdict)
    if (brut?.etat === 'melange') {
      // Plusieurs cordes à la fois : on ne conclut rien, ni en bien ni en mal (#131).
      justeDepuis.current = null
      fauxDepuis.current = null
      loinDepuis.current = null
      return
    }
    const maintenant = performance.now()
    // Très loin de sa note (ou revenue tout près), et cela dure : un son qui traîne pendant qu'on
    // change de corde ne compte pas.
    const suiteLoin = noterCorde(loin, corde.numero, verdict)
    if (suiteLoin.get(corde.numero) !== loin.get(corde.numero)) {
      loinDepuis.current ??= maintenant
      if (maintenant - loinDepuis.current >= TENUE) setLoin(suiteLoin)
    } else loinDepuis.current = null
    if (verdict.etat === 'danger') {
      // Cochée à la place de celle-ci : elle est à revérifier (revue du lot 19, Gaspard).
      const { entendue } = verdict
      if (entendue && designees.get(corde.numero) === entendue.numero && accordees.has(entendue.numero)) {
        setAccordees(new Set([...accordees].filter((n) => n !== entendue.numero)))
      }
    }
    if (verdict.etat === 'juste') {
      fauxDepuis.current = null
      justeDepuis.current ??= maintenant
      if (maintenant - justeDepuis.current >= TENUE && !accordees.has(corde.numero)) {
        setAccordees(new Set([...accordees, corde.numero]))
        navigator.vibrate?.(80)
      }
      return
    }
    justeDepuis.current = null
    // Une corde cochée qui redevient fausse est décochée (revue du lot 1) ;
    // dès qu'on entend peut-être une autre corde, on ne conclut rien sur celle-ci.
    if (!parleDeLaCorde(verdict, corde, accordees)) {
      fauxDepuis.current = null
      return
    }
    fauxDepuis.current ??= maintenant
    if (maintenant - fauxDepuis.current >= TENUE && accordees.has(corde.numero)) {
      setAccordees(new Set([...accordees].filter((n) => n !== corde.numero)))
    }
  }, [verdict, brut, corde, accordees, loin, designees])

  // « Stop ! » se sent aussi : on regarde la mécanique en tournant, pas l'écran (revue globale, G1).
  // Une seule salve à l'entrée dans le danger : le micro qui hésite entre la note et son octave
  // ne la relance pas. L'iPhone ne vibre pas depuis le web. Le répit se compte sur du calme entendu,
  // pas sur le temps écoulé : un téléphone qui se fige sur la même note ne la relance pas (lot 32).
  useEffect(() => {
    const maintenant = performance.now()
    if (verdict?.etat !== 'danger') {
      calmeDepuis.current ??= maintenant
      return
    }
    const calme = calmeDepuis.current === null ? 0 : maintenant - calmeDepuis.current
    if (!secoue.current || calme > REPIT_VIBRATION) navigator.vibrate?.([200, 100, 200, 100, 200])
    secoue.current = true
    calmeDepuis.current = null
  }, [verdict, ecoute.trame])

  /** `depuis` : la corde qu'on avait choisie, quand le parent dit en pincer une autre. */
  const choisir = (c: Corde, depuis: Corde | null = null) => {
    setCorde(c)
    // Seule une corde plus grave a pu monter jusqu'à celle-ci. Un doute déjà ouvert le reste.
    const aVerifier = depuis === null ? null : doute && doute.numero !== c.numero ? doute : depuis.midi < c.midi ? depuis : null
    setDoute(aVerifier)
    if (aVerifier) {
      setDesignees(new Map([...designees, [aVerifier.numero, c.numero]]))
      setAccordees(new Set([...accordees].filter((n) => n !== aVerifier.numero)))
    }
    // Vers la corde désignée comme au retour, le son qui traîne ne dit rien de la nouvelle.
    const muet = silenceDepuis.current !== null && performance.now() - silenceDepuis.current >= SILENCE
    setARepincer((depuis !== null || c === doute) && !muet)
    setDernier(null)
    // On change de corde : rien à comparer, rien d'établi.
    pincements.current = new Pincements()
    extinction.current = new Extinction()
    setTenu(null)
    justeDepuis.current = null
    fauxDepuis.current = null
    loinDepuis.current = null
    secoue.current = false
  }
  const suivante = doute ?? CORDES.find((c) => !accordees.has(c.numero) && c.numero !== corde.numero)
  const trois = sembleUnJouet(loin) && accordees.size === 0
  // Trois « Deux sons ? » de suite : on pose la question, on ne décide rien (lot 52).
  const sansNoteNette = !trois && doutesRepetes && accordees.size === 0
  const sansIssue = trois || sansNoteNette
  const toutEstJuste = accordees.size === CORDES.length
  const affiche = verdict ?? dernier
  const question = trois || (sansNoteNette && affiche?.etat === 'melange')
  const geste = affiche ? (doute ? gesteDansLeDoute(affiche, corde, doute) : gesteAvecProgres(affiche, corde, avant, debut ?? undefined, avantDAvant)) : ''
  /** Celle que le parent peut dire qu'il pince. */
  const designable = affiche?.entendue && !accordees.has(affiche.entendue.numero) && designees.get(corde.numero) !== affiche.entendue.numero ? affiche.entendue : undefined
  const oreille: Oreille = ecoute.sourd ? 'sourd' : verdict ? 'note' : bruit ? 'bruit' : 'silence'

  // Le premier verdict, puis « Juste ! » et « Stop ! », viennent à l'écran (#104). Un nouveau pincement aussi : la phrase
  // du progrès est plus longue, et c'est sa fin qui dit d'arrêter. Entre « grave » et « aigu » d'un même son, rien ne bouge.
  const carteVerdict = useRef<HTMLElement>(null)
  const montrerLeVerdict = () => {
    // Le geste, puis le titre : s'ils ne tiennent pas ensemble, c'est le titre qui reste. Déjà à l'écran, rien ne bouge.
    const geste = carteVerdict.current?.querySelector<HTMLElement>('.verdict-geste') ?? null
    montrerLeResultat(geste)
    montrerLeResultat(carteVerdict.current?.querySelector<HTMLElement>('.verdict-titre') ?? null)
    // Et ce que le micro entend, juste au-dessus (lot 52, Mamie Odile), mais seulement si la ligne, le titre et tout le geste
    // tiennent ensemble. Sinon le geste prime, même s'il dépasse déjà : c'est sa fin qui dit d'arrêter (règle 4, Gaspard).
    const mot = carteVerdict.current?.querySelector<HTMLElement>('.verdict-oreille') ?? null
    if (geste && mot && geste.getBoundingClientRect().bottom - mot.getBoundingClientRect().top + 6 <= window.innerHeight) montrerLeResultat(mot)
  }
  const etatAffiche = affiche?.etat
  const etatDAvant = useRef(etatAffiche)
  const debutDAvant = useRef(debut)
  /** La question, ou « C'est la corde N que je pince ». */
  const sousUnBouton = question || designable !== undefined
  const boutonDAvant = useRef(sousUnBouton)
  useEffect(() => {
    const repince = debut !== debutDAvant.current
    debutDAvant.current = debut
    // Le bouton se glisse au-dessus du geste, et le pousse.
    const posee = sousUnBouton && !boutonDAvant.current
    boutonDAvant.current = sousUnBouton
    if (etatAffiche && (repince || posee || etatDAvant.current === undefined || etatAffiche === 'juste' || etatAffiche === 'danger')) montrerLeVerdict()
    etatDAvant.current = etatAffiche
  }, [etatAffiche, debut, sousUnBouton])

  // Couché ou en gros texte, « Pincez la corde 6 » naissait sous l'écran : la page l'amène dès que le micro écoute (lot 55).
  const enEcoute = ecoute.etat === 'ecoute'
  useEffect(() => {
    if (enEcoute) montrerLeVerdict()
  }, [enEcoute])

  const direJouet = (oui: boolean) => {
    setPasGarde(!ecrireGuitareJouet(oui))
    if (oui) ecoute.arreter()
    setJouet(oui)
    setLoin(new Map())
    doutes.current = new Doutes()
    setDoutesRepetes(false)
  }
  if (jouet) {
    return (
      <Page titre="La guitare-jouet" retour={venuDUneSeance() ? 'parents' : 'instruments'}>
        <section className="carte" data-testid="guitare-jouet">
          <div className="tete-jouet">
            <DessinGuitare taille={96} />
            <div>
              <h2 ref={suite}>Elle reste telle quelle</h2>
              <p>Rien à tourner, rien à tendre.</p>
            </div>
          </div>
          {pasGarde && <PasGarde />}
          <h3>Avec votre enfant</h3>
          <ol>
            <li>Guitare à plat sur ses genoux, il gratte les cordes du pouce, doucement puis fort.</li>
            <li>{insecable('Il pince une corde, puis une autre : entend-il une différence ?')}</li>
            <li>Pour les vraies notes, il joue sur les cordes de l’écran.</li>
          </ol>
          <div className="boutons">
            <a className="bouton" href={lien('morceaux', ici)}>
              Les morceaux
            </a>
            <a className="bouton secondaire" href={lien('oreille', ici)}>
              Les jeux d’oreille
            </a>
          </div>
        </section>
        {/* Un « Stop ! » pouvait être affiché juste avant d'arriver ici : il ne doit pas se perdre, ni se replier (règle 4). */}
        <section className="carte alerte" data-testid="corde-dure">
          <p>
            <strong>{insecable('Une corde très dure, ou l’écran vient de dire « Stop ! » ?')}</strong> Détendez-la d’abord, doucement, avant de laisser votre enfant y toucher.
          </p>
        </section>
        <Repli id="doute" titre="Un doute&nbsp;?" resume="C’est peut-être une vraie guitare.">
          <p>{insecable('Comparez la grosseur des six cordes. Toutes pareilles : c’est un jouet, il ne s’accorde pas. De la plus grosse à la plus fine : c’est une vraie guitare.')}</p>
          <div className="boutons">
            <button className="bouton secondaire" onClick={() => direJouet(false)}>
              C'est une vraie guitare : je veux l'accorder
            </button>
          </div>
        </Repli>
      </Page>
    )
  }

  return (
    <Page titre="Accorder la guitare" retour={venuDUneSeance() ? 'parents' : 'instruments'}>
      {pasGarde && (
        <section className="carte alerte">
          <PasGarde />
        </section>
      )}
      {la !== LA_REFERENCE && (
        <section className="carte alerte">
          <p>
            <strong>Guitare accordée sur votre clavier</strong>, qui sonne un peu plus {la > LA_REFERENCE ? 'haut' : 'bas'} que la normale.
          </p>
          <div className="boutons">
            <button
              className="bouton secondaire"
              onClick={() => {
                ecrireLa(LA_REFERENCE)
                setLa(LA_REFERENCE)
                setAccordees(new Set())
                setDesignees(new Map())
                choisir(corde)
              }}
            >
              Revenir à l'accord normal
            </button>
          </div>
        </section>
      )}
      <Micro
        ecoute={ecoute}
        inviter="Écouter la guitare"
        avant={
          <section className="carte">
            <h2 ref={suite}>Pas besoin d'avoir l'oreille</h2>
            <p>
              <strong>Comparez d'abord les six cordes.</strong> Toutes de la même grosseur ? C'est un jouet : il ne s'accorde pas.
            </p>
            <div className="boutons">
              <button className="bouton secondaire" onClick={() => direJouet(true)}>
                Oui, toutes pareilles
              </button>
            </div>
            <ol>
              <li>Posez le téléphone tout près de la guitare, au calme.</li>
              <li>Touchez à l'écran la corde que vous allez pincer, puis pincez-la, seule. La plus grosse d'abord.</li>
              <li>L'écran dit si elle est juste, et quel geste faire.</li>
            </ol>
          </section>
        }
      >
        <section className="carte carte-cordes" aria-label="Choisir la corde">
          <div className="cordes" role="group" aria-label="Les six cordes, de la plus grosse à la plus fine">
            {CORDES.map((c) => (
              <button
                key={c.numero}
                className={`corde${c.numero === corde.numero ? ' choisie' : ''}`}
                aria-pressed={c.numero === corde.numero}
                aria-label={`Corde ${c.numero}, ${nom(c.midi)}, ${c.repere}${accordees.has(c.numero) ? ', accordée' : ''}`}
                onClick={() => choisir(c)}
              >
                <Pastille midi={c.midi} taille={40} />
                <span className="corde-fil" style={{ width: 2 + c.numero * 1.4 }} />
                <span className="corde-etat">{accordees.has(c.numero) ? '✓' : c.numero}</span>
              </button>
            ))}
          </div>
          <p className="corde-courante">
            <strong>
              Corde {corde.numero} — {nom(corde.midi)}
            </strong>{' '}
            : {corde.repere}.
          </p>
        </section>

        {/* `data-voix` : ce que focus.ts doit redire si le focus arrive ici ; « Stop ! » sans attendre (règle 4). */}
        <section className={`carte verdict ${affiche ? CLASSE[affiche.etat] : ''}`} data-voix={affiche ? (affiche.etat === 'danger' ? 'vite' : 'tout') : undefined} aria-live="polite" data-testid="verdict" ref={carteVerdict}>
          {/* Dans le doute, pas d'aiguille : elle montrerait une note que personne n'a jouée. */}
          <Cadran verdict={affiche?.etat === 'melange' ? null : affiche} fige={!verdict} />
          {/* Muet pour le lecteur d'écran : il change à chaque pincement, le verdict suffit. */}
          <p className={`verdict-oreille ${oreille}`} aria-live="off" data-testid="oreille" data-place={affiche ? REPINCEZ : ''} data-autre={affiche ? SANS_NOTE : ''}>
            <span>{direOreille(oreille, affiche !== null)}</span>
          </p>
          {affiche ? (
            <>
              <p className="verdict-titre" ref={suite}>{affiche.titre}</p>
              {/* Avant le geste : sur un petit téléphone, le texte le poussait sous l'écran (revue du lot 7, C1). */}
              {question ? (
                // À la même place : la proposition se voit sans faire défiler, et le geste reste dessous (revue du lot 11 bis).
                <div key="jouet" className="boutons centre">
                  <button className="bouton secondaire" onClick={() => {
                    issue.current?.scrollIntoView({ block: 'center' })
                    // Carte plus haute que l'écran : ses deux boutons d'abord.
                    issue.current?.querySelector('.boutons')?.scrollIntoView({ block: 'nearest' })
                    if (titreIssue.current) allerA(titreIssue.current)
                  }}>
                    Est-ce une guitare-jouet ?
                  </button>
                </div>
              ) : designable && (
                <div key="designee" className="boutons centre">
                  <button className="bouton secondaire" onClick={() => choisir(designable, corde)}>
                    C'est la corde {designable.numero} que je pince
                  </button>
                </div>
              )}
              <p className="verdict-geste" style={placeDuGeste(geste, sousUnBouton)}>{geste}</p>
            </>
          ) : (
            <>
              <p className="verdict-titre attente" ref={suite}>Pincez la corde {corde.numero}</p>
              <p className="verdict-geste">{aRepincer ? "Attendez que le son s'arrête, puis pincez " : doute ? 'Pincez ' : null}{(aRepincer || doute) && `${corde.repere}. `}Une seule corde, et laissez-la sonner. Pour une autre corde, touchez-la d'abord ci-dessus.</p>
            </>
          )}
        </section>

        {toutEstJuste ? (
          <section className="carte reussite" role="status">
            <h2>La guitare est accordée</h2>
            <p>Les six cordes sont justes. {CORDES_NEUVES}</p>
          </section>
        ) : (
          <div className="boutons">
            {(doute || accordees.has(corde.numero)) && suivante && (
              <button className="bouton" onClick={() => choisir(suivante)}>
                {accordees.has(corde.numero) ? `Corde suivante : ${suivante.numero} (${nom(suivante.midi)})` : `Vérifier la corde ${suivante.numero}`}
              </button>
            )}
            <button
              className="bouton secondaire"
              onClick={() => {
                ecoute.sourdine(SOURDINE)
                // Le micro se tait, pas la corde : ce silence-là ne compte pas (relecture du lot 19).
                silenceDepuis.current = performance.now() + SOURDINE
                jouerNote(corde.midi, 2, 'corde', 0, la)
              }}
            >
              Écouter la note juste
            </button>
          </div>
        )}

        {/* Ce qui protège la corde ne se replie pas (règle 4). */}
        <section className="carte" data-testid="sans-casser">
          <h2>Pour ne pas casser de corde</h2>
          <ul>
            <li>
              <strong>« Stop ! »</strong> veut dire que la corde est trop tendue et peut casser : détendez-la avant tout.
            </li>
            <li>
              <strong>Rien ne bouge ?</strong> D'un pincement à l'autre, l'écran dit si ça monte ou si ça descend. S'il ne dit rien après un
              quart de tour, arrêtez : vous tournez la mécanique d'une autre corde.
            </li>
            <li>Tournez toujours doucement, et jamais sans regarder l'écran.</li>
          </ul>
        </section>

        <Repli id="perdu" titre="Si vous êtes perdu" resume="Quelle mécanique tourner, dans quel sens, et si l'écran n'entend rien.">
          <ul>
            <li>
              <strong>Quelle mécanique tourner ?</strong> Suivez la corde avec le doigt jusqu'à la tête de la guitare : elle s'enroule sur une
              seule mécanique.
            </li>
            <li>
              <strong>Dans quel sens ?</strong> Tournez un quart de tour et pincez. Si l'aiguille s'éloigne du vert, ou si l'écran dit que
              vous vous éloignez de la note, tournez dans l'autre sens.
            </li>
            <li>{AIDE_ECOUTE.coque}</li>
            {surAppareilApple() && <li>{AIDE_ECOUTE.silence}</li>}
          </ul>
        </Repli>
      </Micro>

      {/* Hors du micro : on peut le dire sans écouter, ou si le micro est refusé (revue du lot 11 bis). */}
      <section className={`carte issue-jouet${sansIssue ? ' alerte' : ''}`} ref={issue} data-testid="issue-jouet">
        {/* Pas une zone annoncée : le verdict pose déjà la question, et deux voix parleraient ensemble. */}
        <h2 ref={titreIssue}>{sansIssue ? 'Est-ce une guitare-jouet ?' : 'Une guitare-jouet ?'}</h2>
        <p>
          {sansNoteNette
            ? 'Trois fois de suite, l’écran a cru entendre deux sons. Sur une vraie guitare, une autre corde qui résonne ou du bruit suffit : posez la main sur les autres cordes et repincez. '
            : trois
            ? 'Trois cordes au moins sonnent très loin de leur note. Si la guitare est neuve, ou si ses cordes viennent d’être changées, c’est normal : continuez corde par corde. '
            : ''}
          Une petite guitare en plastique, ou vendue comme jouet, ne s'accorde pas : ses mécaniques ne tiennent pas et ses cordes ne
          montent pas jusqu'à leur note. {SIX_PAREILLES} Ne forcez pas, une corde peut casser. Ce n'est pas grave pour commencer : votre enfant joue sur
          l'écran, et la guitare sert à apprendre le geste.
        </p>
        <div className="boutons">
          <button className="bouton secondaire" onClick={() => direJouet(true)}>
            C'est une guitare-jouet : ne plus l'accorder
          </button>
          {/* Micro coupé, il n'y a plus de verdict où revenir. Rien n'est décidé : une note nette retirera la question. */}
          {sansIssue && ecoute.etat === 'ecoute' && (
            <button className="bouton secondaire" onClick={() => {
              montrerLeVerdict()
              const titre = carteVerdict.current?.querySelector<HTMLElement>('.verdict-titre')
              if (titre) allerA(titre)
            }}>
              Non, continuer
            </button>
          )}
        </div>
      </section>
    </Page>
  )
}
