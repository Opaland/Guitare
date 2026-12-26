import { useEffect, useState } from 'react'
import { ACCORDS } from './core/accords'
import { morceau } from './core/morceaux'
import { annonceDeSeance, lireJourDeSeance, lireSeancesFaites } from './core/seances'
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
  // L'application reste souvent ouverte d'un jour à l'autre : à chaque retour au
  // premier plan on redessine, pour que « à demain » cède la place à la séance suivante.
  const [, setReprise] = useState(0)
  useEffect(() => {
    const reprendre = () => {
      if (!document.hidden) setReprise((n) => n + 1)
    }
    document.addEventListener('visibilitychange', reprendre)
    window.addEventListener('focus', reprendre)
    return () => {
      document.removeEventListener('visibilitychange', reprendre)
      window.removeEventListener('focus', reprendre)
    }
  }, [])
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
  if (route === 'parents' || route.startsWith('parents/')) {
    const [, ancre, numero] = route.split('/')
    // « parents/gommettes/5 » : « Voir où coller » depuis la séance 5 ouverte à la demande — elle reste au-dessus des gommettes.
    const seance = numero !== undefined && /^[1-8]$/.test(numero) ? Number(numero) : undefined
    return <Parents key={route} ancre={ancre === 'seance' ? undefined : ancre} seance={seance} />
  }
  return <Accueil tuiles={TUILES} parents={annonceDeSeance(lireSeancesFaites(), lireJourDeSeance(), new Date())} />
}
