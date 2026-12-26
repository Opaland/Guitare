import { couleur, estTouchNoire, nom } from '../core/notes'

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
  /**
   * Les touches noires sont dessinées mais ne se touchent pas : le doigt qui
   * tombe dessus joue la blanche du dessous (écrans de l'enfant, où aucune
   * noire n'est jamais demandée).
   */
  noiresMuettes?: boolean
}

/** Un bout de clavier avec ses gommettes : le même dessin que sur le vrai. */
export function Clavier({ debut = 60, blanches = 8, enAvant, onJouer, etiquette = 'Clavier', noiresMuettes = false }: Props) {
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
            {nom(m)}
          </span>
        )
        const classe = `touche ${noire ? 'noire' : 'blanche'}${avant ? ' en-avant' : ''}`
        return onJouer && !(noire && noiresMuettes) ? (
          <button key={m} className={classe} style={style} aria-label={noire ? `${nom(m)}, touche noire` : `${nom(m)}, ${c.nom}`} onPointerDown={() => onJouer(m)}>
            {contenu}
          </button>
        ) : (
          <span key={m} className={`${classe}${onJouer ? ' muette' : ''}`} style={style} aria-hidden="true">
            {contenu}
          </span>
        )
      })}
    </div>
  )
}
