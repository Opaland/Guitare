import { ACCORDS } from './core/accords'
import { morceau } from './core/morceaux'
import { lireSeancesFaites, seanceDuJour, SEANCES } from './core/seances'
import { Accordeur } from './ecrans/Accordeur'
import { Accords } from './ecrans/Accords'
import { Accueil, type Tuile } from './ecrans/Accueil'
import { Morceau } from './ecrans/Morceau'
import { Morceaux } from './ecrans/Morceaux'
import { Parents } from './ecrans/Parents'
import { Piano } from './ecrans/Piano'
import { useRoute } from './route'

const TUILES: Tuile[] = [
  { route: 'morceaux', titre: 'Jouer un morceau', sousTitre: 'En suivant les couleurs', dessin: 'morceaux', teinte: '#c9f0d2' },
  { route: 'accords', titre: 'Accords magiques', sousTitre: 'Quatre accords pour tout accompagner', dessin: 'accords', teinte: '#e6d4fb' },
  { route: 'guitare', titre: 'Accorder la guitare', sousTitre: 'Corde par corde, sans avoir l’oreille', dessin: 'guitare', teinte: '#ffd9a8' },
  { route: 'piano', titre: 'Vérifier le piano', sousTitre: 'Quelle note je joue ? Est-il juste ?', dessin: 'piano', teinte: '#cfe3ff' },
]

export function App() {
  const route = useRoute()
  if (route === 'guitare') return <Accordeur />
  if (route === 'piano' || route === 'piano/controle') return <Piano mode={route === 'piano' ? 'note' : 'controle'} />
  if (route === 'accords' || route.startsWith('accords/')) {
    const [, id, instrument] = route.split('/')
    const depart = ACCORDS.find((a) => a.id === id)?.id
    return <Accords key={route} depart={depart} instrumentDeDepart={instrument === 'guitare' ? 'guitare' : undefined} />
  }
  if (route === 'morceaux') return <Morceaux />
  if (route.startsWith('morceaux/')) {
    const m = morceau(route.slice('morceaux/'.length))
    return m ? <Morceau key={m.id} morceau={m} /> : <Morceaux />
  }
  if (route === 'parents' || route.startsWith('parents/')) return <Parents ancre={route.split('/')[1]} />
  const faites = lireSeancesFaites()
  const duJour = seanceDuJour(faites)
  return (
    <Accueil
      tuiles={TUILES}
      parents={faites.length === SEANCES.length ? 'Les huit séances sont faites : gommettes, conseils, nouveautés' : `Séance du jour (5 minutes) : n° ${duJour.numero}, ${duJour.titre}`}
    />
  )
}
