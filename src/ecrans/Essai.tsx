import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { version } from '../../package.json'
import { estPanne, MESSAGES_MICRO, useEcoute } from '../audio/micro'
import { Micro } from '../composants/Micro'
import { montrerLeResultat } from '../composants/montrerLeResultat'
import { finDeSeance, Page, partirEnEssai } from '../composants/Page'
import { aConfirmer, CHAMPS_ESSAI, compteRendu, direCorde, ecrireEssai, effacerControle, ESSAI_VIDE, essaiCommence, lireControle, lireEssai, MesureDeCorde, peutEtreTropTendue, QUESTIONS_ESSAI, type Essai as EssaiFait, type EtatMesure, type MesureCorde, type QuestionEssai } from '../core/essai'
import { CORDES, PLAGE_GUITARE } from '../core/guitare'
import { attributionCourante, reperesCourants } from '../core/notes'
import { bilan } from '../core/piano'
import { lireClavier, lireGuitareJouet, lireLa } from '../core/reglages'
import { useSuite } from '../focus'
import { lien } from '../route'

/** La confirmation prend la place du bouton touché : le second toucher d'un doigt pressé ne vaut pas « oui » (#107). */
const DELAI_DE_CONFIRMATION = 700

type Changer = (suite: (e: EssaiFait) => EssaiFait) => void

const DIT_ETAT: Record<EtatMesure, string> = {
  attente: 'J’attends la corde…',
  ecoute: 'Je l’entends : laissez-la sonner.',
  silence: 'Posez la main sur les cordes pour les faire taire. S’il y a du bruit autour, éloignez-vous.',
}

/** Les cordes, une par une, sans rien tendre. */
function Cordes({ essai, changer }: { essai: EssaiFait; changer: Changer }) {
  const ecoute = useEcoute(PLAGE_GUITARE)
  const suite = useSuite()
  const [mesure] = useState(() => new MesureDeCorde())
  const [etatMesure, setEtatMesure] = useState<EtatMesure>('attente')
  /** Un son si loin de cette corde qu'on demande avant de le garder. */
  const [doute, setDoute] = useState<MesureCorde | null>(null)
  const etape = essai.cordes.length
  const corde = CORDES[etape]
  const { hz, niveau, trame, etat, arreter } = ecoute
  /**
   * Ce que l'écran demande. Quand cela change (une corde notée, par le doigt ou par le micro, une question posée),
   * le second toucher d'un doigt pressé ne vaut pas pour la suite : il noterait une corde jamais pincée.
   */
  const demande = `${etat} ${etape} ${doute !== null}`
  const [demandeVue, setDemandeVue] = useState<string | null>(null)
  useEffect(() => {
    const minuteur = window.setTimeout(() => setDemandeVue(demande), DELAI_DE_CONFIRMATION)
    return () => window.clearTimeout(minuteur)
  }, [demande])
  const tropTot = demandeVue !== demande
  /** Un bouton qui note, ou qui efface une mesure : sourd tant que le parent n'a pas pu lire. */
  const auCalme = (geste: () => void) => ({ 'aria-disabled': tropTot || undefined, onClick: () => { if (!tropTot) geste() } })
  const carte = useRef<HTMLElement>(null)
  // L'écoute lancée, la carte monte en haut de l'écran : la consigne, l'état et la dernière mesure s'y voient ensemble (règle 4).
  useLayoutEffect(() => {
    if (etat !== 'ecoute' || !carte.current) return
    // Texte agrandi, téléphone couché : la carte remplit l'écran, et la mesure viendra encore dessous. On part alors de la
    // corde à pincer ; ce qui la précède vient d'être lu, juste au-dessus du bouton touché (lot 53).
    const longue = carte.current.offsetHeight > window.innerHeight * 0.8
    ;((longue && carte.current.querySelector('.consigne')) || carte.current).scrollIntoView({ block: 'start' })
  }, [etat])
  // Une corde de plus : la corde à pincer et l'alerte de celle qu'on vient de mesurer viennent à l'écran. Si elles n'y tiennent pas ensemble, l'alerte prime (règle 4, #173).
  const etapeVue = useRef(etape)
  useLayoutEffect(() => {
    const mesuree = etape > etapeVue.current
    etapeVue.current = etape
    if (!mesuree) return
    carte.current?.querySelector('.consigne')?.scrollIntoView({ block: 'nearest' })
    montrerLeResultat(carte.current?.querySelector<HTMLElement>('li:first-child:has(> [role="alert"])') ?? null)
  }, [etape])
  const noter = (m: MesureCorde) => {
    setDoute(null)
    navigator.vibrate?.(60)
    changer((e) => ({ ...e, cordes: [...e.cordes, m] }))
  }
  const entendre = useRef<() => void>(() => undefined)
  entendre.current = () => {
    if (!corde || doute) return
    const m = mesure.entendre(hz, niveau)
    setEtatMesure(mesure.etat)
    if (m === null) return
    if (aConfirmer(corde, m)) setDoute(m)
    else noter(m)
  }
  useEffect(() => {
    if (etat === 'ecoute') entendre.current()
  }, [trame, etat])
  // Micro coupé en pleine corde (arrêt, écran verrouillé) : ce début de son ne vaut plus rien (relecture du lot 18).
  useEffect(() => {
    if (etat !== 'ecoute') mesure.suivante()
  }, [etat, mesure])
  // Les six cordes faites, le micro n'a plus rien à écouter (règle 5).
  useEffect(() => {
    if (etape >= CORDES.length) arreter()
  }, [etape, arreter])
  // Un micro refusé est justement ce que l'essai cherche à savoir.
  const panne = estPanne(etat) ? MESSAGES_MICRO[etat].titre : null
  useEffect(() => {
    if (panne) changer((e) => ({ ...e, panne }))
    else if (etat === 'ecoute') changer((e) => (e.panne === undefined ? e : { ...e, panne: undefined }))
  }, [panne, etat, changer])

  return (
    <section ref={carte} className="carte cordes-essai" aria-labelledby="t-cordes">
      <h2 id="t-cordes" ref={suite}>1. Les six cordes, telles qu'elles sont</h2>
      <p>
        <strong>Ne tournez aucune mécanique.</strong> On ne cherche pas à accorder : on regarde ce que cette guitare donne aujourd'hui.
      </p>
      {corde && (
        <Micro ecoute={ecoute} inviter={etape === 0 ? 'Mesurer les cordes' : 'Continuer les cordes'}>
          {doute ? (
            <div role="alert">
              <p ref={suite}>
                <strong>
                  Était-ce bien la corde {corde.numero} ({corde.repere}) ?
                </strong>{' '}
                J'ai entendu : {direCorde(corde, doute)}. Une voix ou une autre corde peut tromper le micro.
              </p>
              <div className="boutons">
                <button className="bouton secondaire" {...auCalme(() => noter(doute))}>
                  Oui, c'était elle
                </button>
                <button className="bouton secondaire" {...auCalme(() => setDoute(null))}>
                  Non, je recommence
                </button>
              </div>
            </div>
          ) : (
            <>
              <p ref={suite} className="consigne" aria-live="polite" data-testid="corde-demandee">
                Pincez la corde {corde.numero} ({corde.repere})
              </p>
              <div className="une-des-phrases">
                {(Object.keys(DIT_ETAT) as EtatMesure[]).map((e) => (
                  <p key={e} {...(e === etatMesure ? { 'data-testid': 'etat-mesure' } : { 'aria-hidden': true })}>
                    {DIT_ETAT[e]}
                  </p>
                ))}
              </div>
              <div className="boutons">
                <button className="bouton secondaire" {...auCalme(() => noter(mesure.passer()))}>
                  Rien ne se passe : passer
                </button>
                <button className="bouton secondaire" onClick={arreter}>
                  Arrêter l'écoute
                </button>
              </div>
            </>
          )}
        </Micro>
      )}
      {etape > 0 && !doute && (
        <div className="boutons">
          <button
            className="bouton secondaire"
            {...auCalme(() => {
              mesure.suivante()
              changer((e) => ({ ...e, cordes: e.cordes.slice(0, -1) }))
            })}
          >
            Refaire la corde {CORDES[etape - 1]!.numero}
          </button>
        </div>
      )}
      {/* Sous la consigne : la liste qui s'allonge la poussait hors de l'écran (#135). La dernière mesure d'abord : c'est elle qu'on attend. */}
      {etape > 0 && (
        <ul role="list" data-testid="cordes-mesurees">
          {essai.cordes
            .map((m, i) => {
              const c = CORDES[i]!
              const dit = `Corde ${c.numero} (${c.repere}) : ${direCorde(c, m)}`
              return <li key={i}>{peutEtreTropTendue(c, m) ? <strong role="alert">{dit}</strong> : dit}</li>
            })
            .reverse()}
        </ul>
      )}
    </section>
  )
}

function Champ({ id, essai, changer }: { id: (typeof CHAMPS_ESSAI)[number]['id']; essai: EssaiFait; changer: Changer }) {
  const c = CHAMPS_ESSAI.find((x) => x.id === id)!
  return (
    <label className="champ">
      {c.texte}
      <input
        type="text"
        inputMode={id === 'longueur' ? 'decimal' : 'text'}
        maxLength={40}
        placeholder={`par exemple ${c.exemple}`}
        value={essai.champs[id] ?? ''}
        onChange={(ev) => {
          const v = ev.target.value
          changer((e) => {
            const champs = { ...e.champs }
            if (v === '') delete champs[id]
            else champs[id] = v
            return { ...e, champs }
          })
        }}
      />
    </label>
  )
}

function Questions({ questions, essai, changer }: { questions: readonly QuestionEssai[]; essai: EssaiFait; changer: Changer }) {
  return (
    <>
      {questions.map((q) => (
        <div key={q.id}>
          <fieldset className="choix-couleur">
            <legend>{q.texte}</legend>
            {q.choix.map((c) => (
              <button key={c} type="button" className="onglet" aria-pressed={essai.reponses[q.id] === c} onClick={() => changer((e) => ({ ...e, reponses: { ...e.reponses, [q.id]: c } }))}>
                {c}
              </button>
            ))}
          </fieldset>
          {q.liens && (
            <p className="liens-essai">
              {q.liens.map(([route, nom]) => (
                <a key={route} href={lien(route, 'parents/essai')} onClick={partirEnEssai}>
                  Ouvrir « {nom} »
                </a>
              ))}
            </p>
          )}
        </div>
      ))}
    </>
  )
}

export function Essai() {
  const [essai, setEssai] = useState(lireEssai)
  const suite = useSuite()
  const [garde, setGarde] = useState(true)
  const [copie, setCopie] = useState<'oui' | 'non' | null>(null)
  const [vraiment, setVraiment] = useState(false)
  const [mur, setMur] = useState(false)
  useEffect(() => {
    setMur(false)
    if (!vraiment) return
    const minuteur = window.setTimeout(() => setMur(true), DELAI_DE_CONFIRMATION)
    return () => window.clearTimeout(minuteur)
  }, [vraiment])
  const [generation, setGeneration] = useState(0)
  const [controle, setControle] = useState(lireControle)
  useEffect(finDeSeance, [])
  const [changer] = useState<Changer>(() => (suite: (e: EssaiFait) => EssaiFait) => setEssai(suite))
  const premier = useRef(essai)
  useEffect(() => {
    // Rien à écrire tant que rien n'a changé.
    if (essai === premier.current) return
    setGarde(ecrireEssai(essai))
    setCopie(null)
  }, [essai])
  const texte = compteRendu(essai, {
    version,
    appareil: navigator.userAgent,
    jouet: lireGuitareJouet(),
    la: lireLa(),
    controle,
    clavier: lireClavier(),
    couleurs: attributionCourante(),
    reperes: reperesCourants(),
  })
  const copier = () => {
    const presse = navigator.clipboard
    if (!presse) return setCopie('non')
    presse.writeText(texte).then(
      () => setCopie('oui'),
      () => setCopie('non'),
    )
  }

  return (
    <Page titre="L'essai en famille" retour="parents" retourSeance={false}>
      <section className="carte">
        <p>
          L'application a été essayée sur des sons fabriqués, pas sur des instruments comme les vôtres. Faites les trois premières parties sans votre enfant, la quatrième après
          une séance avec lui. Vous pouvez vous arrêter et revenir.
        </p>
        {!garde && <p role="alert">Ce navigateur refuse de garder l'essai (navigation privée ?) : copiez le compte rendu avant de fermer.</p>}
      </section>
      <Cordes key={generation} essai={essai} changer={changer} />
      <section className="carte" aria-labelledby="t-piano">
        <h2 id="t-piano">2. Le piano</h2>
        <p data-testid="piano-essai">
          {controle
            ? `Contrôle fait : ${bilan(controle)!.titre.toLowerCase()}. Ses mesures sont dans le compte rendu.`
            : 'Faites le contrôle du clavier : ses mesures viendront toutes seules dans le compte rendu.'}{' '}
          {reperesCourants() === 'piano'
            ? 'Regardez aussi si les ronds et les lapins de l’écran sont bien ceux de votre piano.'
            : 'Si une pastille de couleur est peinte au-dessus de chaque touche, donnez aussi ces couleurs.'}
        </p>
        <div className="boutons">
          <a className="bouton secondaire" href={lien('piano/controle', 'parents/essai')} onClick={partirEnEssai}>
            {controle ? 'Refaire le contrôle' : 'Contrôler le clavier'}
          </a>
          <a className="bouton secondaire" href={lien('parents/gommettes', 'parents/essai')} onClick={partirEnEssai}>
            {reperesCourants() === 'piano' ? 'Voir les repères' : 'Donner ses couleurs'}
          </a>
        </div>
      </section>
      <section className="carte" aria-labelledby="t-questions">
        <h2 id="t-questions">3. Le téléphone et la guitare</h2>
        <Champ id="telephone" essai={essai} changer={changer} />
        <Champ id="longueur" essai={essai} changer={changer} />
        <Questions questions={QUESTIONS_ESSAI.filter((q) => !q.enfant)} essai={essai} changer={changer} />
      </section>
      <section className="carte" aria-labelledby="t-enfant">
        <h2 id="t-enfant">4. Après une séance avec votre enfant</h2>
        <Questions questions={QUESTIONS_ESSAI.filter((q) => q.enfant)} essai={essai} changer={changer} />
      </section>
      <section className="carte fiche-mesures" aria-labelledby="t-compte-rendu">
        <h2 id="t-compte-rendu" ref={suite}>Le compte rendu</h2>
        <pre data-testid="compte-rendu">{texte}</pre>
        <p className="discret">Rien n'est envoyé : c'est vous qui copiez ce texte. Il ne contient que ce que vous lisez ici, et aucun son.</p>
        <div className="boutons">
          <button className="bouton" onClick={copier}>
            Copier le compte rendu
          </button>
        </div>
        <p role="status">{copie === 'oui' ? 'Copié.' : copie === 'non' ? 'La copie n’a pas marché : sélectionnez les lignes à la main.' : ''}</p>
        {(essaiCommence(essai) || controle) && (
          <div className="boutons">
            <button
              className="bouton secondaire"
              aria-disabled={(vraiment && !mur) || undefined}
              onClick={() => {
                if (!vraiment) return setVraiment(true)
                if (!mur) return
                setVraiment(false)
                setGeneration((g) => g + 1)
                effacerControle()
                setControle(null)
                // Une copie : la même constante passerait pour « rien n'a changé », et rien ne s'effacerait.
                changer(() => ({ ...ESSAI_VIDE }))
              }}
            >
              {vraiment ? 'Oui, tout effacer' : 'Recommencer l\'essai'}
            </button>
            {vraiment && (
              <button className="bouton secondaire" onClick={() => setVraiment(false)}>
                Non, garder
              </button>
            )}
          </div>
        )}
      </section>
    </Page>
  )
}
