import { couleur, nom } from '../core/notes'
import { estOurs, largeurRonde } from '../core/partition'
import { Signe } from './Signe'

/** Une note de la partition : sa couleur, son signe, son nom, à la taille que dit sa durée. */
export function Ronde({ midi, temps, etat, echelle }: { midi: number; temps: number; etat: 'faite' | 'active' | 'attente'; echelle: number }) {
  const c = couleur(midi)
  const hauteur = largeurRonde(midi, 1) * echelle * (temps < 1 ? 0.72 : 1)
  return (
    <span
      className={`ronde ronde-${etat}${estOurs(midi) ? ' ours' : ''}`}
      style={{ background: c.fond, color: c.texte, height: hauteur, width: largeurRonde(midi, temps) * echelle, fontSize: Math.max(10, hauteur * 0.26) }}
      role="img"
      aria-label={`${nom(midi)}${estOurs(midi) ? ' grave' : ''}, ${c.nom}${temps >= 2 ? ', longue' : temps > 1 ? ', un peu longue' : temps < 1 ? ', courte' : ''}`}
      aria-current={etat === 'active' ? 'step' : undefined}
    >
      <Signe midi={midi} taille={hauteur * 0.38} />
      {nom(midi)}
    </span>
  )
}
