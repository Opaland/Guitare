import { couleur, nom } from '../core/notes'
import { Signe } from './Signe'

interface Props {
  midi: number
  taille?: number
  /** Sans le nom écrit dedans : pour un enfant, la couleur et le signe (revue de Noé : la couleur seule ne suffit pas). */
  muette?: boolean
  etat?: 'attente' | 'active' | 'faite'
}

/** Le rond de couleur d'une note : la gommette, à l'écran. */
export function Pastille({ midi, taille = 56, muette = false, etat }: Props) {
  const c = couleur(midi)
  return (
    <span
      className={`pastille${etat ? ` pastille-${etat}` : ''}`}
      style={{ background: c.fond, color: c.texte, width: taille, height: taille, fontSize: taille * (taille >= 40 ? 0.27 : 0.34) }}
      aria-label={`${nom(midi)}, ${c.nom}`}
      role="img"
    >
      {muette ? taille >= 28 && <Signe midi={midi} taille={taille * 0.56} /> : taille >= 40 && <Signe midi={midi} taille={taille * 0.36} />}
      {muette ? '' : nom(midi)}
    </span>
  )
}
