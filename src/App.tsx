import { morceau } from './core/morceaux'
import { Accordeur } from './ecrans/Accordeur'
import { Accueil, type Tuile } from './ecrans/Accueil'
import { Morceau } from './ecrans/Morceau'
import { Morceaux } from './ecrans/Morceaux'
import { Parents } from './ecrans/Parents'
import { Piano } from './ecrans/Piano'
import { useRoute } from './route'

const TUILES: Tuile[] = [
  { route: 'morceaux', titre: 'Jouer un morceau', sousTitre: 'En suivant les couleurs', dessin: 'morceaux', teinte: '#c9f0d2' },
  { route: 'guitare', titre: 'Accorder la guitare', sousTitre: 'Corde par corde, sans avoir l’oreille', dessin: 'guitare', teinte: '#ffd9a8' },
  { route: 'piano', titre: 'Vérifier le piano', sousTitre: 'Quelle note je joue ? Est-il juste ?', dessin: 'piano', teinte: '#cfe3ff' },
]

export function App() {
  const route = useRoute()
  if (route === 'guitare') return <Accordeur />
  if (route === 'piano' || route === 'piano/controle') return <Piano mode={route === 'piano' ? 'note' : 'controle'} />
  if (route === 'morceaux') return <Morceaux />
  if (route.startsWith('morceaux/')) {
    const m = morceau(route.slice('morceaux/'.length))
    return m ? <Morceau key={m.id} morceau={m} /> : <Morceaux />
  }
  if (route === 'parents') return <Parents />
  return <Accueil tuiles={TUILES} parents="Gommettes et nouveautés" />
}
