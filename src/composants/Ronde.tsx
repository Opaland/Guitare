import { couleur, nom } from '../core/notes'
import { estOurs, hauteurRonde, largeurRonde } from '../core/partition'
import { Signe } from './Signe'

/** Une note de la partition : sa couleur, son signe, son nom, à la taille que dit sa durée, décalée (en px) selon sa hauteur. */
export function Ronde({ midi, temps, etat, echelle, decalage }: { midi: number; temps: number; etat: 'faite' | 'active' | 'attente'; echelle: number; decalage: number }) {
  const c = couleur(midi)
  const hauteur = hauteurRonde(midi, temps) * echelle
  return (
    <span
      className={`ronde ronde-${etat}${estOurs(midi) ? ' ours' : ''}`}
      style={{ top: decalage, background: c.fond, color: c.texte, height: hauteur, width: largeurRonde(midi, temps) * echelle, fontSize: Math.max(10, hauteur * 0.26) }}
      role="img"
      aria-label={`${nom(midi)}${estOurs(midi) ? ' grave' : ''}, ${c.nom}${temps >= 2 ? ', longue' : temps > 1 ? ', un peu longue' : temps < 1 ? ', courte' : ''}`}
      aria-current={etat === 'active' ? 'step' : undefined}
    >
      {/* Sous 9 px, le signe ne se reconnaît plus (#188). */}
      <Signe midi={midi} taille={Math.max(9, hauteur * 0.38)} />
      {nom(midi)}
    </span>
  )
}
