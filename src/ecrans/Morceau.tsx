import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MESSAGES_MICRO, useEcoute } from '../audio/micro'
import { jouerNote } from '../audio/synthe'
import { Clavier } from '../composants/Clavier'
import { Page } from '../composants/Page'
import { CORDES } from '../core/guitare'
import { notesDe, suivant, type Morceau as TypeMorceau } from '../core/morceaux'
import { couleur, nom, rang } from '../core/notes'
import { ajouterEtoile } from '../core/progres'
import { lireLa } from '../core/reglages'
import { Suivi } from '../core/suivi'
import { lien } from '../route'
import { Etoile } from './Morceaux'

function Ronde({ midi, temps, etat }: { midi: number; temps: number; etat: 'faite' | 'active' | 'attente' }) {
  const c = couleur(midi)
  const base = midi < 52 ? 66 : 56
  const hauteur = temps < 1 ? base * 0.72 : base
  return (
    <span
      className={`ronde ronde-${etat}`}
      style={{ background: c.fond, color: c.texte, height: hauteur, width: temps >= 2 ? hauteur * (temps >= 4 ? 2.4 : 1.7) : hauteur, fontSize: hauteur * 0.32 }}
      role="img"
      aria-label={`${nom(midi)}, ${c.nom}${temps >= 2 ? ', longue' : temps < 1 ? ', courte' : ''}`}
      aria-current={etat === 'active' ? 'step' : undefined}
    >
      {nom(midi)}
    </span>
  )
}

/** Les six cordes à toucher, la plus grosse en haut, comme quand on regarde sa guitare. */
function Cordes({ utiles, enAvant, onJouer }: { utiles: ReadonlySet<number>; enAvant: number | null; onJouer: (midi: number) => void }) {
  return (
    <div className="manche" role="group" aria-label="Les cordes de la guitare">
      {CORDES.map((c) => {
        const teinte = couleur(c.midi)
        const utile = utiles.has(c.midi)
        return (
          <button
            key={c.numero}
            className={`fil${enAvant === c.midi ? ' en-avant' : ''}${utile ? '' : ' muet'}`}
            aria-label={`Corde ${c.numero}, ${nom(c.midi)}, ${teinte.nom}`}
            onPointerDown={() => onJouer(c.midi)}
          >
            {utile && (
              <span className="gommette" style={{ background: teinte.fond, color: teinte.texte }}>
                {nom(c.midi)}
              </span>
            )}
            <span className="fil-trait" style={{ height: 2 + c.numero * 1.3 }} />
          </button>
        )
      })}
    </div>
  )
}

export function Morceau({ morceau }: { morceau: TypeMorceau }) {
  const notes = useMemo(() => notesDe(morceau), [morceau])
  const la = useMemo(lireLa, [])
  const suivi = useRef(new Suivi(notes.map((n) => n.midi), la))
  const [position, setPosition] = useState(0)
  const [lecture, setLecture] = useState<number | null>(null)
  const [etoiles, setEtoiles] = useState<number | null>(null)
  const minuteurs = useRef<number[]>([])
  const ecoute = useEcoute({ hzMin: 60, hzMax: 1400 })
  const { sourdine } = ecoute
  const timbre = morceau.instrument === 'guitare' ? 'corde' : 'clavier'
  const fini = position >= notes.length
  const auMicro = ecoute.etat === 'ecoute'

  const arreterLecture = useCallback(() => {
    minuteurs.current.forEach((m) => window.clearTimeout(m))
    minuteurs.current = []
    setLecture(null)
  }, [])
  useEffect(() => arreterLecture, [arreterLecture])

  const avancer = useCallback(() => {
    const p = suivi.current.position
    setPosition(p)
    if (p >= notes.length) {
      setEtoiles(ajouterEtoile(morceau.id))
      sourdine(1600)
      ;[0, 4, 7, 12].forEach((intervalle, i) => jouerNote(72 + intervalle, 0.5, 'clavier', 0.25 + i * 0.12))
    }
  }, [notes.length, morceau.id, sourdine])

  // Le vrai instrument : chaque trame du micro fait peut-être avancer.
  useEffect(() => {
    if (!auMicro || lecture !== null) return
    if (suivi.current.entendre(ecoute.hz, ecoute.volume)) avancer()
  }, [ecoute.trame, ecoute.hz, ecoute.volume, auMicro, lecture, avancer])

  const toucher = (midi: number) => {
    if (lecture !== null) return
    jouerNote(midi, 0.9, timbre, 0, la)
    const attendue = notes[suivi.current.position]
    const bonne = attendue && (morceau.instrument === 'guitare' ? attendue.midi === midi : rang(attendue.midi) === rang(midi))
    if (bonne) {
      suivi.current.avancer()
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
    minuteurs.current.push(window.setTimeout(() => setLecture(null), debut * 1000 + 200))
    setLecture(-1)
  }

  const courante = lecture ?? position
  const attendue = lecture === null && !fini ? notes[position]! : null
  const prochain = suivant(morceau)
  let rangNote = -1

  return (
    <Page titre={morceau.titre} retour="morceaux">
      <section className={`carte partition${fini ? ' terminee' : ''}`} aria-label="La partition en couleurs" data-testid="partition">
        {morceau.lignes.map((ligne, l) => (
          <div className="ligne" key={l}>
            {ligne.map((n) => {
              rangNote++
              return <Ronde key={rangNote} midi={n.midi} temps={n.temps} etat={rangNote < courante ? 'faite' : rangNote === courante ? 'active' : 'attente'} />
            })}
          </div>
        ))}
      </section>

      {fini ? (
        <section className="carte bravo" role="status" data-testid="bravo">
          <div className="pluie" aria-hidden="true">
            <Etoile taille={72} />
          </div>
          <h2>Bravo !</h2>
          <p className="etoiles" aria-label={`${etoiles ?? 1} étoile${(etoiles ?? 1) > 1 ? 's' : ''} pour ce morceau`}>
            {Array.from({ length: Math.min(etoiles ?? 1, 5) }, (_, i) => (
              <Etoile key={i} taille={32} />
            ))}
          </p>
          <div className="boutons centre">
            <button className="bouton grand" onClick={recommencer}>
              Encore !
            </button>
            {prochain && (
              <a className="bouton grand secondaire" href={lien(`morceaux/${prochain.id}`)}>
                Le suivant
              </a>
            )}
          </div>
        </section>
      ) : (
        <>
          {auMicro ? (
            <section className="carte oreille" aria-live="polite">
              <span className="onde" aria-hidden="true" />
              <p>
                <strong>J'écoute {morceau.instrument === 'guitare' ? 'la guitare' : 'le clavier'}.</strong> Joue la note entourée.
              </p>
            </section>
          ) : morceau.instrument === 'clavier' ? (
            <Clavier blanches={6} enAvant={attendue ? new Set([rang(attendue.midi)]) : undefined} onJouer={toucher} etiquette="Le clavier à l'écran" />
          ) : (
            <Cordes utiles={new Set(notes.map((n) => n.midi))} enAvant={attendue?.midi ?? null} onJouer={toucher} />
          )}

          {(ecoute.etat === 'refuse' || ecoute.etat === 'absent' || ecoute.etat === 'indisponible') && (
            <section className="carte alerte" role="alert">
              <h2>{MESSAGES_MICRO[ecoute.etat].titre}</h2>
              <p>{MESSAGES_MICRO[ecoute.etat].aide}</p>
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
        </>
      )}

      <section className="carte" aria-labelledby="t-parent">
        <h2 id="t-parent">Pour le parent</h2>
        <p>{morceau.pourLeParent}</p>
        <div className="boutons">
          {auMicro ? (
            <button className="bouton secondaire" onClick={ecoute.arreter}>
              Revenir à l'instrument à l'écran
            </button>
          ) : (
            <button className="bouton secondaire" disabled={ecoute.etat === 'demande'} onClick={() => void ecoute.demarrer()}>
              Jouer sur {morceau.instrument === 'guitare' ? 'la vraie guitare' : 'le vrai clavier'}
            </button>
          )}
        </div>
        <p className="discret">
          {auMicro
            ? 'Le micro écoute l’instrument et avance tout seul à chaque bonne note. Une fausse note ne fait rien : pas de punition.'
            : 'D’abord à l’écran pour comprendre le jeu, ensuite sur le vrai instrument : le micro écoute et avance tout seul.'}
        </p>
      </section>
    </Page>
  )
}
