import { useEffect, useMemo, useRef, useState } from 'react'
import { useEcoute } from '../audio/micro'
import { jouerNote } from '../audio/synthe'
import { Micro, surAppareilApple } from '../composants/Micro'
import { AIDE_ECOUTE } from '../core/aide'
import { Page } from '../composants/Page'
import { Pastille } from '../composants/Pastille'
import { CORDES, CORDES_NEUVES, jugerCorde, positionAiguille, type Corde, type Verdict } from '../core/guitare'
import { LA_REFERENCE, nom } from '../core/notes'
import { ecrireLa, lireLa } from '../core/reglages'

/** Temps pendant lequel un verdict doit tenir pour cocher ou décocher la corde. */
const TENUE = 600
/** Temps sans danger (ms) avant qu'une nouvelle salve de vibrations ait un sens. */
const REPIT_VIBRATION = 3000

const CLASSE: Record<Verdict['etat'], string> = {
  juste: 'juste',
  'presque-grave': 'presque',
  'presque-aigu': 'presque',
  'trop-grave': 'loin',
  'trop-aigu': 'loin',
  danger: 'danger',
  'autre-corde': 'loin',
}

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

export function Accordeur() {
  const ecoute = useEcoute({ hzMin: 55, hzMax: 700 })
  const [corde, setCorde] = useState<Corde>(CORDES[0]!)
  const [accordees, setAccordees] = useState<ReadonlySet<number>>(new Set())
  const [dernier, setDernier] = useState<Verdict | null>(null)
  const justeDepuis = useRef<number | null>(null)
  const fauxDepuis = useRef<number | null>(null)
  const dernierDanger = useRef(-Infinity)
  const [la, setLa] = useState(lireLa)

  const verdict = useMemo(() => (ecoute.hz === null ? null : jugerCorde(ecoute.hz, corde, la)), [ecoute.hz, corde, la])

  useEffect(() => {
    if (!verdict) {
      // Un silence remet les compteurs à zéro : la tenue doit être continue (revue du lot 2).
      justeDepuis.current = null
      fauxDepuis.current = null
      return
    }
    setDernier(verdict)
    // « Stop ! » se sent aussi : on regarde la mécanique en tournant, pas l'écran (revue globale, G1).
    // Une seule salve à l'entrée dans le danger : le micro qui hésite entre la note et son octave
    // ne la relance pas. L'iPhone ne vibre pas depuis le web.
    const maintenant = performance.now()
    if (verdict.etat === 'danger') {
      if (maintenant - dernierDanger.current > REPIT_VIBRATION) navigator.vibrate?.([200, 100, 200, 100, 200])
      dernierDanger.current = maintenant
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
    if (verdict.entendue) return
    fauxDepuis.current ??= maintenant
    if (maintenant - fauxDepuis.current >= TENUE && accordees.has(corde.numero)) {
      setAccordees(new Set([...accordees].filter((n) => n !== corde.numero)))
    }
  }, [verdict, corde, accordees])

  const choisir = (c: Corde) => {
    setCorde(c)
    setDernier(null)
    justeDepuis.current = null
    fauxDepuis.current = null
    dernierDanger.current = -Infinity
  }
  const suivante = CORDES.find((c) => !accordees.has(c.numero) && c.numero !== corde.numero)
  const toutEstJuste = accordees.size === CORDES.length
  const affiche = verdict ?? dernier

  return (
    <Page titre="Accorder la guitare">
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
            <h2>Pas besoin d'avoir l'oreille</h2>
            <ol>
              <li>Posez le téléphone tout près de la guitare, dans une pièce calme.</li>
              <li>Touchez à l'écran la corde que vous allez pincer, puis pincez-la, seule. Commencez par la plus grosse.</li>
              <li>L'écran dit « trop grave », « trop aigu » ou « juste », et quel geste faire.</li>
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

        <section className={`carte verdict ${affiche ? CLASSE[affiche.etat] : ''}`} aria-live="polite" data-testid="verdict">
          <Cadran verdict={affiche} fige={!verdict} />
          {affiche ? (
            <>
              <p className="verdict-titre">{affiche.titre}</p>
              {/* Avant le geste : sur un petit téléphone, le texte le poussait sous l'écran (revue du lot 7, C1). */}
              {affiche.entendue && (
                <div className="boutons centre">
                  <button className="bouton secondaire" onClick={() => choisir(affiche.entendue!)}>
                    C'est la corde {affiche.entendue.numero} que je pince
                  </button>
                </div>
              )}
              <p className="verdict-geste">{affiche.geste}</p>
            </>
          ) : (
            <>
              <p className="verdict-titre attente">Pincez la corde {corde.numero}</p>
              <p className="verdict-geste">Une seule corde, et laissez-la sonner. Pour une autre corde, touchez-la d'abord ci-dessus.</p>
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
            {accordees.has(corde.numero) && suivante && (
              <button className="bouton" onClick={() => choisir(suivante)}>
                Corde suivante : {suivante.numero} ({nom(suivante.midi)})
              </button>
            )}
            <button
              className="bouton secondaire"
              onClick={() => {
                ecoute.sourdine(2200)
                jouerNote(corde.midi, 2, 'corde', 0, la)
              }}
            >
              Écouter la note juste
            </button>
          </div>
        )}

        <section className="carte">
          <h2>Si vous êtes perdu</h2>
          <ul>
            <li>
              <strong>Quelle mécanique tourner ?</strong> Suivez la corde avec le doigt jusqu'à la tête de la guitare : elle s'enroule sur une
              seule mécanique.
            </li>
            <li>
              <strong>Dans quel sens ?</strong> Tournez un quart de tour et pincez. Si l'aiguille s'éloigne du vert, ou si le nombre de
              demi-tons augmente, tournez dans l'autre sens.
            </li>
            <li>
              <strong>Rien ne bouge ?</strong> Si l'écran affiche la même chose après un quart de tour, arrêtez : vous tournez la mécanique
              d'une autre corde.
            </li>
            <li>
              <strong>« Stop ! »</strong> veut dire que la corde est trop tendue et peut casser : détendez-la avant tout.
            </li>
            <li>Tournez toujours doucement, et jamais sans regarder l'écran.</li>
            <li>{AIDE_ECOUTE.coque}</li>
            {surAppareilApple() && <li>{AIDE_ECOUTE.silence}</li>}
          </ul>
        </section>
      </Micro>
    </Page>
  )
}
