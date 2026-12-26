import { Accordeur } from './ecrans/Accordeur'
import { Accueil, type Tuile } from './ecrans/Accueil'
import { Parents } from './ecrans/Parents'
import { Piano } from './ecrans/Piano'
import { useRoute } from './route'

const TUILES: Tuile[] = [
  { route: 'guitare', titre: 'Accorder la guitare', sousTitre: 'Corde par corde, sans avoir l’oreille', dessin: 'guitare', teinte: '#ffd9a8' },
  { route: 'piano', titre: 'Vérifier le piano', sousTitre: 'Quelle note je joue ? Est-il juste ?', dessin: 'piano', teinte: '#cfe3ff' },
]

export function App() {
  const route = useRoute()
  if (route === 'guitare') return <Accordeur />
  if (route === 'piano' || route === 'piano/controle') return <Piano mode={route === 'piano' ? 'note' : 'controle'} />
  if (route === 'parents') return <Parents />
  return <Accueil tuiles={TUILES} parents="Gommettes et nouveautés" />
}
