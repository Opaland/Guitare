import { Accordeur } from './ecrans/Accordeur'
import { Accueil, type Tuile } from './ecrans/Accueil'
import { Parents } from './ecrans/Parents'
import { useRoute } from './route'

const TUILES: Tuile[] = [
  { route: 'guitare', titre: 'Accorder la guitare', sousTitre: 'Corde par corde, sans avoir l’oreille', dessin: 'guitare', teinte: '#ffd9a8' },
]

export function App() {
  const route = useRoute()
  if (route === 'guitare') return <Accordeur />
  if (route === 'parents') return <Parents />
  return <Accueil tuiles={TUILES} />
}
