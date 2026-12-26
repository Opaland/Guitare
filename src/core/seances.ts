/**
 * Les séances : cinq minutes, un parent à côté, une seule chose nouvelle.
 * Écrites pour quelqu'un qui n'a rien préparé : chaque étape dit quoi faire
 * et mène au bon écran.
 */
export interface Etape {
  texte: string
  /** Route de l'application où cette étape se passe. */
  route?: string
  bouton?: string
}

export interface Seance {
  numero: number
  titre: string
  /** Ce qu'il faut avoir sous la main. */
  materiel: string
  etapes: readonly Etape[]
}

export const SEANCES: readonly Seance[] = [
  {
    numero: 1,
    titre: 'Coucou !',
    materiel: 'Le téléphone ou la tablette, rien d’autre.',
    etapes: [
      { texte: 'Montrez-lui les ronds de couleur : « bleu, jaune ». Appuyez sur « Écouter » et chantez « cou-cou » avec la musique.', route: 'morceaux/coucou', bouton: 'Ouvrir « Coucou ! »' },
      { texte: 'À lui : il touche la touche qui brille sur l’écran. Laissez-le se tromper, rien ne se passe et il réessaie.' },
      { texte: 'À l’étoile, on applaudit et on s’arrête là, même s’il en redemande : il reviendra plus volontiers demain.' },
    ],
  },
  {
    numero: 2,
    titre: 'Les gommettes',
    materiel: 'Le clavier et sept gommettes : rouge, orange, jaune, vert, bleu, violet, rose.',
    etapes: [
      { texte: 'Collez ensemble les gommettes sur les touches blanches, du Do au Si. C’est lui qui colle, vous qui montrez la touche.', route: 'parents/gommettes', bouton: 'Voir où coller' },
      { texte: 'Jouez à « trouve le bleu », « trouve le rouge » sur le vrai clavier.' },
      { texte: 'Refaites « Coucou ! », cette fois sur le vrai clavier : bouton « Jouer sur le vrai clavier ».', route: 'morceaux/coucou', bouton: 'Ouvrir « Coucou ! »' },
    ],
  },
  {
    numero: 3,
    titre: 'La grosse voix et la petite voix',
    materiel: 'La guitare, accordée par vous avant la séance.',
    etapes: [
      { texte: 'Avant de l’appeler : accordez la guitare, corde par corde (trois minutes).', route: 'guitare', bouton: 'Accorder la guitare' },
      { texte: 'Guitare à plat sur ses genoux. Il pince la plus grosse corde avec le pouce (l’ours), puis la plus fine (la souris).' },
      { texte: 'Jouez le morceau à l’écran, puis sur la vraie guitare.', route: 'morceaux/grosse-voix-petite-voix', bouton: 'Ouvrir le morceau' },
    ],
  },
  {
    numero: 4,
    titre: 'Je descends l’escalier',
    materiel: 'Le clavier avec ses gommettes.',
    etapes: [
      { texte: 'Trois touches voisines : jaune, orange, rouge. Écoutez d’abord le morceau ensemble.', route: 'morceaux/mi-re-do', bouton: 'Ouvrir le morceau' },
      { texte: 'Une ligne à la fois. La troisième va plus vite : tapez dans vos mains pour donner la vitesse.' },
      { texte: 'Terminez par « Coucou ! », qu’il connaît déjà : finir sur une réussite.', route: 'morceaux/coucou', bouton: 'Ouvrir « Coucou ! »' },
    ],
  },
  {
    numero: 5,
    titre: 'Trois cordes et un premier accord',
    materiel: 'La guitare accordée et trois gommettes : bleu, rose, jaune.',
    etapes: [
      { texte: 'Collez les trois gommettes sur le chevalet, en face des trois cordes fines.', route: 'parents/gommettes', bouton: 'Voir où coller' },
      { texte: 'Jouez « L’escalier des trois cordes ».', route: 'morceaux/escalier-trois-cordes', bouton: 'Ouvrir le morceau' },
      { texte: 'Il gratte les trois cordes fines d’un seul geste du pouce : c’est déjà un accord, le Mi mineur.', route: 'accords/mim/guitare', bouton: 'Voir le Mi mineur' },
    ],
  },
  {
    numero: 6,
    titre: 'Au clair de la lune',
    materiel: 'Le clavier avec ses gommettes.',
    etapes: [
      { texte: 'Chantez-lui la chanson, puis écoutez-la dans l’application : il la reconnaît.', route: 'morceaux/au-clair-de-la-lune', bouton: 'Ouvrir le morceau' },
      { texte: 'Il joue, vous chantez. Les ronds allongés sont des notes longues : on compte « un, deux » ; le tout dernier, très long, jusqu’à quatre.' },
    ],
  },
  {
    numero: 7,
    titre: 'La ronde magique',
    materiel: 'Le clavier. La guitare aussi si vous voulez essayer les accords.',
    etapes: [
      { texte: 'Écoutez la ronde : quatre accords qui tournent, rouge, bleu, violet, vert.', route: 'accords', bouton: 'Ouvrir la ronde magique' },
      { texte: 'Pendant que la ronde tourne, il appuie sur la touche de la couleur affichée. Une seule touche : c’est lui le chef.' },
      { texte: 'Si vous avez un peu de temps pour vous : apprenez les accords à la guitare (version parent). Il jouera le chef au clavier pendant que vous l’accompagnez.' },
    ],
  },
  {
    numero: 8,
    titre: 'Le concert',
    materiel: 'Le clavier, la guitare accordée, et un public : l’autre parent, la petite sœur ou le petit frère, un doudou.',
    etapes: [
      { texte: 'Il choisit deux morceaux qu’il aime dans la liste.', route: 'morceaux', bouton: 'Voir les morceaux' },
      { texte: 'On annonce le morceau, il joue, on applaudit. C’est tout, et c’est beaucoup.' },
      { texte: 'Ensuite, les morceaux plus longs l’attendent : « Ah ! vous dirai-je, maman », « Le petit train », « Frère Jacques ».' },
    ],
  },
]

const CLE = 'doremi.seances'
const CLE_JOUR = 'doremi.seance-jour'
type Stockage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function lireSeancesFaites(stockage: Stockage | undefined = globalThis.localStorage): number[] {
  try {
    const brut: unknown = JSON.parse(stockage?.getItem(CLE) ?? '[]')
    return Array.isArray(brut) ? [...new Set(brut.filter((n): n is number => SEANCES.some((s) => s.numero === n)))].sort((a, b) => a - b) : []
  } catch {
    return []
  }
}

export function marquerSeance(numero: number, faite: boolean, stockage: Stockage | undefined = globalThis.localStorage): number[] {
  const faites = lireSeancesFaites(stockage).filter((n) => n !== numero)
  if (faite) faites.push(numero)
  faites.sort((a, b) => a - b)
  try {
    stockage?.setItem(CLE, JSON.stringify(faites))
  } catch {
    /* navigation privée */
  }
  return faites
}

export function effacerSeances(stockage: Stockage | undefined = globalThis.localStorage): void {
  try {
    stockage?.removeItem(CLE)
    stockage?.removeItem(CLE_JOUR)
  } catch {
    /* rien à effacer */
  }
}

/** Le jour du calendrier, à l'heure de l'appareil : « 2026-12-27 ». */
export function jourLocal(date: Date): string {
  const deux = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${deux(date.getMonth() + 1)}-${deux(date.getDate())}`
}

/** Le jour où l'on a dit « C'est fait pour aujourd'hui » pour la dernière fois, ou null. */
export function lireJourDeSeance(stockage: Stockage | undefined = globalThis.localStorage): string | null {
  try {
    const brut = stockage?.getItem(CLE_JOUR) ?? null
    return brut !== null && /^\d{4}-\d{2}-\d{2}$/.test(brut) ? brut : null
  } catch {
    return null
  }
}

/** Retient (ou oublie, avec null) le jour de la dernière séance faite. */
export function noterJourDeSeance(jour: string | null, stockage: Stockage | undefined = globalThis.localStorage): void {
  try {
    if (jour === null) stockage?.removeItem(CLE_JOUR)
    else stockage?.setItem(CLE_JOUR, jour)
  } catch {
    /* navigation privée */
  }
}

/** Une séance a été faite aujourd'hui : la suivante attend demain. */
export function seanceFaiteAujourdhui(jourDeSeance: string | null, aujourdhui: Date): boolean {
  return jourDeSeance !== null && jourDeSeance === jourLocal(aujourdhui)
}

/** Ce que l'accueil dit de la séance, en une ligne. */
export function annonceDeSeance(faites: readonly number[], jourDeSeance: string | null, aujourdhui: Date): string {
  if (faites.length === SEANCES.length) return 'Les huit séances sont faites : gommettes, conseils, nouveautés'
  const s = seanceDuJour(faites)
  return seanceFaiteAujourdhui(jourDeSeance, aujourdhui)
    ? `Séance du jour : c’est fait, à demain ! Ensuite : n° ${s.numero}, ${s.titre}`
    : `Séance du jour (5 minutes) : n° ${s.numero}, ${s.titre}`
}

/** La séance du jour : la première pas encore faite ; quand tout est fait, la dernière (le concert se rejoue). */
export function seanceDuJour(faites: readonly number[]): Seance {
  return SEANCES.find((s) => !faites.includes(s.numero)) ?? SEANCES[SEANCES.length - 1]!
}
