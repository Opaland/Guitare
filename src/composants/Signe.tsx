import { signe } from '../core/notes'

/**
 * Le signe d'une note (rond, triangle, carré…), dessiné dans la couleur du
 * texte : le second repère, pour qui confond les couleurs. Rien pour une
 * touche noire.
 */
export function Signe({ midi, taille }: { midi: number; taille: number }) {
  const s = signe(midi)
  if (!s) return null
  return (
    <svg className="signe" viewBox="0 0 24 24" width={taille} height={taille} data-signe={s.nom} aria-hidden="true">
      <path d={s.trace} fill="currentColor" />
    </svg>
  )
}
