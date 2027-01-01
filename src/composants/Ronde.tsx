import { couleur, nom } from '../core/notes'
import { estGrave, estOurs, hauteurRonde, largeurRonde } from '../core/partition'
import { LignesAjoutees } from './Portee'
import { Signe } from './Signe'

/** Sur la portée, en dessous de cette taille, le nom ne se lirait plus : le signe prend sa place. */
const NOM_LISIBLE = 21

/** Une note de la partition : sa couleur, son signe, son nom, à la taille que dit sa durée, décalée (en px) selon sa hauteur. */
export function Ronde({ midi, clavier = false, temps, etat, echelle, decalage, portee }: { midi: number; clavier?: boolean; temps: number; etat: 'faite' | 'active' | 'attente'; echelle: number; decalage: number; portee?: { interligne: number; debord: number } }) {
  const c = couleur(midi)
  const hauteur = hauteurRonde(midi, temps) * echelle
  const nommee = !portee || hauteur >= NOM_LISIBLE
  return (
    <span
      className={`ronde ronde-${etat}${estOurs(midi) ? ' ours' : ''}`}
      style={{ top: decalage, background: c.fond, color: c.texte, height: hauteur, width: largeurRonde(midi, temps) * echelle, fontSize: Math.max(10, hauteur * 0.26) }}
      role="img"
      aria-label={`${nom(midi)}${estOurs(midi) || (clavier && estGrave(midi)) ? ' grave' : ''}, ${c.nom}${temps >= 2 ? ', longue' : temps > 1 ? ', un peu longue' : temps < 1 ? ', courte' : ''}`}
      aria-current={etat === 'active' ? 'step' : undefined}
    >
      {/* Sous 9 px, le signe ne se reconnaît plus (#188). */}
      <Signe midi={midi} taille={nommee ? Math.max(9, hauteur * 0.38) : hauteur * 0.6} />
      {nommee && nom(midi)}
      {portee && <LignesAjoutees midi={midi} {...portee} />}
    </span>
  )
}
