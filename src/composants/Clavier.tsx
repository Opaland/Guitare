import { couleur, echelleDuRepere, estTouchNoire, nom, rang, reperesCourants } from '../core/notes'
import { Signe } from './Signe'

interface Props {
  /** Première touche (un Do), numéro MIDI. */
  debut?: number
  /** Nombre de touches blanches montrées. */
  blanches?: number
  /** Notes (MIDI) à mettre en avant : la touche à jouer, ou celle qu'on entend. Si la note est hors du dessin, la même plus loin. */
  enAvant?: ReadonlySet<number>
  /** La touche en avant est celle à jouer : dite aussi au lecteur d'écran, même sur un dessin qui ne se touche pas (#156). */
  aJouer?: boolean
  /** Si présent, les touches sont des boutons. */
  onJouer?: (midi: number) => void
  /** L'écran joue le modèle : les touches se taisent, et cela se voit. */
  enAttente?: boolean
  etiquette?: string
  /** Sur deux rangées (les graves, puis les aigus) : trop de blanches côte à côte seraient trop étroites pour un doigt. */
  deuxRangees?: boolean
  /** Nombre de blanches de chaque rangée. */
  rangs?: readonly [number, number]
  /** La bonne touche vient d'être touchée : son rond saute, entouré d'un éclat. `fois` relance l'éclat à chaque toucher. */
  fetee?: { midi: number; fois: number } | null
}

/** Les touches d'un clavier : ses blanches et les noires entre elles. */
function touchesDe(debut: number, blanches: number): number[] {
  const touches: number[] = []
  for (let m = debut, n = 0; n < blanches; m++) {
    touches.push(m)
    if (!estTouchNoire(m)) n++
  }
  // Pas de touche noire après la dernière blanche.
  while (estTouchNoire(touches[touches.length - 1]!)) touches.pop()
  return touches
}

/** Huit rayons, à l'encre : une forme, pas une couleur (Noé). */
function Eclat() {
  return (
    <svg className="eclat" viewBox="-40 -40 80 80" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <line key={i} y1={-29} y2={-38} transform={`rotate(${i * 45 + 22.5})`} stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
      ))}
    </svg>
  )
}

/** Un bout de clavier avec ses repères : le même dessin que sur le vrai. */
export function Clavier({ debut = 60, blanches = 8, enAvant, aJouer = false, onJouer, enAttente = false, etiquette = 'Clavier', deuxRangees = false, rangs = [7, 4], fetee = null }: Props) {
  const piano = reperesCourants() === 'piano'
  // Un dessin qui ne se touche pas montre les onze blanches du piano de la famille.
  const nombre = piano && !onJouer && debut === 60 ? 11 : blanches
  const touches = touchesDe(debut, deuxRangees ? rangs[0] + rangs[1] : nombre)
  const montrees = new Set([...(enAvant ?? [])].map((n) => (touches.includes(n) ? n : touches.find((m) => rang(m) === rang(n)))))

  const rangee = (lesTouches: number[], nombreDeBlanches: number) => {
    const largeur = 100 / nombreDeBlanches
    let rangBlanche = -1
    return lesTouches.map((m) => {
        const noire = estTouchNoire(m)
        if (!noire) rangBlanche++
        const c = couleur(m)
        const avant = montrees.has(m)
        const style = noire
          ? { left: `${(rangBlanche + 1) * largeur - largeur * 0.3}%`, width: `${largeur * 0.6}%` }
          : { left: `${rangBlanche * largeur}%`, width: `${largeur}%` }
        const fete = fetee?.midi === m
        const contenu = noire ? null : (
          // Un rond neuf à chaque toucher réussi : sinon le même, retouché pendant le signe, ne resaute pas.
          <span key={`rond ${fete ? fetee.fois : 0}`} className="gommette" style={{ background: c.fond, color: c.texte }}>
            <Signe midi={m} taille={piano ? (onJouer ? 22 : 18) * echelleDuRepere(m) : 15} />
            {nom(m)}
          </span>
        )
        const classe = `touche ${noire ? 'noire' : 'blanche'}${avant ? ' en-avant' : ''}${fete ? ' fetee' : ''}`
        // Une touche noire ne se touche pas : posée sur le haut des blanches, elle détournait
        // le doigt de l'enfant vers une note grise (revue globale, P3). Le toucher la traverse
        // et joue la blanche qui est dessous.
        return onJouer && !noire ? (
          <button key={m} className={classe} style={style} aria-label={`${nom(m)}, ${c.nom}`} aria-current={(aJouer && avant) || undefined} aria-disabled={enAttente || undefined} onPointerDown={() => onJouer(m)} onClick={(e) => { if (e.detail === 0) onJouer(m) }}>
            {contenu}
            {fete && <Eclat key={`éclat ${fetee.fois}`} />}
          </button>
        ) : (
          <span key={m} className={`${classe}${onJouer ? ' traversee' : ''}`} style={style} {...(aJouer && avant ? { role: 'img', 'aria-label': `${nom(m)}, ${c.nom}`, 'aria-current': true } : { 'aria-hidden': true })}>
            {contenu}
          </span>
        )
    })
  }

  const classeClavier = `clavier${enAttente ? ' en-attente' : ''}${piano && touches.length > 12 ? ' serre' : ''}`
  if (deuxRangees) {
    const coupure = touches.filter((m) => !estTouchNoire(m))[rangs[0]]!
    const graves = touches.filter((m) => m < coupure)
    // Pas de touche noire au bout de la rangée.
    while (estTouchNoire(graves[graves.length - 1]!)) graves.pop()
    const aigus = touches.filter((m) => m >= coupure)
    return (
      <div className="rangees" role="group" aria-label={etiquette}>
        <div className="clavier">{rangee(graves, rangs[0])}</div>
        {/* Les aigus ont des touches de la même largeur que les graves. */}
        <div className="clavier" style={{ width: `${(rangs[1] / rangs[0]) * 100}%` }}>{rangee(aigus, rangs[1])}</div>
      </div>
    )
  }
  return (
    <div className={classeClavier} role="group" aria-label={etiquette}>
      {rangee(touches, nombre)}
    </div>
  )
}
