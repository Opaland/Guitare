import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { estPanne, useEcoute } from '../audio/micro'
import { useSilenceEnPartant } from '../audio/silence'
import { couperLeSon, jouerNote } from '../audio/synthe'
import { avalerLeClicDeCeToucher } from '../composants/avalerLeClic'
import { Clavier } from '../composants/Clavier'
import { PanneDuMicro, surAppareilApple } from '../composants/Micro'
import { montrerLeResultat } from '../composants/montrerLeResultat'
import { AIDE_ECOUTE } from '../core/aide'
import { Page, venuDuConcert, venuDUneSeance } from '../composants/Page'
import { Signe } from '../composants/Signe'
import { CORDES } from '../core/guitare'
import { direParoles, motsDeLaLigne, notesDe, suivant, syllabes, type Morceau as TypeMorceau } from '../core/morceaux'
import { couleur, direCouleurs, nom, noteLaPlusProche, rang, reperesCourants } from '../core/notes'
import { ajouterEtoile, retenirLigne } from '../core/progres'
import { PLAGE_CLAVIER, reconnaitreTouche } from '../core/instruments'
import { lireClavier, lireLa, lireGuitareJouet } from '../core/reglages'
import { Suivi } from '../core/suivi'
import { useFenetre } from '../fenetre'
import { estCouche, grossissement, lignesVisibles, placePourUneLigne, tailleDesMots } from '../core/partition'
import { insecable } from '../core/typographie'
import { lien } from '../route'
import { Etoile } from './Morceaux'

/** La grosse corde de Mi est « l'ours » : même couleur que la petite, mais avec deux oreilles. */
const estOurs = (midi: number) => midi < 52

function Ronde({ midi, temps, etat, echelle }: { midi: number; temps: number; etat: 'faite' | 'active' | 'attente'; echelle: number }) {
  const c = couleur(midi)
  const hauteur = largeurRonde(midi, 1) * echelle * (temps < 1 ? 0.72 : 1)
  return (
    <span
      className={`ronde ronde-${etat}${estOurs(midi) ? ' ours' : ''}`}
      style={{ background: c.fond, color: c.texte, height: hauteur, width: largeurRonde(midi, temps) * echelle, fontSize: Math.max(10, hauteur * 0.26) }}
      role="img"
      aria-label={`${nom(midi)}${estOurs(midi) ? ' grave' : ''}, ${c.nom}${temps >= 2 ? ', longue' : temps > 1 ? ', un peu longue' : temps < 1 ? ', courte' : ''}`}
      aria-current={etat === 'active' ? 'step' : undefined}
    >
      <Signe midi={midi} taille={hauteur * 0.38} />
      {nom(midi)}
    </span>
  )
}

const ECART = 12
/** Largeur d'un rond à l'échelle 1 : plus gros pour l'ours, allongé pour une note longue, plus petit pour une courte. */
function largeurRonde(midi: number, temps: number): number {
  const base = estOurs(midi) ? 66 : 56
  return temps >= 4 ? base * 2.4 : temps >= 2 ? base * 1.7 : temps > 1 ? base * 1.35 : temps < 1 ? base * 0.72 : base
}

/** Réduit une ligne trop longue pour qu'elle tienne sur un petit téléphone sans passer à la ligne. */
function echelleDeLigne(ligne: readonly { midi: number; temps: number }[], disponible = 288, grossi = 1): number {
  const besoin = ligne.reduce((a, n) => a + largeurRonde(n.midi, n.temps), 0) + (ligne.length - 1) * ECART
  return Math.min(grossi, disponible / besoin)
}

/** Largeur de chaque mot à 14 px, dans la police de ce téléphone. */
function mesurerLesMots(mots: readonly string[]): number[] {
  const toile = document.createElement('canvas').getContext('2d')
  if (!toile) return mots.map(() => 0)
  toile.font = `600 14px ${getComputedStyle(document.body).fontFamily}`
  return mots.map((m) => toile.measureText(m).width)
}

/** Les six cordes à toucher, la plus grosse en haut, comme quand on regarde sa guitare. */
function Cordes({ utiles, enAvant, onJouer, onAilleurs }: { utiles: ReadonlySet<number>; enAvant: number | null; onJouer?: (midi: number) => void; onAilleurs?: () => void }) {
  // Un doigt posé sur une corde que le morceau n'utilise pas : la corde à jouer fait signe,
  // plutôt que de laisser l'enfant sans réponse (revue du lot 6).
  const [rappel, setRappel] = useState(0)
  return (
    <div
      className="manche"
      role="group"
      aria-label={onJouer ? 'Les cordes de la guitare' : 'La corde à pincer, sur la vraie guitare'}
      onPointerDown={(e) => {
        if (onJouer && !(e.target as Element).closest('button')) {
          onAilleurs?.()
          setRappel((r) => r + 1)
        }
      }}
    >
      {CORDES.map((c) => {
        const teinte = couleur(c.midi)
        const utile = utiles.has(c.midi)
        // Une corde que le morceau n'utilise pas reste dessinée, fine, pour reconnaître
        // sa guitare — mais elle ne se touche pas et ne prend pas la place des autres.
        if (!utile) {
          return (
            <span key={c.numero} className="fil muet" aria-hidden="true">
              <span className="fil-trait" style={{ height: 1.5 + c.numero * 0.9 }} />
            </span>
          )
        }
        const dessin = (
          <>
            <span className={`gommette${estOurs(c.midi) ? ' ours' : ''}`} style={{ background: teinte.fond, color: teinte.texte }}>
              <Signe midi={c.midi} taille={16} />
              {nom(c.midi)}
            </span>
            <span className="fil-trait" style={{ height: 1.5 + c.numero * 0.9 }} />
          </>
        )
        const classe = `fil${enAvant === c.midi ? ' en-avant' : ''}`
        // Au micro, le manche ne se touche plus : il montre seulement où pincer sur la vraie guitare.
        if (!onJouer) {
          return (
            <span key={c.numero} className={classe} aria-hidden="true">
              {dessin}
            </span>
          )
        }
        return (
          <button key={enAvant === c.midi ? `${c.numero}-${rappel}` : c.numero} data-rappel={enAvant === c.midi && rappel > 0 ? rappel : undefined} className={classe} aria-label={`Corde ${c.numero}, ${nom(c.midi)}${estOurs(c.midi) ? ' grave' : ''}, ${teinte.nom}`} onPointerDown={() => {
            setRappel(0)
            onJouer(c.midi)
          }} onClick={(e) => {
            // Clavier d'ordinateur et lecteur d'écran : un clic sans doigt (comme les touches du clavier).
            if (e.detail === 0) onJouer(c.midi)
          }}>
            {dessin}
          </button>
        )
      })}
    </div>
  )
}

/** Avec `ligne` (à partir de 1), l'écran ne joue, n'écoute et ne fête que cette ligne : le « peu de neuf » de la séance du jour. */
export function Morceau({ morceau: entier, ligne }: { morceau: TypeMorceau; ligne?: number }) {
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
  // Six touches suffisent, sauf au morceau qui monte au Do aigu : une seconde rangée, Si et Do. Jugé sur le morceau
  // entier, pour que le clavier ne change pas d'une ligne à l'autre.
  const monteHaut = useMemo(() => entier.instrument === 'clavier' && notesDe(entier).some((n) => n.midi > 69), [entier])
  const timbre = morceau.instrument === 'guitare' ? 'corde' : 'clavier'
  const fini = position >= notes.length
  /** Au micro, la même note attendue depuis huit secondes : le parent a besoin d'une issue (#89). */
  const [bloque, setBloque] = useState(false)
  const auMicro = ecoute.etat === 'ecoute'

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

  const avancer = useCallback(() => {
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
  }, [ecoute.trame, ecoute.hz, ecoute.volume, ecoute.sourd, auMicro, lecture, avancer])

  // Le bouton « Jouer sur le vrai instrument » est en bas, chez le parent : dès que le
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
    }
  }

  const recommencer = () => {
    arreterLecture()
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
  const montrer = useCallback((e: HTMLElement | null) => e?.scrollIntoView({ block: 'nearest' }), [])
  const prochain = suivant(morceau)
  const toucheApprise = clavierAppris && auMicro && ecoute.hz !== null ? reconnaitreTouche(clavierAppris, ecoute.hz) : null
  const entendue = !auMicro || ecoute.hz === null ? null : clavierAppris ? (toucheApprise === null ? null : 60 + toucheApprise) : noteLaPlusProche(ecoute.hz, la).midi
  const sonInconnu = clavierAppris !== null && auMicro && ecoute.hz !== null && toucheApprise === null

  // Où commence chaque ligne, et laquelle est en cours.
  const debuts = morceau.lignes.map((_, l) => morceau.lignes.slice(0, l).reduce((a, ligne) => a + ligne.length, 0))
  const repere = Math.max(0, Math.min(courante, notes.length - 1))
  const ligneEnCours = Math.max(0, debuts.filter((d) => d <= repere).length - 1)
  const lignesFaites = debuts.filter((d, l) => position >= d + morceau.lignes[l]!.length).length
  // La ligne en cours et la suivante sur un téléphone ; davantage sur un écran haut (tablette).
  const fenetre = useFenetre()
  const combien = lignesVisibles(fenetre.hauteur)
  const longue = morceau.lignes.length > combien
  // Toujours le même nombre de lignes, même sur la dernière : l'instrument ne doit pas bouger sous le doigt.
  const premiere = longue ? Math.min(ligneEnCours, morceau.lignes.length - combien) : 0
  const visibles = morceau.lignes.map((_, l) => l).slice(premiere, premiere + combien)
  // Téléphone couché : la partition à gauche, l'instrument à droite (revue du lot 6).
  const grossi = grossissement(fenetre.largeur, fenetre.hauteur)
  const place = placePourUneLigne(estCouche(fenetre.largeur, fenetre.hauteur) ? fenetre.largeur / 2 : fenetre.largeur, grossi)
  const echelleDe = (l: number) => echelleDeLigne(morceau.lignes[l]!, place, grossi)
  // Une ligne chantée garde la hauteur du plus gros rond, de l'anneau et du mot, quelle que soit
  // son échelle : l'instrument ne bouge pas sous le doigt (relecture du lot 22).
  const hauteurDeLigne = morceau.paroles ? 56 * grossi + 32 : undefined
  const taillesDesMots = useMemo(
    () =>
      morceau.lignes.map((ligne, l) => {
        if (!morceau.paroles) return undefined
        const echelle = echelleDeLigne(ligne, place, grossi)
        let x = 0
        const centres = ligne.map((n) => {
          const large = largeurRonde(n.midi, n.temps) * echelle
          x += large + ECART * echelle
          return x - ECART * echelle - large / 2
        })
        return tailleDesMots(mesurerLesMots(syllabes(morceau.paroles[l]!)), centres)
      }),
    [morceau, place, grossi],
  )
  const styleDeLigne = (l: number) => ({ gap: ECART * echelleDe(l), minHeight: hauteurDeLigne, '--mot': `${taillesDesMots[l] ?? 14}px` }) as CSSProperties
  const dessiner = (l: number) => {
    const ligne = morceau.lignes[l]!
    const echelle = echelleDe(l)
    const mots = morceau.paroles && syllabes(morceau.paroles[l]!)
    return ligne.map((n, i) => {
      const r = debuts[l]! + i
      const rond = <Ronde key={r} midi={n.midi} temps={n.temps} echelle={echelle} etat={r < courante ? 'faite' : r === courante ? 'active' : 'attente'} />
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

  const ici = `morceaux/${morceau.id}${ligne ? `/ligne/${ligne}` : ''}`

  return (
    <Page titre={morceau.titre} retour={ligne ? 'parents' : 'morceaux'} retourSeance={!(fini && (ligne || (venuDUneSeance() && !venuDuConcert())))}>
      <section className={`carte partition${morceau.paroles ? ' chantee' : ''}${fini ? ' terminee' : ''}`} aria-label="La partition en couleurs" data-testid="partition">
        {/* Une ligne finie glisse vers le haut et s'efface : la partition avance sous ses yeux,
            même quand deux lignes se ressemblent (« Coucou ! », revue du lot 6). */}
        <div className="lignes" key={premiere} data-premiere={premiere}>
          {premiere > 0 && (
            <div className="ligne partie" aria-hidden="true" style={styleDeLigne(premiere - 1)}>
              {dessiner(premiere - 1)}
            </div>
          )}
          {visibles.map((l) => (
            <div className={`ligne${longue && l !== ligneEnCours ? ' a-venir' : ''}`} key={l} style={styleDeLigne(l)}>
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
        <section className="carte bravo" role="status" data-testid="bravo">
          <div className="pluie" aria-hidden="true">
            <Etoile taille={72} />
          </div>
          <h2>Bravo !</h2>
          {!ligne && (
            <p className="etoiles" aria-label={`${etoiles ?? 1} étoile${(etoiles ?? 1) > 1 ? 's' : ''} pour ce morceau`}>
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
              <a className="bouton grand secondaire" href={lien('morceaux')} aria-label="Un autre morceau">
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
              deuxRangees={monteHaut}
              rangs={[6, 2]}
              enAvant={attendue ? new Set([attendue.midi]) : undefined}
              onJouer={auMicro ? undefined : toucher}
              etiquette={auMicro ? 'La touche à jouer, sur le vrai clavier' : "Le clavier à l'écran"}
            />
          ) : (
            <Cordes utiles={new Set(notes.map((n) => n.midi))} enAvant={attendue?.midi ?? null} onJouer={auMicro ? undefined : toucher} onAilleurs={() => { if (lecture !== null) arreterLecture() }} />
          )}
          {auMicro && (
            <section className="carte oreille" aria-live="polite">
              <span className="onde" aria-hidden="true" />
              <p className="invite">
                <strong>J'écoute {morceau.instrument === 'guitare' ? 'la guitare' : 'le clavier'}.</strong> Joue la note entourée.
              </p>
              <p className="discret entendu" data-testid="entendu">
                {sonInconnu
                  ? 'Pour le parent : j’entends un son qui ne ressemble à aucune touche de votre clavier.'
                  : entendue === null
                    ? 'Pour le parent : je n’entends aucune note pour l’instant.'
                    : clavierAppris
                      ? `Pour le parent : j’entends la touche ${nom(entendue)} (${couleur(entendue).nom}) de votre clavier.`
                      : `Pour le parent : j’entends ${nom(entendue)} (${couleur(entendue).nom}).`}
              </p>
            </section>
          )}

          <div className="boutons centre">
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
          </div>
          {/* Seulement quand ça bloque. Sous les boutons, pour ne pas les pousser sous le doigt ;
              et la page glisse juste assez pour qu'on la voie (#97, relecture du lot 28). */}
          {auMicro && bloque && (morceau.instrument === 'guitare' || !clavierAppris) && (
            <p className="carte aide-bloque" ref={montrer} role="status">
              {morceau.instrument === 'guitare' ? (
                <span data-testid="vers-accordeur">
                  Rien n'avance{'\u00a0'}? <a href={lien('guitare', ici)}>Vérifiez la guitare</a>, ou dites que c'est un jouet.
                </span>
              ) : (
                <span data-testid="vers-controle">
                  Rien n'avance{'\u00a0'}? <a href={lien('piano/controle', ici)}>Contrôlez le clavier</a>{'\u00a0'}: décalé ou jouet, l'application peut l'apprendre.
                </span>
              )}
            </p>
          )}
        </>
      )}

      {/* Hors des deux états : refusé après « Bravo ! », la fête reste, et l'alerte ne rejaillit pas à la fin du morceau. */}
      {estPanne(ecoute.etat) && <PanneDuMicro ecoute={ecoute} panne={ecoute.etat} />}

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
        {morceau.instrument === 'clavier' && reperesCourants() === 'piano' && notesDe(morceau).some((n) => n.midi === 72) && <p>À l’écran, le Do aigu est le rond {couleur(72).nom}.</p>}
        {entier.paroles && <p>Paroles{'\u00a0'}: «{'\u00a0'}{(ligne ? motsDeLaLigne(entier.paroles, ligne - 1) : direParoles(entier.paroles)).replace(/,$/, '…')}{'\u00a0'}»</p>}
        {clavierAppris && (
          <p className="discret" data-testid="clavier-appris">
            Votre clavier a été appris tel qu'il est : au micro, je reconnais ses touches. « Écouter » joue les notes justes, qui ne sonnent pas
            tout à fait comme lui. <a href={lien('piano/controle', ici)}>Refaire le contrôle</a>
          </p>
        )}
        <div className="boutons">
          {guitareJouet ? (
            <p className="discret" data-testid="guitare-jouet">
              Votre guitare est notée comme un jouet : ce morceau se joue sur les cordes de l'écran. <a href={lien('guitare', ici)}>C'est une vraie guitare ?</a>
            </p>
          ) : auMicro ? (
            <button className="bouton secondaire" onClick={ecoute.arreter}>
              Revenir à l'instrument à l'écran
            </button>
          ) : (
            <button className="bouton secondaire" disabled={ecoute.etat === 'demande'} onClick={() => void ecoute.demarrer()}>
              Jouer sur {morceau.instrument === 'guitare' ? 'la vraie guitare' : 'le vrai clavier'}
            </button>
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
    </Page>
  )
}
