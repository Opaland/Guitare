import { type CSSProperties, type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { estPanne, useEcoute } from '../audio/micro'
import { useSilenceEnPartant } from '../audio/silence'
import { couperLeSon, jouerNote } from '../audio/synthe'
import { Annonce, useAnnonce } from '../composants/Annonce'
import { avalerLeClicDeCeToucher } from '../composants/avalerLeClic'
import { Clavier } from '../composants/Clavier'
import { Cordes } from '../composants/Cordes'
import { LignesDePortee } from '../composants/Portee'
import { Ronde } from '../composants/Ronde'
import { DessinMicro, PanneDuMicro, surAppareilApple } from '../composants/Micro'
import { RienGarde } from '../composants/RienGarde'
import { montrerLeResultat, montrerSansDeranger } from '../composants/montrerLeResultat'
import { AIDE_ECOUTE } from '../core/aide'
import { direAJouer, direFausse, Rafale } from '../core/annonces'
import { Page, venuDuConcert, venuDUneSeance } from '../composants/Page'
import { direParoles, motsDeLaLigne, notesDe, rangBlanche, suivant, syllabes, type Morceau as TypeMorceau } from '../core/morceaux'
import { couleur, direCouleur, direCouleurs, LA_REFERENCE, nom, noteLaPlusProche, rang, reperesCourants } from '../core/notes'
import { ajouterEtoile, retenirLigne } from '../core/progres'
import { PLAGE_CLAVIER, reconnaitreTouche } from '../core/instruments'
import { CLE, debordDesPetitesLignes, PLACE_DES_MOTS, placePourLesPortees, placerSurPortee } from '../core/portee'
import { ecrirePortee, lireClavier, lireLa, lireGuitareJouet, lirePortee } from '../core/reglages'
import { Suivi } from '../core/suivi'
import { useEcranAllume } from '../ecranAllume'
import { useFenetre } from '../fenetre'
import { centresDesNotes, estCouche, grossissement, lignesVisibles, placePourUneLigne, placePourUneRangee, placerLeMorceau, tailleDesMots } from '../core/partition'
import { ecritureRefusee } from '../core/stockage'
import { insecable } from '../core/typographie'
import { useSuite } from '../focus'
import { lien, useIci } from '../route'
import { Etoile } from './Morceaux'

/** Largeur de chaque mot à 14 px, dans la police de ce téléphone. */
function mesurerLesMots(mots: readonly string[]): number[] {
  const toile = document.createElement('canvas').getContext('2d')
  if (!toile) return mots.map(() => 0)
  toile.font = `600 14px ${getComputedStyle(document.body).fontFamily}`
  return mots.map((m) => toile.measureText(m).width)
}

const direEtoiles = (etoiles: number | null) => `${etoiles ?? 1} étoile${(etoiles ?? 1) > 1 ? 's' : ''} pour ce morceau`

/** Avec `ligne` (à partir de 1), l'écran ne joue, n'écoute et ne fête que cette ligne : le « peu de neuf » de la séance du jour. */
export function Morceau({ morceau: entier, ligne }: { morceau: TypeMorceau; ligne?: number }) {
  const ici = useIci()
  const suite = useSuite()
  const morceau = useMemo(() => (ligne ? { ...entier, lignes: [entier.lignes[ligne - 1]!], paroles: entier.paroles && [entier.paroles[ligne - 1]!] } : entier), [entier, ligne])
  const notes = useMemo(() => notesDe(morceau), [morceau])
  const la = useMemo(lireLa, [])
  // Un clavier appris tel qu'il est : on reconnaît ses touches, pas les notes justes.
  const guitareJouet = useMemo(() => morceau.instrument === 'guitare' && lireGuitareJouet(), [morceau.instrument])
  const clavierAppris = useMemo(() => (morceau.instrument === 'guitare' ? null : lireClavier()), [morceau.instrument])
  const suivi = useRef(
    new Suivi(notes.map((n) => n.midi), la, morceau.instrument === 'guitare', clavierAppris ? (hz) => reconnaitreTouche(clavierAppris, hz) : undefined),
  )
  const [position, setPosition] = useState(0)
  const [lecture, setLecture] = useState<number | null>(null)
  const [etoiles, setEtoiles] = useState<number | null>(null)
  const minuteurs = useRef<number[]>([])
  const ecoute = useEcoute(morceau.instrument === 'clavier' ? PLAGE_CLAVIER : { hzMin: 60, hzMax: 1400 })
  const { sourdine } = ecoute
  // Six touches suffisent, sauf au morceau qui monte plus haut que le La, ou qui a un Si : une seconde rangée, au moins Si et Do. Jugé sur le morceau
  // entier, pour que le clavier ne change pas d'une ligne à l'autre.
  const enPlus = useMemo(() => {
    const midis = entier.instrument === 'clavier' ? notesDe(entier).map((n) => n.midi) : []
    const hautes = Math.max(0, rangBlanche(Math.max(...midis, 60)) - rangBlanche(69))
    return hautes > 0 || midis.some((m) => rang(m) === 11) ? Math.max(2, hautes) : 0
  }, [entier])
  const aigues = [...new Set(notes.map((n) => n.midi))].filter((m) => m > 69).sort((a, b) => a - b)
  const timbre = morceau.instrument === 'guitare' ? 'corde' : 'clavier'
  const fini = position >= notes.length
  /** Au micro, la même note attendue depuis huit secondes : le parent a besoin d'une issue (#89). */
  const [bloque, setBloque] = useState(false)
  const [gestesOuverts, setGestesOuverts] = useState(false)
  const auMicro = ecoute.etat === 'ecoute'
  const { message, dire } = useAnnonce()
  // La vraie portée est en clé de sol : au piano seulement.
  const [porteeVoulue, setPorteeVoulue] = useState(lirePortee)
  const [porteeNonGardee, setPorteeNonGardee] = useState(false)
  /** Les fausses notes à annoncer, comptées : une rafale n'en fait qu'une. */
  const [fautes, setFautes] = useState(0)
  const rafale = useRef(new Rafale())
  const signalerUneFausse = useCallback(() => {
    if (rafale.current.nouvelle(performance.now())) setFautes((n) => n + 1)
  }, [])

  const arreterLecture = useCallback(() => {
    minuteurs.current.forEach((m) => window.clearTimeout(m))
    minuteurs.current = []
    // « Stop » coupe vraiment le son, et le micro réentend tout de suite (revue du lot 3).
    couperLeSon()
    sourdine(0)
    setLecture(null)
  }, [sourdine])
  useEffect(() => arreterLecture, [arreterLecture])
  // Cachée, l'application se tait : « Écouter » a programmé tout le morceau d'avance.
  useSilenceEnPartant(arreterLecture)
  // On écoute sans toucher l'écran (#149).
  useEcranAllume(lecture !== null)

  const avancer = useCallback(() => {
    rafale.current.oublier()
    const p = suivi.current.position
    setPosition(p)
    if (p >= notes.length) {
      // Une ligne n'est pas le morceau : on retient où il en est, l'étoile attend le morceau entier.
      if (ligne) retenirLigne(entier, ligne)
      else setEtoiles(ajouterEtoile(entier.id))
      sourdine(1600)
      ;[0, 4, 7, 12].forEach((intervalle, i) => jouerNote(72 + intervalle, 0.5, 'clavier', 0.25 + i * 0.12, la))
    }
  }, [notes.length, entier, ligne, sourdine, la])

  // Le vrai instrument : chaque trame du micro fait peut-être avancer.
  useEffect(() => {
    // Oreilles bouchées par la fête : ce n'est pas un silence, la dernière note sonne peut-être encore.
    if (!auMicro || lecture !== null || ecoute.sourd) return
    if (suivi.current.entendre(ecoute.hz, ecoute.volume)) avancer()
    else if (suivi.current.fausse) signalerUneFausse()
  }, [ecoute.trame, ecoute.hz, ecoute.volume, ecoute.sourd, auMicro, lecture, avancer, signalerUneFausse])

  // Une fois le morceau commencé, « Jouer sur le vrai instrument » est en bas, chez le parent : dès que le
  // micro écoute, on remonte pour que l'enfant voie la note à jouer (revue globale, P2).
  useEffect(() => {
    if (!auMicro) return
    window.scrollTo({ top: 0 })
    // « À l'écran, puis sur le vrai instrument » : un morceau fini repart quand l'écoute COMMENCE, sinon elle
    // tourne et plus rien n'avance. Pas au toucher du bouton : l'enfant peut finir pendant la demande (lot 25).
    if (!suivi.current.fini) return
    suivi.current.recommencer()
    setPosition(0)
    setEtoiles(null)
  }, [auMicro])

  const toucher = (midi: number) => {
    // Un doigt posé pendant « Écouter » : la démonstration s'arrête et c'est lui qui joue,
    // depuis le début. Jamais un toucher sans réponse (revue globale, P5).
    if (lecture !== null) arreterLecture()
    jouerNote(midi, 0.9, timbre, 0, la)
    const attendue = notes[suivi.current.position]
    const bonne = attendue && (morceau.instrument === 'guitare' ? attendue.midi === midi : rang(attendue.midi) === rang(midi))
    if (bonne) {
      suivi.current.avancer()
      // Le dernier toucher ne déclenche rien d'autre : la fête arrive sous le doigt (#102).
      if (suivi.current.fini) avalerLeClicDeCeToucher()
      avancer()
    } else if (attendue) signalerUneFausse()
  }

  const recommencer = () => {
    arreterLecture()
    rafale.current.oublier()
    suivi.current.recommencer()
    setPosition(0)
    setEtoiles(null)
  }

  const ecouter = () => {
    recommencer()
    const temps = 60 / morceau.tempo
    let debut = 0.15
    sourdine((notes.reduce((a, n) => a + n.temps, 0) * temps + 0.6) * 1000)
    notes.forEach((n, i) => {
      jouerNote(n.midi, Math.max(0.35, n.temps * temps * 0.95), timbre, debut, la)
      minuteurs.current.push(window.setTimeout(() => setLecture(i), debut * 1000))
      debut += n.temps * temps
    })
    minuteurs.current.push(
      window.setTimeout(() => {
        minuteurs.current = []
        setLecture(null)
      }, debut * 1000 + 200),
    )
    setLecture(-1)
  }

  const courante = lecture ?? position
  const attendue = lecture === null && !fini ? notes[position]! : null
  useEffect(() => {
    setBloque(false)
    // Pendant « Écouter », personne n'est censé jouer : on ne compte pas ce temps.
    if (!auMicro || fini || lecture !== null) return
    const minuteur = window.setTimeout(() => setBloque(true), 8000)
    return () => window.clearTimeout(minuteur)
  }, [auMicro, fini, position, lecture])
  /** Où le dernier doigt s'est posé : rien ne doit venir s'y mettre pendant la fête. */
  const doigt = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => {
    const noter = (e: PointerEvent) => { doigt.current = { x: e.clientX, y: e.clientY } }
    window.addEventListener('pointerdown', noter, true)
    return () => window.removeEventListener('pointerdown', noter, true)
  }, [])
  const montrerLAlerte = useCallback((e: HTMLElement | null) => montrerSansDeranger(e, e?.parentElement?.querySelector('.bravo'), doigt.current), [])
  // Pour qui ne voit pas l'écran (#156) : la note à jouer, une seule fois, à l'ouverture et à chaque avance.
  // Rien pendant « Écouter » ; à la fin, « Bravo ! », sauf si le focus vient d'y aller : il se lit déjà.
  const aJouer = attendue?.midi ?? null
  const dites = useRef({ fautes: 0, auMicro: false })
  const titreBravo = useRef<HTMLHeadingElement | null>(null)
  const poserBravo = useCallback((h2: HTMLHeadingElement | null) => {
    titreBravo.current = h2
    suite(h2)
  }, [suite])
  useEffect(() => {
    if (fini) dire(document.activeElement === titreBravo.current ? '' : ligne ? 'Bravo !' : `Bravo ! ${direEtoiles(etoiles)}`)
  }, [fini, dire, ligne, etoiles])
  useEffect(() => {
    if (fini) return
    if (aJouer === null) return dire('')
    const fausse = fautes !== dites.current.fautes
    const commence = auMicro && !dites.current.auMicro
    dites.current = { fautes, auMicro }
    dire(fausse ? direFausse(aJouer, morceau.instrument, !auMicro || clavierAppris !== null) : `${commence ? 'J’écoute. ' : ''}${direAJouer(aJouer, morceau.instrument)}`)
  }, [position, aJouer, auMicro, fautes, fini, clavierAppris, morceau.instrument, dire])
  // Une seule aide, à deux issues (lot 64) : vérifier l'instrument, ou s'en passer. L'accordeur demande déjà si la guitare est un jouet.
  const aideVisible = auMicro && bloque && !fini
  const verifier = morceau.instrument === 'guitare' ? 'Vérifier la guitare' : clavierAppris ? 'Refaire le contrôle' : 'Vérifier le clavier'
  const aide = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (aideVisible) dire(`Rien n’avance ? ${verifier.replace('ier ', 'iez ').replace('faire', 'faites')}, ou jouez à l’écran.`)
  }, [aideVisible, verifier, dire])
  // Deux rangées de touches, très gros texte : l'aide peut naître sous l'écran. La page glisse juste assez, sans
  // pousser dehors la note à jouer, et revient à sa place ensuite, sauf si le parent l'a déplacée (#137).
  useLayoutEffect(() => {
    if (!aideVisible || !aide.current) return
    const manque = aide.current.getBoundingClientRect().bottom + 8 - window.innerHeight
    const note = document.querySelector('.partition .ronde-active')?.getBoundingClientRect().top ?? 0
    const pas = Math.min(manque, note - 14)
    if (pas <= 0) return
    const avant = window.scrollY
    window.scrollTo({ top: avant + pas })
    const apres = window.scrollY
    return () => {
      if (Math.abs(window.scrollY - apres) < 2) window.scrollTo({ top: avant })
    }
  }, [aideVisible])
  const prochain = suivant(morceau)
  const toucheApprise = clavierAppris && auMicro && ecoute.hz !== null ? reconnaitreTouche(clavierAppris, ecoute.hz) : null
  const entendue = !auMicro || ecoute.hz === null ? null : clavierAppris ? (toucheApprise === null ? null : 60 + toucheApprise) : noteLaPlusProche(ecoute.hz, la).midi
  const sonInconnu = clavierAppris !== null && auMicro && ecoute.hz !== null && toucheApprise === null
  /** Ce que le micro entend, là où l'aide a pris la place de la phrase. */
  const enCourt = sonInconnu ? 'Son inconnu.' : entendue === null ? 'Aucune note.' : `J’entends le ${nom(entendue)}.`

  // Où commence chaque ligne, et laquelle est en cours.
  const debuts = morceau.lignes.map((_, l) => morceau.lignes.slice(0, l).reduce((a, ligne) => a + ligne.length, 0))
  const repere = Math.max(0, Math.min(courante, notes.length - 1))
  const ligneEnCours = Math.max(0, debuts.filter((d) => d <= repere).length - 1)
  const lignesFaites = debuts.filter((d, l) => position >= d + morceau.lignes[l]!.length).length
  const fenetre = useFenetre()
  // Téléphone couché : la partition à gauche, l'instrument à droite (revue du lot 6).
  const grossi = grossissement(fenetre.largeur, fenetre.hauteur)
  const place = placePourUneLigne(estCouche(fenetre.largeur, fenetre.hauteur) ? fenetre.largeur / 2 : fenetre.largeur, grossi)
  // Placé d'après le morceau entier, même quand on n'en joue qu'une ligne : une note garde sa hauteur (#179).
  const { echelles, hauteur, decalage, ecarts, combien, portee } = useMemo(() => {
    const rangee = placePourUneRangee(fenetre.largeur, fenetre.hauteur, !!entier.paroles)
    const auPlus = lignesVisibles(fenetre.hauteur)
    if (!porteeVoulue || entier.instrument !== 'clavier') return { ...placerLeMorceau(entier.lignes, place, grossi, rangee), combien: auPlus, portee: undefined }
    // Une portée est plus haute qu'une rangée de ronds : elle prend la place de toutes, et l'écran en montre moins.
    const p = placerSurPortee(entier.lignes, place, placePourLesPortees(fenetre.largeur, fenetre.hauteur, !!entier.paroles), entier.paroles ? PLACE_DES_MOTS : 0, auPlus, grossi)
    return { ...p, echelles: entier.lignes.map(() => p.echelle), portee: p }
  }, [entier, place, grossi, fenetre.largeur, fenetre.hauteur, porteeVoulue])
  const longue = morceau.lignes.length > combien
  // Toujours le même nombre de lignes, même sur la dernière : l'instrument ne doit pas bouger sous le doigt.
  const premiere = longue ? Math.min(ligneEnCours, morceau.lignes.length - combien) : 0
  const visibles = morceau.lignes.map((_, l) => l).slice(premiere, premiere + combien)
  const mesures = useCallback((l: number) => ({ echelle: echelles[ligne ? ligne - 1 : l]!, ecart: ecarts[ligne ? ligne - 1 : l]! }), [echelles, ecarts, ligne])
  // Toutes les rangées ont la même hauteur ; une ligne chantée ajoute l'anneau et le mot : l'instrument ne bouge pas
  // sous le doigt (relecture du lot 22).
  const hauteurDeLigne = hauteur + (morceau.paroles ? PLACE_DES_MOTS : 0)
  const taillesDesMots = useMemo(
    () =>
      morceau.lignes.map((notes, l) => {
        if (!morceau.paroles) return undefined
        const { echelle, ecart } = mesures(l)
        return tailleDesMots(mesurerLesMots(syllabes(morceau.paroles[l]!)), centresDesNotes(notes, echelle, ecart))
      }),
    [morceau, mesures],
  )
  const styleDeLigne = (l: number) => ({ gap: mesures(l).ecart, minHeight: hauteurDeLigne, '--mot': `${taillesDesMots[l] ?? 14}px`, paddingLeft: portee && CLE.place * portee.interligne }) as CSSProperties
  const dessiner = (l: number) => {
    const ligne = morceau.lignes[l]!
    const { echelle, ecart } = mesures(l)
    const mots = morceau.paroles && syllabes(morceau.paroles[l]!)
    return ligne.map((n, i) => {
      const r = debuts[l]! + i
      const rond = <Ronde key={r} midi={n.midi} clavier={morceau.instrument === 'clavier'} temps={n.temps} echelle={echelle} decalage={decalage(n.midi)} portee={portee && { interligne: portee.interligne, debord: debordDesPetitesLignes(ecart) }} etat={r < courante ? 'faite' : r === courante ? 'active' : 'attente'} />
      if (!mots) return rond
      // Comme sur une partition chantée : la syllabe sous sa note, pour le parent (revue du lot 22).
      // Le lecteur d'écran a le texte entier, sans coupures, dans « Pour le parent ».
      return (
        <span key={r} className="note-chantee">
          {rond}
          <span className={`syllabe${r === courante ? ' active' : ''}`} aria-hidden="true">
            {mots[i]}
          </span>
        </span>
      )
    })
  }

  /** Rien n'est encore joué : le choix de l'instrument est à côté d'« Écouter ». Ensuite, il descend chez le parent, loin des doigts (lot 62). */
  // Une fois le morceau entamé, il ne remonte plus : « Au début » touché deux fois de suite ouvrirait le micro (relecture du lot 62).
  const [entame, setEntame] = useState(false)
  if (position > 0 && !entame) setEntame(true)
  const choixEnHaut = !guitareJouet && !auMicro && !fini && !entame && position === 0
  const auVrai = (classe: string, contenu: ReactNode) => (
    <button
      className={`bouton secondaire ${classe}`}
      aria-label={`Jouer sur ${morceau.instrument === 'guitare' ? 'la vraie guitare' : 'le vrai clavier'}`}
      aria-disabled={ecoute.etat === 'demande' || undefined}
      // Pendant « Écouter », la place reste : « Stop » ne doit pas bouger sous le doigt.
      style={lecture !== null ? { visibility: 'hidden' } : undefined}
      onClick={() => { if (ecoute.etat !== 'demande') void ecoute.demarrer() }}
    >
      {contenu}
    </button>
  )

  return (
    <Page titre={morceau.titre} precision={ligne ? `Ligne ${ligne}` : undefined} retour={ligne ? 'parents' : 'morceaux'} retourSeance={!(fini && (ligne || (venuDUneSeance() && !venuDuConcert())))}>
      <section ref={suite} className={`carte partition${morceau.paroles ? ' chantee' : ''}${portee ? ' sur-portee' : ''}${fini ? ' terminee' : ''}`} aria-label="La partition en couleurs" data-testid="partition">
        {/* Une ligne finie glisse vers le haut et s'efface : la partition avance sous ses yeux,
            même quand deux lignes se ressemblent (« Coucou ! », revue du lot 6). */}
        <div className="lignes" key={premiere} data-premiere={premiere} style={{ '--rangee': `${hauteurDeLigne}px` } as CSSProperties}>
          {premiere > 0 && (
            <div className="ligne partie" aria-hidden="true" style={styleDeLigne(premiere - 1)}>
              {portee && <LignesDePortee portee={portee} />}
              {dessiner(premiere - 1)}
            </div>
          )}
          {visibles.map((l) => (
            <div className={`ligne${longue && l !== ligneEnCours ? ' a-venir' : ''}`} key={l} style={styleDeLigne(l)}>
              {portee && <LignesDePortee portee={portee} />}
              {dessiner(l)}
            </div>
          ))}
        </div>
        {morceau.lignes.length > 1 && (
          <p className="lignes-faites" role="img" aria-label={`${lignesFaites} ligne${lignesFaites > 1 ? 's' : ''} sur ${morceau.lignes.length}`}>
            {morceau.lignes.map((_, l) => (
              <Etoile key={l} taille={20} pleine={l < lignesFaites} />
            ))}
          </p>
        )}
      </section>

      {fini ? (
        // Pas de `role="status"` : née avec son texte, la zone resterait peut-être muette. Le focus ou la voix de l'écran le dit.
        <section className="carte bravo" data-testid="bravo">
          <div className="pluie" aria-hidden="true">
            <Etoile taille={72} />
          </div>
          {/* Le titre reçoit le focus : les étoiles se disent avec lui (Inès, revue du lot 50). */}
          <h2 ref={poserBravo} aria-describedby={ligne ? undefined : 'etoiles-du-morceau'}>Bravo !</h2>
          {!ligne && (
            <p id="etoiles-du-morceau" className="etoiles" role="img" aria-label={direEtoiles(etoiles)}>
              {Array.from({ length: Math.min(etoiles ?? 1, 5) }, (_, i) => (
                <Etoile key={i} taille={32} />
              ))}
            </p>
          )}
          <div className="boutons centre" ref={montrerLeResultat}>
            <button className="bouton grand" onClick={recommencer}>
              <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
                <path d="M5 12a7 7 0 1 1 2.2 5.1M5 18v-5h5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Encore{'\u00a0'}!
            </button>
            {/* « À l'étoile, on s'arrête là », dit la séance : l'écran ne propose pas un autre morceau (revue du lot 20, Samia). */}
            {!ligne && venuDuConcert() ? (
              <a className="bouton grand secondaire" href={lien('morceaux', 'parents')} aria-label="Un autre morceau">
                Un autre
                {/* Les cartes de la liste : l'enfant ne lit pas. */}
                <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
                  <path d="M4 4h6v7H4zM14 4h6v7h-6zM4 14h6v6H4zM14 14h6v6h-6z" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
                </svg>
              </a>
            ) : ligne || venuDUneSeance() ? (
              <a className="bouton grand secondaire" href={lien('parents')}>
                Revenir à la séance
              </a>
            ) : prochain && (
              <a className="bouton grand secondaire" href={lien(`morceaux/${prochain.id}`)}>
                Le suivant
                <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
                  <path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </a>
            )}
          </div>
        </section>
      ) : (
        <>
          {/* Au micro, l'instrument reste dessiné, sans se toucher : la POSITION de la touche ou de
              la corde à jouer est un repère de plus que la couleur (issue 23, étude E6). */}
          {/* Au micro, ce dessin est une image : ce qui n'est pas à jouer s'estompe (revue du lot 8, Petit Loup). */}
          {morceau.instrument === 'clavier' ? (
            <Clavier
              blanches={6}
              deuxRangees={enPlus > 0}
              rangs={[6, enPlus]}
              enAvant={attendue ? new Set([attendue.midi]) : undefined}
              aJouer
              onJouer={auMicro ? undefined : toucher}
              etiquette={auMicro ? 'La touche à jouer, sur le vrai clavier' : "Le clavier à l'écran"}
            />
          ) : (
            <Cordes utiles={new Set(notes.map((n) => n.midi))} enAvant={attendue?.midi ?? null} onJouer={auMicro ? undefined : toucher} onAilleurs={() => { if (lecture !== null) arreterLecture() }} />
          )}
          {/* Pas annoncé : « j'entends… » change à chaque son, et couvrirait la note à jouer (#156). */}
          {auMicro && (
            <section className="carte oreille partagee">
              <div className={`propos${aideVisible ? ' cede' : ''}`} aria-hidden={aideVisible || undefined}>
                <span className="onde" aria-hidden="true" />
                <p className="invite">
                  <strong>J'écoute {morceau.instrument === 'guitare' ? 'la guitare' : 'le clavier'}.</strong> Joue la note entourée.
                </p>
                <p className="discret entendu" data-testid={aideVisible ? undefined : 'entendu'}>
                  {sonInconnu
                    ? 'Pour le parent : j’entends un son qui ne ressemble à aucune touche de votre clavier.'
                    : entendue === null
                      ? 'Pour le parent : je n’entends aucune note pour l’instant.'
                      : clavierAppris
                        ? `Pour le parent : j’entends la touche ${nom(entendue)} (${direCouleur(entendue)}) de votre clavier.`
                        : `Pour le parent : j’entends ${nom(entendue)} (${direCouleur(entendue)}).`}
                </p>
              </div>
              {/* Seulement quand ça bloque (#97), et à la place de la phrase,
                  jamais en dessous : ni la note à jouer ni « Écouter » ne bougent, et rien n'arrive sous un doigt (#137). */}
              {aideVisible && (
                <div className="deux-issues" data-testid="rien-n-avance" ref={aide}>
                  <p>
                    <strong>Rien n'avance{'\u00a0'}?</strong>{' '}
                    <span data-testid="entendu">{enCourt}</span>
                  </p>
                  <div className="boutons compacts">
                    <a className="bouton secondaire" href={lien(morceau.instrument === 'guitare' ? 'guitare' : 'piano/controle', ici)}>
                      {verifier}
                    </a>
                    <button className="bouton secondaire" onClick={ecoute.arreter}>
                      Jouer à l’écran
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          <div className={`boutons centre${choixEnHaut ? ' duo' : ''}`}>
            <button className="bouton grand" onClick={lecture === null ? ecouter : arreterLecture}>
              <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
                {lecture === null ? <path d="M7 4l13 8-13 8z" fill="currentColor" /> : <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />}
              </svg>
              {lecture === null ? 'Écouter' : 'Stop'}
            </button>
            {position > 0 && lecture === null && (
              <button className="bouton grand secondaire" onClick={recommencer}>
                Au début
              </button>
            )}
            {choixEnHaut && auVrai('grand vrai', (
              <>
                <DessinMicro taille={24} />
                {morceau.instrument === 'guitare' ? 'Vraie guitare' : 'Vrai clavier'}
              </>
            ))}
          </div>
        </>
      )}

      {/* La fête d'abord, entière ; le refus se dit dessous, au parent. La page glisse si la fête n'y perd rien ; sinon, il se lit au retour à la liste (lot 54). */}
      {fini && ecritureRefusee() && (
        <div ref={montrerLAlerte}>
          <RienGarde courte />
        </div>
      )}

      {/* Hors des deux états : refusé après « Bravo ! », la fête reste, et l'alerte ne rejaillit pas à la fin du morceau. */}
      {estPanne(ecoute.etat) && (
        <PanneDuMicro
          ecoute={ecoute}
          panne={ecoute.etat}
          repli={{ phrase: fini ? 'Le morceau se rejoue à l’écran.' : 'La partie continue à l’écran.', ouvert: gestesOuverts, surOuvrir: setGestesOuverts }}
        />
      )}

      <section className="carte" aria-labelledby="t-parent">
        <h2 id="t-parent">Pour le parent</h2>
        {ligne ? (
          <p>
            Aujourd'hui, seulement <strong>la ligne {ligne} sur {entier.lignes.length}</strong>. « Écouter » ne joue qu'elle.
          </p>
        ) : (
          <p>{insecable(direCouleurs((guitareJouet && morceau.aLEcran) || morceau.pourLeParent))}</p>
        )}
        {/* Le texte du morceau vaut pour les deux réglages : le dessin du Do aigu ne se dit que sur le piano de la famille. */}
        {morceau.instrument === 'clavier' && reperesCourants() === 'piano' && aigues.length > 0 && (
          <p>
            {aigues.length === 1 && aigues[0] === 72
              ? `À l’écran, le Do aigu est le rond ${couleur(72).nom}.`
              : `Sur la seconde rangée de l’écran : ${aigues.map((m) => `${nom(m)}, ${direCouleur(m)}`).join(' ; ')}.`}
          </p>
        )}
        {entier.paroles && <p>Paroles{'\u00a0'}: «{'\u00a0'}{(ligne ? motsDeLaLigne(entier.paroles, ligne - 1) : direParoles(entier.paroles)).replace(/,$/, '…')}{'\u00a0'}»</p>}
        {clavierAppris && (
          <p className="discret" data-testid="clavier-appris">
            Votre clavier a été appris tel qu'il est : au micro, je reconnais ses touches.{' '}
            {la === LA_REFERENCE && '« Écouter » joue les notes justes, qui ne sonnent pas tout à fait comme lui. '}
            <a href={lien('piano/controle', ici)}>Refaire le contrôle</a>
          </p>
        )}
        {morceau.instrument === 'clavier' && (
          <div className="choix-portee">
            <button
              type="button"
              className="bouton secondaire"
              aria-pressed={porteeVoulue}
              onClick={() => {
                setPorteeNonGardee(!ecrirePortee(!porteeVoulue))
                setPorteeVoulue(!porteeVoulue)
              }}
            >
              {porteeVoulue && <span aria-hidden="true">✓</span>} Sur une vraie portée
            </button>
            <p className="discret">
              {porteeVoulue
                ? insecable(`Les mêmes dessins, à leur place sur les cinq lignes. Pour commencer, deux repères : le Mi (${direCouleur(64)}) est sur la ligne du bas, le Sol (${direCouleur(67)}) sur la deuxième, là où s’enroule la clé. Tous les morceaux au piano s’affichent ainsi.`)
                : 'Pour apprendre à lire : les mêmes dessins, posés sur les cinq lignes d’une partition, dans tous les morceaux au piano.'}
            </p>
            {porteeNonGardee && <p className="discret" role="alert">Ce choix n’a pas pu être gardé : il vaut jusqu’à ce que vous quittiez ce morceau.</p>}
          </div>
        )}
        <div className="boutons">
          {guitareJouet ? (
            <p className="discret" data-testid="guitare-jouet">
              Votre guitare est notée comme un jouet : ce morceau se joue sur les cordes de l'écran. <a href={lien('guitare', ici)}>C'est une vraie guitare ?</a>
            </p>
          ) : auMicro ? (
            <button ref={suite} className="bouton secondaire" onClick={ecoute.arreter}>
              Revenir à l'instrument à l'écran
            </button>
          ) : (
            !choixEnHaut && auVrai('', `Jouer sur ${morceau.instrument === 'guitare' ? 'la vraie guitare' : 'le vrai clavier'}`)
          )}
        </div>
        {!guitareJouet && (
          <p className="discret">
          {auMicro
            ? 'Le micro écoute l’instrument et avance tout seul à chaque bonne note. Une fausse note ne fait rien : pas de punition.'
            : 'D’abord à l’écran pour comprendre le jeu, ensuite sur le vrai instrument : le micro écoute et avance tout seul.'}
          </p>
        )}
        {auMicro && <p className="discret">{AIDE_ECOUTE.coque}</p>}
        {surAppareilApple() && <p className="discret">{AIDE_ECOUTE.silence}</p>}
      </section>
      <Annonce message={message} />
    </Page>
  )
}
