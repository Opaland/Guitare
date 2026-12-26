import { Accueil, type Tuile } from './ecrans/Accueil'
import { Parents } from './ecrans/Parents'
import { useRoute } from './route'

const TUILES: Tuile[] = []

export function App() {
  const route = useRoute()
  if (route === 'parents') return <Parents />
  return <Accueil tuiles={TUILES} />
}
