import { useSyncExternalStore } from 'react'
import { veille } from '../miseAJour'
import { useRoute } from '../route'

/**
 * « Il y a du nouveau » : pour le parent, et seulement là où recharger n'interrompt
 * rien — l'accueil et le coin des parents (pas pendant l'essai, ni un morceau).
 */
export function Nouveaute() {
  const prete = useSyncExternalStore(veille.suivre, veille.lire)
  const route = useRoute()
  const calme = route === '' || route === 'parents' || (route.startsWith('parents/') && route !== 'parents/essai')
  if (!prete || !calme) return null
  return (
    <aside className="nouveaute" role="status">
      <p>Il y a du nouveau.</p>
      <button type="button" onClick={() => window.location.reload()}>
        Recharger
      </button>
    </aside>
  )
}
