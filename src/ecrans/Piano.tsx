import { useEffect, useMemo, useRef, useState } from 'react'
import { useEcoute } from '../audio/micro'
import { Clavier } from '../composants/Clavier'
import { Micro } from '../composants/Micro'
import { AIDE_ECOUTE } from '../core/aide'
import { Page } from '../composants/Page'
import { Pastille } from '../composants/Pastille'
import { LA_REFERENCE, NOMS, nomComplet, noteLaPlusProche, rang } from '../core/notes'
import { bilan, justesse, lire, MOT_JUSTESSE, TOUCHES_BLANCHES, type Mesure } from '../core/piano'
import { tenir, toucheEncoreTenue, type Tenue } from '../core/relache'
import { ecrireLa, laDecale, laValide } from '../core/reglages'
import { lien } from '../route'

/** Temps pendant lequel une note doit tenir pour être retenue. */
const TENUE = 350

function arrondi(cents: number): string {
  const n = Math.round(cents)
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`
}

function QuelleNote({ hz }: { hz: number | null }) {
  const [derniere, setDerniere] = useState<number | null>(null)
  useEffect(() => {
    if (hz !== null) setDerniere(hz)
  }, [hz])
  const affichee = hz ?? derniere
  if (affichee === null) {
    return (
      <section className="carte note-entendue" aria-live="polite" data-testid="note">
        <p className="consigne">Appuyez sur une touche</p>
        <p className="discret">Une seule à la fois, en la tenant une seconde.</p>
        <p className="discret">{AIDE_ECOUTE.coque}</p>
      </section>
    )
  }
  const note = noteLaPlusProche(affichee)
  const j = justesse(note.cents)
  return (
    <>
      <section className="carte note-entendue" aria-live="polite" data-testid="note" style={{ opacity: hz === null ? 0.6 : 1 }}>
        <Pastille midi={note.midi} taille={132} />
        <p className={`note-mot ${j === 'juste' ? 'juste' : 'decale'}`}>{MOT_JUSTESSE[j]}</p>
        <p className="detail">{nomComplet(note.midi)}</p>
        <details className="curieux">
          <summary>Pour les curieux</summary>
          <p>
            {affichee.toFixed(1).replace('.', ',')} Hz · {arrondi(note.cents)} centièmes de demi-ton
          </p>
        </details>
      </section>
      <Clavier enAvant={new Set([rang(note.midi)])} etiquette="La touche entendue" />
    </>
  )
}

function Controle({ hz }: { hz: number | null }) {
  const [mesures, setMesures] = useState<Mesure[]>([])
  const [doute, setDoute] = useState<number | null>(null)
  const [accordeSur, setAccordeSur] = useState<number | null>(null)
  const tenue = useRef<Tenue | null>(null)
  // La touche qu'on vient de compter : on attend qu'elle se taise, ou qu'une autre sonne.
  const attendSilence = useRef<number | null>(null)

  const etape = mesures.length
  const fini = etape >= TOUCHES_BLANCHES.length
  const demandee = fini ? null : rang(TOUCHES_BLANCHES[etape]!)

  useEffect(() => {
    if (demandee === null) return
    if (hz === null) {
      attendSilence.current = null
      tenue.current = null
      return
    }
    attendSilence.current = toucheEncoreTenue(attendSilence.current, hz)
    if (attendSilence.current !== null) return
    tenue.current = tenir(tenue.current, hz, performance.now())
    if (performance.now() - tenue.current.depuis < TENUE) return
    if (lire({ demandee, hz }).demiTons === 0) {
      setMesures((m) => [...m, { demandee, hz }])
      setDoute(null)
      attendSilence.current = rang(noteLaPlusProche(hz).midi)
      tenue.current = null
      navigator.vibrate?.(60)
    } else {
      setDoute(hz)
    }
  }, [hz, demandee])

  const retenirQuandMeme = () => {
    if (doute === null || demandee === null) return
    setMesures((m) => [...m, { demandee, hz: doute }])
    setDoute(null)
    attendSilence.current = rang(noteLaPlusProche(doute).midi)
    tenue.current = null
  }
  const recommencer = () => {
    setMesures([])
    setDoute(null)
    setAccordeSur(null)
    attendSilence.current = hz === null ? null : rang(noteLaPlusProche(hz).midi)
  }

  const resultat = useMemo(() => (fini ? bilan(mesures) : null), [fini, mesures])
  const laDuClavier = resultat ? laDecale(resultat.moyenne) : LA_REFERENCE

  // Un nouveau contrôle remplace l'ancien : si le clavier n'est plus « décalé »,
  // la guitare ne reste pas accordée sur une vieille mesure (revue du lot 2).
  useEffect(() => {
    if (resultat && resultat.diagnostic !== 'decale') ecrireLa(LA_REFERENCE)
  }, [resultat])

  return (
    <>
      <section className="carte" aria-label="Avancement du contrôle">
        <ol className="etapes">
          {TOUCHES_BLANCHES.map((m, i) => {
            const mesure = mesures[i]
            const l = mesure ? lire(mesure) : null
            return (
              <li key={m} aria-label={`${NOMS[rang(m)]} : ${l ? (l.demiTons === 0 ? MOT_JUSTESSE[justesse(l.cents)] : `sonne ${l.nomEntendu}`) : 'à contrôler'}`}>
                <Pastille midi={m} taille={40} etat={i === etape ? 'active' : mesure ? undefined : 'faite'} />
                <span>{l ? (l.demiTons === 0 ? arrondi(l.cents) : l.nomEntendu) : '·'}</span>
              </li>
            )
          })}
        </ol>
      </section>

      {!fini && demandee !== null && (
        <>
          {/* Le clavier d'abord : « la touche entourée » doit se voir avec la consigne (revue du lot 9a). */}
          <Clavier blanches={7} enAvant={new Set([demandee])} etiquette="La touche à appuyer" />
          <section className="carte" aria-live="polite" data-testid="consigne">
            <p className="consigne">
              Appuyez sur le {NOMS[demandee]} et tenez-le une seconde
            </p>
            {doute !== null && (
              <>
                <p>
                  J'entends un <strong>{noteLaPlusProche(doute).nom}</strong>. Si vous êtes sûr d'appuyer sur la touche entourée à l'écran, dites-le :
                  c'est peut-être le clavier qui est décalé.
                </p>
                <div className="boutons">
                  <button className="bouton secondaire" onClick={retenirQuandMeme}>
                    Oui, c'est bien cette touche
                  </button>
                </div>
              </>
            )}
          </section>
          <p className="discret centre-texte">Le Do est la touche blanche à gauche d'un groupe de deux touches noires.</p>
        </>
      )}

      {resultat && (
        <section className={`carte ${resultat.diagnostic === 'juste' ? 'reussite' : 'alerte'}`} role="status" data-testid="bilan">
          <h2>{resultat.titre}</h2>
          <p>{resultat.explication}</p>
          <div className="boutons">
            {resultat.diagnostic === 'decale' && laValide(laDuClavier) && accordeSur === null && (
              <button
                className="bouton"
                onClick={() => {
                  ecrireLa(laDuClavier)
                  setAccordeSur(laDuClavier)
                }}
              >
                Accorder la guitare sur ce clavier
              </button>
            )}
            {accordeSur !== null && (
              <a className="bouton" href={lien('guitare')}>
                C'est noté : accorder la guitare
              </a>
            )}
            <button className="bouton secondaire" onClick={recommencer}>
              Recommencer
            </button>
          </div>
        </section>
      )}
    </>
  )
}

export function Piano({ mode }: { mode: 'note' | 'controle' }) {
  const ecoute = useEcoute({ hzMin: 60, hzMax: 2200 })
  return (
    <Page titre="Vérifier le piano">
      <nav className="onglets" aria-label="Deux façons de vérifier">
        <a className="onglet" href={lien('piano')} aria-current={mode === 'note' ? 'page' : undefined}>
          Quelle note je joue ?
        </a>
        <a className="onglet" href={lien('piano/controle')} aria-current={mode === 'controle' ? 'page' : undefined}>
          Contrôler le clavier
        </a>
      </nav>
      <Micro
        ecoute={ecoute}
        inviter="Écouter le clavier"
        avant={
          <section className="carte">
            <h2>{mode === 'note' ? 'Savoir quelle note sonne' : 'Sept touches, une minute'}</h2>
            <p>
              {mode === 'note'
                ? 'Appuyez sur n’importe quelle touche : l’écran affiche son nom, sa couleur de gommette, et si elle est juste.'
                : 'L’écran vous demande les sept touches blanches, de Do à Si, puis vous dit si le clavier est juste, décalé, ou réglé sur « Transpose ».'}
            </p>
            <p className="discret">Montez le volume du clavier à moitié et posez le téléphone devant le haut-parleur.</p>
          </section>
        }
      >
        {mode === 'note' ? <QuelleNote hz={ecoute.hz} /> : <Controle hz={ecoute.hz} />}
      </Micro>
    </Page>
  )
}
