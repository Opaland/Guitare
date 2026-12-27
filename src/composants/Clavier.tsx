import { couleur, estTouchNoire, nom } from '../core/notes'
import { Signe } from './Signe'

interface Props {
  /** Première touche (un Do), numéro MIDI. */
  debut?: number
  /** Nombre de touches blanches montrées. */
  blanches?: number
  /** Rangs (0–11) des notes à mettre en avant : la touche à jouer, ou celle qu'on entend. */
  enAvant?: ReadonlySet<number>
  /** Si présent, les touches sont des boutons. */
  onJouer?: (midi: number) => void
  etiquette?: string
}

/** Un bout de clavier avec ses gommettes : le même dessin que sur le vrai. */
export function Clavier({ debut = 60, blanches = 8, enAvant, onJouer, etiquette = 'Clavier' }: Props) {
  const touches: number[] = []
  for (let m = debut, n = 0; n < blanches; m++) {
    touches.push(m)
    if (!estTouchNoire(m)) n++
  }
  // Pas de touche noire après la dernière blanche.
  while (estTouchNoire(touches[touches.length - 1]!)) touches.pop()
  const largeur = 100 / blanches
  let rangBlanche = -1

  return (
    <div className="clavier" role="group" aria-label={etiquette}>
      {touches.map((m) => {
        const noire = estTouchNoire(m)
        if (!noire) rangBlanche++
        const c = couleur(m)
        const avant = enAvant?.has(((m % 12) + 12) % 12) ?? false
        const style = noire
          ? { left: `${(rangBlanche + 1) * largeur - largeur * 0.3}%`, width: `${largeur * 0.6}%` }
          : { left: `${rangBlanche * largeur}%`, width: `${largeur}%` }
        const contenu = noire ? null : (
          <span className="gommette" style={{ background: c.fond, color: c.texte }}>
            <Signe midi={m} taille={15} />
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
      })}
    </div>
  )
}
