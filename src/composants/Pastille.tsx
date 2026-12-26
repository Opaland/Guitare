import { couleur, nom } from '../core/notes'

interface Props {
  midi: number
  taille?: number
  /** Sans le nom écrit dedans (pour un enfant, la couleur suffit). */
  muette?: boolean
  etat?: 'attente' | 'active' | 'faite'
}

/** Le rond de couleur d'une note : la gommette, à l'écran. */
export function Pastille({ midi, taille = 56, muette = false, etat }: Props) {
  const c = couleur(midi)
  return (
    <span
      className={`pastille${etat ? ` pastille-${etat}` : ''}`}
      style={{ background: c.fond, color: c.texte, width: taille, height: taille, fontSize: taille * 0.34 }}
      aria-label={`${nom(midi)}, ${c.nom}`}
      role="img"
    >
      {muette ? '' : nom(midi)}
    </span>
  )
}
