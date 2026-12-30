import { ACCORDS, clavierDecale } from './core/accords'
import { morceau } from './core/morceaux'
import { seanceEnsuite } from './core/ensuite'
import { lireEtoiles, lireLignes } from './core/progres'
import { lireDerniere, lireSeancesFaites, programme, seancesPour } from './core/seances'
import { lireClavier, lireGuitareJouet, lireLa } from './core/reglages'
import { Accordeur } from './ecrans/Accordeur'
import { Accords } from './ecrans/Accords'
import { Accueil, type Tuile } from './ecrans/Accueil'
import { Essai } from './ecrans/Essai'
import { Instruments } from './ecrans/Instruments'
import { Jouer } from './ecrans/Jouer'
import { Morceau } from './ecrans/Morceau'
import { Morceaux } from './ecrans/Morceaux'
import { Oreille } from './ecrans/Oreille'
import { Parents } from './ecrans/Parents'
import { Piano } from './ecrans/Piano'
import { useFocusAuTitre } from './focus'
import { useJour } from './jour'
import { useRoute } from './route'

/** Pour l'enfant : on joue. */
const TUILES: Tuile[] = [
  { route: 'morceaux', titre: 'Jouer un morceau', sousTitre: 'En suivant les couleurs', dessin: 'morceaux', teinte: '#cdeadb' },
  { route: 'jouer', titre: 'Jouer librement', sousTitre: 'L’écran est un piano', dessin: 'libre', teinte: '#d4e2f4' },
  { route: 'oreille', titre: 'Jeux d’oreille', sousTitre: 'L’ours, l’écho, le tambour', dessin: 'oreille', teinte: '#e2dcf0' },
  { route: 'accords', titre: 'Accords magiques', sousTitre: 'Quatre accords en boucle', dessin: 'accords', teinte: '#f2d9b0' },
]

/** Pour le parent : on prépare les instruments. */
const OUTILS: Tuile[] = [
  { route: 'guitare', titre: 'Accorder la guitare', sousTitre: 'Sans avoir l’oreille', dessin: 'guitare', teinte: '#f2d9b0' },
  { route: 'piano', titre: 'Vérifier le piano', sousTitre: 'Est-il juste ?', dessin: 'piano', teinte: '#ffffff' },
]

/** La guitare est un jouet : on ne propose plus de l'accorder, mais l'écran reste là pour changer d'avis. */
const OUTIL_JOUET: Partial<Tuile> = { titre: 'La guitare-jouet', sousTitre: 'On ne l’accorde pas' }

export function App() {
  const route = useRoute()
  useFocusAuTitre(route)
  const aujourdhui = useJour()
  if (route === 'guitare') return <Accordeur />
  if (route === 'piano' || route === 'piano/controle') return <Piano mode={route === 'piano' ? 'note' : 'controle'} />
  if (route === 'accords' || route.startsWith('accords/')) {
    const [, id, instrument] = route.split('/')
    const depart = ACCORDS.find((a) => a.id === id)?.id
    return <Accords key={route} depart={depart} instrumentDeDepart={instrument === 'guitare' ? 'guitare' : undefined} />
  }
  if (route === 'jouer') return <Jouer />
  if (route === 'oreille' || route === 'oreille/echo' || route === 'oreille/tambour') {
    return <Oreille key={route} jeu={route === 'oreille' ? 'voix' : route === 'oreille/echo' ? 'echo' : 'tambour'} />
  }
  if (route === 'morceaux') return <Morceaux />
  if (route.startsWith('morceaux/')) {
    const [, id, mot, n] = route.split('/')
    const m = morceau(id ?? '')
    // « Une seule ligne » de la séance du jour ; une ligne qui n'existe pas ouvre le morceau entier.
    const ligne = mot === 'ligne' && m?.lignes[Number(n) - 1] ? Number(n) : undefined
    return m ? <Morceau key={route} morceau={m} ligne={ligne} /> : <Morceaux />
  }
  if (route === 'parents/essai') return <Essai />
  if (route === 'parents' || route.startsWith('parents/')) return <Parents ancre={route.split('/')[1]} />
  const jouet = lireGuitareJouet()
  if (route === 'instruments') {
    return <Instruments outils={jouet ? OUTILS.map((o) => (o.route === 'guitare' ? { ...o, ...OUTIL_JOUET } : o)) : OUTILS} />
  }
  return <Accueil tuiles={TUILES} programme={programme(lireSeancesFaites(), lireDerniere(), aujourdhui, seancesPour(jouet, undefined, clavierDecale(lireClavier(), lireLa())), () => seanceEnsuite(aujourdhui, lireEtoiles(), lireLignes()))} />
}
