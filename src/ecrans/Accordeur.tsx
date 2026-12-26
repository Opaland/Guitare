import { useEffect, useMemo, useRef, useState } from 'react'
import { useEcoute } from '../audio/micro'
import { jouerNote } from '../audio/synthe'
import { Micro } from '../composants/Micro'
import { Page } from '../composants/Page'
import { Pastille } from '../composants/Pastille'
import { CORDES, jugerCorde, positionAiguille, type Corde, type Verdict } from '../core/guitare'
import { nom } from '../core/notes'

/** Temps pendant lequel la corde doit rester juste pour être cochée. */
const TENUE_JUSTE = 600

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

  const verdict = useMemo(() => (ecoute.hz === null ? null : jugerCorde(ecoute.hz, corde)), [ecoute.hz, corde])

  useEffect(() => {
    if (!verdict) return
    setDernier(verdict)
    if (verdict.etat !== 'juste') {
      justeDepuis.current = null
      return
    }
    justeDepuis.current ??= performance.now()
    if (performance.now() - justeDepuis.current >= TENUE_JUSTE && !accordees.has(corde.numero)) {
      setAccordees(new Set([...accordees, corde.numero]))
      navigator.vibrate?.(80)
    }
  }, [verdict, corde, accordees])

  const choisir = (c: Corde) => {
    setCorde(c)
    setDernier(null)
    justeDepuis.current = null
  }
  const suivante = CORDES.find((c) => !accordees.has(c.numero) && c.numero !== corde.numero)
  const toutEstJuste = accordees.size === CORDES.length
  const affiche = verdict ?? dernier

  return (
    <Page titre="Accorder la guitare">
      <Micro
        ecoute={ecoute}
        inviter="Écouter la guitare"
        avant={
          <section className="carte">
            <h2>Pas besoin d'avoir l'oreille</h2>
            <ol>
              <li>Posez le téléphone tout près de la guitare, dans une pièce calme.</li>
              <li>Pincez une seule corde à la fois, en commençant par la plus grosse.</li>
              <li>L'écran dit « trop grave », « trop aigu » ou « juste », et quel geste faire.</li>
            </ol>
          </section>
        }
      >
        <section className="carte" aria-label="Choisir la corde">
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
              <p className="verdict-geste">{affiche.geste}</p>
            </>
          ) : (
            <>
              <p className="verdict-titre attente">Pincez la corde {corde.numero}</p>
              <p className="verdict-geste">Une seule corde, et laissez-la sonner.</p>
            </>
          )}
        </section>

        {toutEstJuste ? (
          <section className="carte reussite" role="status">
            <h2>La guitare est accordée</h2>
            <p>Les six cordes sont justes. Des cordes neuves se détendent pendant plusieurs jours : refaites un tour avant chaque séance.</p>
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
                jouerNote(corde.midi, 2, 'corde')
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
              <strong>Dans quel sens ?</strong> Tournez un quart de tour et pincez. Si l'aiguille s'éloigne du vert, tournez dans l'autre sens.
            </li>
            <li>
              <strong>« Stop ! »</strong> veut dire que la corde est trop tendue et peut casser : détendez-la avant tout.
            </li>
            <li>Tournez toujours doucement, et jamais sans regarder l'écran.</li>
          </ul>
        </section>
      </Micro>
    </Page>
  )
}
