import { couleur, echelleDuRepere, estTouchNoire, nom, rang, reperesCourants } from '../core/notes'
import { Signe } from './Signe'

interface Props {
  /** Première touche (un Do), numéro MIDI. */
  debut?: number
  /** Nombre de touches blanches montrées. */
  blanches?: number
  /** Notes (MIDI) à mettre en avant : la touche à jouer, ou celle qu'on entend. Si la note est hors du dessin, la même plus loin. */
  enAvant?: ReadonlySet<number>
  /** Si présent, les touches sont des boutons. */
  onJouer?: (midi: number) => void
  etiquette?: string
  /** Sur deux rangées (les graves, puis les aigus) : onze blanches côte à côte seraient trop étroites pour un doigt. */
  deuxRangees?: boolean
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

/** Un bout de clavier avec ses repères : le même dessin que sur le vrai. */
export function Clavier({ debut = 60, blanches = 8, enAvant, onJouer, etiquette = 'Clavier', deuxRangees = false }: Props) {
  const piano = reperesCourants() === 'piano'
  // Un dessin qui ne se touche pas montre les onze blanches du piano de la famille.
  const nombre = piano && !onJouer && debut === 60 ? 11 : blanches
  const touches = touchesDe(debut, deuxRangees ? 11 : nombre)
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
        const contenu = noire ? null : (
          <span className="gommette" style={{ background: c.fond, color: c.texte }}>
            <Signe midi={m} taille={piano ? (onJouer ? 22 : 18) * echelleDuRepere(m) : 15} />
            {nom(m)}
          </span>
        )
        const classe = `touche ${noire ? 'noire' : 'blanche'}${avant ? ' en-avant' : ''}`
        // Une touche noire ne se touche pas : posée sur le haut des blanches, elle détournait
        // le doigt de l'enfant vers une note grise (revue globale, P3). Le toucher la traverse
        // et joue la blanche qui est dessous.
        return onJouer && !noire ? (
          <button key={m} className={classe} style={style} aria-label={`${nom(m)}, ${c.nom}`} onPointerDown={() => onJouer(m)} onClick={(e) => { if (e.detail === 0) onJouer(m) }}>
            {contenu}
          </button>
        ) : (
          <span key={m} className={`${classe}${onJouer ? ' traversee' : ''}`} style={style} aria-hidden="true">
            {contenu}
          </span>
        )
    })
  }

  const classeClavier = `clavier${piano && touches.length > 12 ? ' serre' : ''}`
  if (deuxRangees) {
    const graves = touches.filter((m) => m < 72)
    const aigus = touches.filter((m) => m >= 72)
    return (
      <div className="rangees" role="group" aria-label={etiquette}>
        <div className="clavier">{rangee(graves, 7)}</div>
        {/* Les quatre aigus ont des touches de la même largeur que les sept graves. */}
        <div className="clavier" style={{ width: `${(4 / 7) * 100}%` }}>{rangee(aigus, 4)}</div>
      </div>
    )
  }
  return (
    <div className={classeClavier} role="group" aria-label={etiquette}>
      {rangee(touches, nombre)}
    </div>
  )
}
