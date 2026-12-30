import { useEffect, useMemo, useRef, useState, type Dispatch, type MutableRefObject, type SetStateAction } from 'react'
import { useEcoute } from '../audio/micro'
import { Clavier } from '../composants/Clavier'
import { ecrireControle } from '../core/essai'
import { Micro } from '../composants/Micro'
import { montrerLeResultat } from '../composants/montrerLeResultat'
import { AIDE_ECOUTE } from '../core/aide'
import { Page } from '../composants/Page'
import { Pastille } from '../composants/Pastille'
import { LA_REFERENCE, NOMS, nomComplet, noteLaPlusProche, rang, reperesCourants } from '../core/notes'
import { bilan, justesse, lire, motAuMicro, signeDe, GESTE_TOUCHE_FAUSSE, MOT_JUSTESSE, SIGNES, TOUCHES_BLANCHES, type Mesure } from '../core/piano'
import { apprendreClavier, ficheDeMesures, MOT_REFUS, MOT_REFUS_SANS_SUITE, PLAGE_CLAVIER, reconnaitreTouche } from '../core/instruments'
import { tenir, toucheEncoreTenue, type Tenue } from '../core/relache'
import { ecrireClavier, ecrireLa, laDecale, laValide, lireClavier, lireGuitareJouet } from '../core/reglages'
import { useSuite } from '../focus'
import { lien, useIci, useOrigine } from '../route'

/** Temps pendant lequel une note doit tenir pour être retenue. */
const TENUE = 350

function arrondi(cents: number): string {
  const n = Math.round(cents)
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`
}

function QuelleNote({ hz }: { hz: number | null }) {
  const origine = useOrigine()
  const suite = useSuite()
  const [derniere, setDerniere] = useState<number | null>(null)
  const profil = useMemo(lireClavier, [])
  useEffect(() => {
    if (hz !== null) setDerniere(hz)
  }, [hz])
  const affichee = hz ?? derniere
  if (affichee === null) {
    return (
      // Un fragment, comme plus bas : la zone reste la même quand la note arrive. Elle garde le focus, et elle l'annonce (#158).
      <>
        <section className="carte note-entendue" aria-live="polite" data-testid="note" ref={suite} aria-labelledby="t-appuyez">
          <p className="consigne" id="t-appuyez">
            Appuyez sur une touche
          </p>
          <p className="discret">Une seule à la fois, en la tenant une seconde.</p>
          <p className="discret">{AIDE_ECOUTE.coque}</p>
        </section>
      </>
    )
  }
  // Un clavier appris tel qu'il est n'est plus jugé « trop haut » : on dit quelle touche c'est (revue de Tonton Marc).
  const touche = profil ? reconnaitreTouche(profil, affichee) : null
  if (profil) {
    return (
      <>
        <section className="carte note-entendue" aria-live="polite" data-testid="note" style={{ opacity: hz === null ? 0.6 : 1 }}>
          {touche !== null && <Pastille midi={60 + touche} taille={132} />}
          <p className={`note-mot ${touche !== null ? 'juste' : 'decale'}`}>{touche !== null ? `La touche ${NOMS[touche]} de votre clavier` : 'Aucune touche de votre clavier'}</p>
          {touche === null && <p>Appuyez sur une touche blanche, une seule, et tenez-la. Si rien n'est reconnu, refaites le contrôle.</p>}
          <details className="curieux">
            <summary>Pour les curieux</summary>
            <p>{affichee.toFixed(1).replace('.', ',')} Hz</p>
          </details>
          <p className="discret">
            Ce clavier a été appris tel qu'il est : je reconnais ses touches, je ne juge plus sa justesse.{' '}
            <a href={lien('piano/controle', origine)}>Refaire le contrôle</a>
          </p>
        </section>
        {touche !== null && <Clavier enAvant={new Set([60 + touche])} etiquette="La touche entendue" />}
      </>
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
      <Clavier enAvant={new Set([note.midi])} etiquette="La touche entendue" />
      {/* Sous le clavier : la touche entendue reste à l'écran et ne saute pas (relecture du lot 20). */}
      <div aria-live="polite">
        {j !== 'juste' && (
          <section className="carte" data-testid="geste">
            <p>{GESTE_TOUCHE_FAUSSE}</p>
            <a className="bouton secondaire" href={lien('piano/controle', origine)}>
              Contrôler le clavier
            </a>
          </section>
        )}
      </div>
    </>
  )
}

/** Le doute vient à l'écran avec ce qu'il met en doute : la touche demandée et la consigne, déjà passées au-dessus en gros texte (#173). */
function montrerLeDoute(doute: HTMLElement | null): void {
  if (!doute) return
  for (const vu of ['.clavier .en-avant', '.consigne-controle .consigne']) document.querySelector(vu)?.scrollIntoView({ block: 'nearest' })
  montrerLeResultat(doute)
}

interface Suivie {
  mesures: Mesure[]
  setMesures: Dispatch<SetStateAction<Mesure[]>>
  /** La touche qu'on vient de compter : on attend qu'elle se taise, ou qu'une autre sonne. */
  attendSilence: MutableRefObject<number | null>
}

function Controle({ hz, mesures, setMesures, attendSilence }: { hz: number | null } & Suivie) {
  const ici = useIci()
  const suite = useSuite()
  const [doute, setDoute] = useState<number | null>(null)
  const [accordeSur, setAccordeSur] = useState<number | null>(null)
  // « Appris » veut dire : CES mesures-ci sont enregistrées — pas « un profil existe » (relecture adverse du lot 11).
  const [appris, setAppris] = useState(false)
  const [ancien, setAncien] = useState(() => lireClavier() !== null)
  const [echec, setEchec] = useState(false)
  const [echecLa, setEchecLa] = useState(false)
  const [copie, setCopie] = useState<'oui' | 'non' | null>(null)
  const tenue = useRef<Tenue | null>(null)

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
  }, [hz, demandee, setMesures, attendSilence])

  const retenirQuandMeme = () => {
    if (doute === null || demandee === null) return
    setMesures((m) => [...m, { demandee, hz: doute }])
    setDoute(null)
    attendSilence.current = rang(noteLaPlusProche(doute).midi)
    tenue.current = null
  }
  // Une touche comptée à tort se refait : la précédente seulement, ou tout depuis le Do.
  const dernierRetour = useRef(0)
  const [effacer, setEffacer] = useState(false)
  const revenir = () => {
    // Un double toucher ne retire qu'une touche.
    if (performance.now() - dernierRetour.current < 500) return
    dernierRetour.current = performance.now()
    setEffacer(false)
    setMesures((m) => m.slice(0, -1))
    setDoute(null)
    tenue.current = null
    attendSilence.current = hz === null ? null : rang(noteLaPlusProche(hz).midi)
  }
  const recommencer = () => {
    setEffacer(false)
    setMesures([])
    setDoute(null)
    setAccordeSur(null)
    setCopie(null)
    setAppris(false)
    setAncien(lireClavier() !== null)
    setEchec(false)
    setEchecLa(false)
    attendSilence.current = hz === null ? null : rang(noteLaPlusProche(hz).midi)
  }

  const resultat = useMemo(() => (fini ? bilan(mesures, undefined, lireGuitareJouet()) : null), [fini, mesures])
  const laDuClavier = resultat ? laDecale(resultat.moyenne) : LA_REFERENCE

  // Un nouveau contrôle remplace l'ancien : la guitare ne reste pas accordée sur une vieille
  // mesure (revue du lot 2), même si le clavier est encore « décalé » — le bouton écrit la nouvelle.
  useEffect(() => {
    if (!resultat) return
    ecrireLa(LA_REFERENCE)
    // Gardé pour le compte rendu de l'essai en famille.
    ecrireControle(mesures)
  }, [resultat, mesures])

  // Un clavier qui ne se règle pas (transposé, inégal), ou si décalé que les morceaux le suivraient mal (#138), peut être appris tel qu'il est.
  const aApprendre = resultat !== null && (resultat.diagnostic === 'transpose' || resultat.diagnostic === 'inegal' || !resultat.auMicro)
  const apprentissage = useMemo(() => (aApprendre ? apprendreClavier(mesures) : null), [aApprendre, mesures])
  // La guitare accordée sur ce clavier, les morceaux écoutent à la même hauteur — sauf si un ancien clavier est encore en mémoire.
  const auMicro = resultat !== null && (accordeSur !== null && !ancien ? bilan(mesures, accordeSur)! : resultat).auMicro
  const profil = apprentissage && 'profil' in apprentissage ? apprentissage.profil : null
  const refus = apprentissage && 'refus' in apprentissage ? apprentissage.refus : null
  const proposer = profil !== null && !appris && (resultat?.diagnostic !== 'decale' || !auMicro)
  // Un clavier contrôlé juste (ou seulement un peu décalé) n'a plus besoin de l'ancien apprentissage.
  useEffect(() => {
    if (resultat && !aApprendre) {
      ecrireClavier(null)
      setAppris(false)
      setAncien(false)
    }
  }, [resultat, aApprendre])
  const lectures = mesures.map((m) => lire(m)).filter((l) => l.demiTons === 0)
  const legende = SIGNES.filter((s) => lectures.some((l) => signeDe(l.cents) === s))
  const fiche = fini ? ficheDeMesures(mesures) : ''
  const copier = () => {
    const presse = navigator.clipboard
    if (!presse) return setCopie('non')
    presse.writeText(fiche).then(
      () => setCopie('oui'),
      () => setCopie('non'),
    )
  }

  return (
    <>
      <section className="carte" aria-label="Avancement du contrôle">
        <ol className="etapes">
          {TOUCHES_BLANCHES.map((m, i) => {
            const mesure = mesures[i]
            const l = mesure ? lire(mesure) : null
            return (
              <li key={m} aria-label={`${NOMS[rang(m)]} : ${l ? (l.demiTons === 0 ? signeDe(l.cents).mot : `sonne ${l.nomEntendu}`) : 'à contrôler'}`}>
                <Pastille midi={m} taille={40} etat={i === etape ? 'active' : mesure ? undefined : 'faite'} />
                <span className={l && l.demiTons !== 0 ? 'autre-note' : undefined} aria-hidden="true">{l ? (l.demiTons === 0 ? signeDe(l.cents).signe : l.nomEntendu) : '·'}</span>
              </li>
            )
          })}
        </ol>
        {legende.length > 0 && (
          <p className="legende" data-testid="legende" aria-hidden="true">
            {legende.map((s) => (
              <span key={s.signe}>
                {s.signe} {s.mot}
              </span>
            ))}
          </p>
        )}
      </section>

      {!fini && demandee !== null && (
        <>
          {/* Le clavier d'abord : « la touche entourée » doit se voir avec la consigne (revue du lot 9a). */}
          <Clavier blanches={7} enAvant={new Set([60 + demandee])} etiquette="La touche à appuyer" />
          <section className="carte consigne-controle" aria-live="polite" data-testid="consigne">
            <p className="consigne" ref={suite}>
              Appuyez sur le {NOMS[demandee]} et tenez-le une seconde
            </p>
            {etape > 0 && (
              <div className="boutons compacts">
                {effacer ? (
                  // « Non » prend la place de « Recommencer » : le second toucher d'un doigt pressé n'efface rien (#107).
                  <>
                    <button className="bouton secondaire" onClick={recommencer}>
                      Oui, tout effacer
                    </button>
                    <button className="bouton secondaire" onClick={() => setEffacer(false)}>
                      Non, garder
                    </button>
                  </>
                ) : (
                  <>
                    <button className="bouton secondaire" onClick={revenir}>
                      Revenir à la touche d’avant
                    </button>
                    <button className="bouton secondaire" onClick={() => setEffacer(true)}>
                      Recommencer au Do
                    </button>
                  </>
                )}
              </div>
            )}
            {doute !== null && (
              <div className="doute" ref={montrerLeDoute}>
                <p>
                  J'entends un <strong>{noteLaPlusProche(doute).nom}</strong>. Si vous êtes sûr d'appuyer sur la touche entourée à l'écran, dites-le :
                  c'est peut-être le clavier qui est décalé.
                </p>
                <div className="boutons compacts">
                  <button className="bouton secondaire" onClick={retenirQuandMeme}>
                    Oui, c'est bien cette touche
                  </button>
                </div>
              </div>
            )}
          </section>
          <p className="discret centre-texte">Le Do est la touche blanche à gauche d'un groupe de deux touches noires.</p>
        </>
      )}

      {resultat && (
        <section className={`carte ${resultat.diagnostic === 'juste' && resultat.auMicro ? 'reussite' : 'alerte'} bilan`} role="status" data-testid="bilan" ref={montrerLeResultat}>
          <h2 ref={suite}>{resultat.titre}</h2>
          {/* Deux touches qui sonnent pareil : recommencer n'y changerait rien, le refus plus bas dit la suite. */}
          {refus !== 'confondues' && <p>{resultat.explication}</p>}
          {/* Juste, rien de nouveau ; refusé ou appris, la phrase d'après le dit déjà. */}
          {!appris && refus === null && (resultat.diagnostic !== 'juste' || !auMicro) && (
            <p data-testid="au-micro">{motAuMicro({ diagnostic: resultat.diagnostic, auMicro })}</p>
          )}
          <div className="boutons">
            {resultat.diagnostic === 'decale' && !lireGuitareJouet() && laValide(laDuClavier) && accordeSur === null && (
              <button
                className="bouton"
                onClick={() => {
                  setEchecLa(!ecrireLa(laDuClavier))
                  setAccordeSur(laDuClavier)
                }}
              >
                Accorder la guitare sur ce clavier
              </button>
            )}
            {accordeSur !== null && (
              <a className="bouton" href={lien('guitare', ici)} ref={suite}>
                C'est noté : accorder la guitare
              </a>
            )}
            {proposer && (
              <button
                className="bouton"
                onClick={() => {
                  // Stockage refusé (navigation privée) : appris pour cette fois, et on le dit.
                  setEchec(!ecrireClavier(profil))
                  setAppris(true)
                  setAncien(false)
                }}
              >
                {ancien ? 'Apprendre ce clavier à la place de l’ancien' : "Apprendre ce clavier tel qu'il est"}
              </button>
            )}
            <button className="bouton secondaire" onClick={revenir}>
              Revenir à la touche d’avant
            </button>
            <button className="bouton secondaire" onClick={recommencer}>
              Recommencer
            </button>
          </div>
          {proposer && (
            <p>
              Si ce clavier ne se règle pas (un piano-jouet, par exemple) et que vous avez bien appuyé sur les sept touches montrées,
              l'application peut l'apprendre : dans les morceaux, elle reconnaîtra alors chaque touche au son qu'elle fait vraiment.
            </p>
          )}
          {refus !== null && (
            <p data-testid="refus-clavier">
              {!resultat.auMicro ? MOT_REFUS[refus] : ancien ? MOT_REFUS_SANS_SUITE.ancien : `${MOT_REFUS_SANS_SUITE.suivi} ${motAuMicro(resultat)}`}
            </p>
          )}
          {aApprendre && ancien && !appris && (
            <p data-testid="ancien-clavier">
              Un clavier appris plus tôt est toujours en mémoire : tant que vous n'apprenez pas celui-ci, les morceaux reconnaissent l'ancien.{' '}
              <button
                className="lien"
                onClick={() => {
                  ecrireClavier(null)
                  setAncien(false)
                }}
              >
                Oublier l'ancien clavier
              </button>
            </p>
          )}
          {echecLa && (
            <p role="alert">Ce navigateur refuse de garder ce réglage en mémoire (navigation privée ?) : accordez la guitare maintenant, sans fermer l'application.</p>
          )}
          {aApprendre && appris && (
            <div data-testid="clavier-appris">
              <p ref={suite}>
                <strong>C'est noté : ce clavier est appris tel qu'il est.</strong> Dans les morceaux, « Jouer sur le vrai clavier » reconnaît
                maintenant ses touches.
                {/* Accordée sur ce clavier, l'application joue à sa hauteur, et la guitare aussi. */}
                {accordeSur === null && (
                  <>
                    {' '}
                    Ce que l'application joue elle-même (« Écouter », les touches à l'écran) reste aux notes justes : cela ne sonnera pas tout à
                    fait comme votre clavier{resultat.diagnostic === 'inegal' || resultat.diagnostic === 'transpose' ? ', et il ne pourra pas jouer juste avec la guitare.' : '.'}
                  </>
                )}
              </p>
              <div className="boutons">
                <a className="bouton" href={lien('morceaux', ici)}>
                  Voir les morceaux
                </a>
                <button
                  className="bouton secondaire"
                  onClick={() => {
                    ecrireClavier(null)
                    setAppris(false)
                  }}
                >
                  Oublier ce clavier
                </button>
              </div>
            </div>
          )}
          {echec && appris && (
            <p role="alert">Ce navigateur refuse de garder le clavier en mémoire (navigation privée ?) : il faudra refaire le contrôle à la prochaine ouverture.</p>
          )}
          <details className="fiche-mesures">
            <summary>Les sept mesures, à copier</summary>
            <pre data-testid="fiche">{fiche}</pre>
            <p className="discret">Rien n'est envoyé : c'est vous qui copiez ces lignes, pour les montrer à quelqu'un qui s'y connaît.</p>
            <div className="boutons">
              <button className="bouton secondaire" onClick={copier}>
                Copier les mesures
              </button>
            </div>
            <p role="status">{copie === 'oui' ? 'Copié.' : copie === 'non' ? 'La copie n’a pas marché : sélectionnez les lignes à la main.' : ''}</p>
          </details>
        </section>
      )}
    </>
  )
}

export function Piano({ mode }: { mode: 'note' | 'controle' }) {
  const origine = useOrigine()
  const ici = useIci()
  const ecoute = useEcoute(PLAGE_CLAVIER)
  const suite = useSuite()
  // Gardées ici, pas dans le contrôle : une notification ou un écran verrouillé coupe le micro,
  // et ne doit pas faire perdre les touches déjà faites (audit du 27/12).
  const [mesures, setMesures] = useState<Mesure[]>([])
  const attendSilence = useRef<number | null>(null)
  useEffect(() => () => setMesures([]), [mode])
  const reste = TOUCHES_BLANCHES.length - mesures.length
  // Au bilan, plus rien à écouter, et plus de bouton pour arrêter : le micro est rendu (#103, règle 5).
  const { arreter } = ecoute
  const auBilan = mode === 'controle' && reste <= 0
  useEffect(() => {
    if (auBilan) arreter()
  }, [auBilan, arreter])
  const controle = <Controle hz={ecoute.hz} mesures={mesures} setMesures={setMesures} attendSilence={attendSilence} />
  return (
    <Page titre="Vérifier le piano" precision={mode === 'note' ? 'Quelle note je joue\u00a0?' : 'Contrôler le clavier'} retour="instruments">
      <nav className="onglets" aria-label="Deux façons de vérifier">
        <a className="onglet" href={lien('piano', origine)} aria-current={mode === 'note' ? 'page' : undefined}>
          Quelle note je joue&nbsp;?
        </a>
        <a className="onglet" href={lien('piano/controle', origine)} aria-current={mode === 'controle' ? 'page' : undefined}>
          Contrôler le clavier
        </a>
      </nav>
      {/* Le bilan ne dépend plus du micro : il reste à l'écran quoi qu'il arrive. */}
      {auBilan ? (
        controle
      ) : (
        <Micro
          ecoute={ecoute}
          inviter={mode === 'controle' && mesures.length > 0 ? 'Reprendre le contrôle' : 'Écouter le clavier'}
          avant={
            <section className="carte">
              <h2 ref={suite}>{mode === 'note' ? 'Savoir quelle note sonne' : mesures.length === 0 ? 'Sept touches, une minute' : `Encore ${reste} touche${reste > 1 ? 's' : ''} : on reprend où vous en étiez`}</h2>
              <p>
                {mode === 'note'
                  ? 'Appuyez sur n’importe quelle touche : l’écran affiche son nom, son repère de couleur, et si elle est juste.'
                  : 'L’écran vous demande les sept touches blanches, de Do à Si, puis vous dit si le clavier est juste, décalé, ou décalé d’une touche (un réglage « Transpose », ou un piano-jouet).'}
              </p>
              <p className="discret">Montez le volume du clavier à moitié et posez le téléphone devant le haut-parleur.</p>
              <p className="discret">
                {reperesCourants() === 'piano' ? (
                  <>
                    L'écran montre les ronds et les lapins de votre piano. Ce n'est pas le vôtre ? <a href={lien('parents/gommettes', ici)}>Changez de repères</a>.
                  </>
                ) : (
                  <>
                    Votre piano porte déjà des pastilles de couleur ? <a href={lien('parents/gommettes', ici)}>Montrez-les à l'application</a>, inutile
                    de coller par-dessus.
                  </>
                )}
              </p>
            </section>
          }
        >
          {mode === 'note' ? <QuelleNote hz={ecoute.hz} /> : controle}
        </Micro>
      )}
    </Page>
  )
}
