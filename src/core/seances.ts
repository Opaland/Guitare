import { effacerEnsuite, ENSUITE } from './ensuite'
import { reperesCourants, type Reperes } from './notes'
import { STOCKAGE, type Stockage } from './stockage'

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
  /** Se passe sur l'écran ouvert à l'étape d'avant : au retour, elle est faite aussi. */
  surLeMemeEcran?: true
}

/** Ce qui se dessine : on le reconnaît d'un coup d'œil, avant d'appeler l'enfant (lot 65). */
export type Objet = 'telephone' | 'clavier' | 'guitare' | 'public'

export interface Chose {
  /** Plusieurs : l'un ou l'autre. Aucun : ce sont les gommettes de `notes`. */
  dessins?: readonly Objet[]
  /** Les gommettes à préparer, dessinées telles qu'on les colle. */
  notes?: readonly number[]
  texte: string
  /** Pas nécessaire : l'accueil, qui dit quoi aller chercher, n'en parle pas. */
  auChoix?: true
}

export interface Seance {
  numero: number
  titre: string
  /** Ce qu'il faut avoir sous la main. */
  materiel: readonly Chose[]
  /** Le même en trois mots, pour la liste : on choisit sans ouvrir. Les huit l'ont ; la séance d'après n'est pas dans la liste. */
  bref?: string
  /** La guitare doit être accordée juste avant : la séance donne le chemin de l'accordeur, sous le matériel. */
  accorder?: true
  etapes: readonly Etape[]
  /**
   * La même séance pour une famille dont la guitare est un jouet qui ne s'accorde pas :
   * on ne demande jamais d'accorder, la séance garde son idée (revue de Tonton Marc).
   */
  sansGuitare?: Pick<Seance, 'titre' | 'materiel' | 'bref' | 'etapes' | 'surLEcran'>
  /** La même séance avec le piano de la famille : ses dessins sont déjà là, rien à coller sur le clavier. */
  avecLePiano?: Pick<Seance, 'titre' | 'materiel' | 'bref' | 'etapes'>
  /** La même séance quand le vrai clavier ne sonne pas comme l'application : l'enfant joue sur l'écran (#139). */
  surLEcran?: Pick<Seance, 'materiel' | 'bref' | 'etapes'>
}

const CLAVIER_OU_ECRAN = ['clavier', 'telephone'] as const
const LE_TELEPHONE: Chose = { dessins: ['telephone'], texte: 'Le téléphone ou la tablette' }
const GUITARE_ACCORDEE: Chose = { dessins: ['guitare'], texte: 'La guitare, accordée juste avant' }
const GUITARE_AU_CHOIX: Chose = { dessins: ['guitare'], texte: 'La guitare, accordée juste avant, si vous voulez essayer les accords', auChoix: true }
const UN_PUBLIC: Chose = { dessins: ['public'], texte: 'Un public : l’autre parent, la petite sœur ou le petit frère, un doudou' }

export const SEANCES: readonly Seance[] = [
  {
    numero: 1,
    titre: 'Coucou !',
    materiel: [{ ...LE_TELEPHONE, texte: `${LE_TELEPHONE.texte}, rien d’autre` }],
    bref: 'le téléphone suffit',
    etapes: [
      { texte: 'Montrez-lui les dessins de couleur : « {Sol}, {Mi} ». Appuyez sur « Écouter » et chantez « cou-cou » avec la musique.', route: 'morceaux/coucou', bouton: 'Ouvrir « Coucou ! »' },
      { texte: 'À lui : il touche la touche entourée, celle qui bat, sur l’écran. Laissez-le se tromper, rien ne se passe et il réessaie.', surLeMemeEcran: true },
      { texte: 'À l’étoile, on applaudit et on s’arrête là, même s’il en redemande : il reviendra plus volontiers demain.', surLeMemeEcran: true },
    ],
  },
  {
    numero: 2,
    titre: 'Les gommettes',
    materiel: [
      { dessins: ['clavier'], texte: 'Le clavier' },
      { notes: [60, 62, 64, 65, 67, 69, 71], texte: 'Les sept gommettes à coller, ou les pastilles déjà sur le piano' },
    ],
    bref: 'clavier, gommettes ou pastilles',
    etapes: [
      { texte: 'Collez ensemble les gommettes sur les touches blanches, du Do au Si : il colle, vous montrez la touche. Si le piano a déjà ses pastilles, montrez-les plutôt à l’application.', route: 'parents/gommettes', bouton: 'Voir où coller' },
      { texte: 'Jouez à « trouve le {Sol} », « trouve le {Do} » sur le vrai clavier.' },
      { texte: 'Refaites « Coucou ! », cette fois sur le vrai clavier : bouton « Vrai clavier ».', route: 'morceaux/coucou', bouton: 'Ouvrir « Coucou ! »' },
    ],
    avecLePiano: {
      titre: 'Les dessins du piano',
      materiel: [{ dessins: ['clavier'], texte: 'Le clavier : ses dessins sont déjà au-dessus des touches blanches' }],
      bref: 'le clavier',
      etapes: [
        { texte: 'Regardez ensemble les dessins au-dessus des touches blanches, et à l’écran : il montre, vous dites le nom.', route: 'parents/gommettes', bouton: 'Voir les dessins' },
        { texte: 'Jouez à « trouve le {Sol} », « trouve le {Do} » sur le vrai clavier.' },
        { texte: 'Refaites « Coucou ! », cette fois sur le vrai clavier : bouton « Vrai clavier ».', route: 'morceaux/coucou', bouton: 'Ouvrir « Coucou ! »' },
      ],
    },
  },
  {
    numero: 3,
    titre: 'La grosse voix et la petite voix',
    materiel: [
      { dessins: ['guitare'], texte: 'La guitare, accordée avant' },
      { notes: [40, 64], texte: 'Deux gommettes : sur l’une, dessinez deux oreilles' },
    ],
    bref: 'guitare, gommettes',
    etapes: [
      { texte: 'Avant de l’appeler : accordez la guitare, corde par corde (trois minutes).', route: 'guitare', bouton: 'Accorder la guitare' },
      { texte: 'Collez les deux gommettes sur le chevalet : l’ours en face de la plus grosse corde, l’autre en face de la plus fine (la souris). Puis, guitare à plat sur ses genoux, il pince l’ours avec le pouce, puis la souris.', route: 'parents/gommettes-guitare', bouton: 'Voir où coller' },
      { texte: 'Jouez le morceau à l’écran, puis sur la vraie guitare.', route: 'morceaux/grosse-voix-petite-voix', bouton: 'Ouvrir le morceau' },
    ],
    sansGuitare: {
      titre: 'La grosse voix et la petite voix',
      materiel: [LE_TELEPHONE, { dessins: ['guitare'], texte: 'La guitare-jouet, comme elle est' }],
      bref: 'guitare-jouet',
      etapes: [
        { texte: 'Guitare-jouet à plat sur ses genoux. Il pince la plus grosse corde (l’ours), puis la plus fine (la souris) : entend-il une différence ? Sur un jouet, elles se ressemblent souvent : ce n’est pas lui qui se trompe.' },
        { texte: 'Le même jeu sur l’écran : un son, et il touche l’ours si la voix est grosse, l’oiseau si elle est petite.', route: 'oreille', bouton: 'Ouvrir « L’ours et l’oiseau »' },
        { texte: 'Pour finir, le morceau des deux voix, sur les cordes de l’écran.', route: 'morceaux/grosse-voix-petite-voix', bouton: 'Ouvrir le morceau' },
      ],
    },
  },
  {
    numero: 4,
    titre: 'Je descends l’escalier',
    materiel: [{ dessins: CLAVIER_OU_ECRAN, texte: 'Le clavier, ou l’écran, rien d’autre' }],
    bref: 'clavier ou écran',
    etapes: [
      { texte: 'Trois touches voisines : {Mi}, {Ré}, {Do}. Écoutez d’abord le morceau ensemble.', route: 'morceaux/mi-re-do', bouton: 'Ouvrir le morceau' },
      { texte: 'Une ligne à la fois. La troisième va plus vite. S’il s’y perd, laissez les touches et jouez d’abord au tambour : l’écran tape, il retape.', route: 'oreille/tambour', bouton: 'Ouvrir « Le tambour »' },
      { texte: 'Terminez par « Coucou ! », qu’il connaît déjà : finir sur une réussite.', route: 'morceaux/coucou', bouton: 'Ouvrir « Coucou ! »' },
    ],
  },
  {
    numero: 5,
    titre: 'Trois cordes et un premier accord',
    materiel: [GUITARE_ACCORDEE, { notes: [55, 59], texte: 'Deux gommettes de plus que la séance 3' }],
    accorder: true,
    bref: 'guitare, gommettes',
    etapes: [
      { texte: 'Collez les gommettes de couleur {Sol} et {Si} sur le chevalet, à côté de celle du Mi : une gommette en face de chacune des trois cordes fines.', route: 'parents/gommettes-guitare', bouton: 'Voir où coller' },
      { texte: 'Jouez « L’escalier des trois cordes ».', route: 'morceaux/escalier-trois-cordes', bouton: 'Ouvrir le morceau' },
      { texte: 'Il gratte les trois cordes fines d’un seul geste du pouce : c’est déjà un accord, le Mi mineur.', route: 'accords/mim/guitare', bouton: 'Voir le Mi mineur' },
    ],
    sansGuitare: {
      titre: 'Trois cordes et un écho',
      materiel: [LE_TELEPHONE, { dessins: ['guitare'], texte: 'La guitare-jouet, pour finir' }],
      bref: 'guitare-jouet',
      etapes: [
        { texte: 'Jouez « L’escalier des trois cordes » sur les cordes de l’écran : on monte, on redescend.', route: 'morceaux/escalier-trois-cordes', bouton: 'Ouvrir le morceau' },
        { texte: 'Puis l’écho : l’écran joue une note, puis deux, puis trois ; il les rejoue dans le même ordre. S’il se trompe, l’écran les rejoue, c’est tout.', route: 'oreille/echo', bouton: 'Ouvrir « L’écho »' },
        { texte: 'Sur la guitare-jouet, il gratte toutes les cordes d’un geste du pouce, doucement puis fort : le geste s’apprend sur n’importe quelle guitare.' },
      ],
    },
  },
  {
    numero: 6,
    titre: 'Au clair de la lune',
    materiel: [{ dessins: CLAVIER_OU_ECRAN, texte: 'Le clavier, ou l’écran, rien d’autre' }],
    bref: 'clavier ou écran',
    etapes: [
      { texte: 'Chantez-lui la chanson, puis écoutez-la dans l’application : il la reconnaît.', route: 'morceaux/au-clair-de-la-lune', bouton: 'Ouvrir le morceau' },
      { texte: 'Il joue, vous chantez. Les ronds allongés sont des notes longues : on compte « un, deux » ; le tout dernier, très long, jusqu’à quatre.' },
      { texte: 'Pour finir en jouant, sans instrument : l’ours et l’oiseau. Il écoute un son et dit s’il est grave ou aigu.', route: 'oreille', bouton: 'Ouvrir « L’ours et l’oiseau »' },
    ],
  },
  {
    numero: 7,
    titre: 'La ronde magique',
    materiel: [{ dessins: CLAVIER_OU_ECRAN, texte: 'Le clavier ou l’écran' }, GUITARE_AU_CHOIX],
    accorder: true,
    bref: 'clavier ou écran, guitare au choix',
    etapes: [
      { texte: 'Écoutez la ronde : quatre accords qui tournent, {Do}, {Sol}, {La}, {Fa}.', route: 'accords', bouton: 'Ouvrir la ronde magique' },
      { texte: 'Pendant que la ronde tourne, il appuie sur la touche de la couleur et du dessin affichés. Une seule touche : c’est lui le chef.' },
      { texte: 'Si vous avez un peu de temps pour vous : apprenez les accords à la guitare (version parent). Il jouera le chef au clavier pendant que vous l’accompagnez.' },
    ],
    surLEcran: {
      materiel: [{ ...LE_TELEPHONE, texte: `${LE_TELEPHONE.texte} : votre clavier ne sonne pas comme la ronde` }, GUITARE_AU_CHOIX],
      bref: 'écran ; guitare si vous voulez',
      etapes: [
        { texte: 'Écoutez la ronde : quatre accords qui tournent, {Do}, {Sol}, {La}, {Fa}.', route: 'accords', bouton: 'Ouvrir la ronde magique' },
        { texte: 'Pendant que la ronde tourne, il touche sur l’écran la touche de la couleur et du dessin affichés. Une seule touche : c’est lui le chef.' },
        { texte: 'Si vous avez un peu de temps pour vous : apprenez les accords à la guitare (version parent). Il jouera le chef sur l’écran pendant que vous l’accompagnez.' },
      ],
    },
    sansGuitare: {
      titre: 'La ronde magique',
      materiel: [{ dessins: CLAVIER_OU_ECRAN, texte: 'Le clavier ou l’écran, rien d’autre' }],
      bref: 'clavier ou écran',
      etapes: [
        { texte: 'Écoutez la ronde : quatre accords qui tournent, {Do}, {Sol}, {La}, {Fa}.', route: 'accords', bouton: 'Ouvrir la ronde magique' },
        { texte: 'Pendant que la ronde tourne, il appuie sur la touche de la couleur et du dessin affichés. Une seule touche : c’est lui le chef.' },
        { texte: 'Puis on échange : c’est vous le chef, et lui tape dans ses mains ou sur la guitare-jouet, comme un tambour.' },
      ],
      surLEcran: {
        materiel: [{ ...LE_TELEPHONE, texte: `${LE_TELEPHONE.texte} : votre clavier ne sonne pas comme la ronde` }],
        bref: 'le téléphone suffit',
        etapes: [
          { texte: 'Écoutez la ronde : quatre accords qui tournent, {Do}, {Sol}, {La}, {Fa}.', route: 'accords', bouton: 'Ouvrir la ronde magique' },
          { texte: 'Pendant que la ronde tourne, il touche sur l’écran la touche de la couleur et du dessin affichés. Une seule touche : c’est lui le chef.' },
          { texte: 'Puis on échange : c’est vous le chef, et lui tape dans ses mains ou sur la guitare-jouet, comme un tambour.' },
        ],
      },
    },
  },
  {
    numero: 8,
    titre: 'Le concert',
    materiel: [{ dessins: CLAVIER_OU_ECRAN, texte: 'Le clavier ou l’écran' }, GUITARE_ACCORDEE, UN_PUBLIC],
    accorder: true,
    bref: 'clavier ou écran, guitare',
    etapes: [
      { texte: 'Il choisit deux morceaux qu’il aime dans la liste.', route: 'morceaux', bouton: 'Voir les morceaux' },
      { texte: 'On annonce le morceau, il joue, on applaudit. C’est tout, et c’est beaucoup.' },
      { texte: 'Ensuite, les morceaux plus longs l’attendent : « Le petit train », « Ode à la joie », puis « Frère Jacques ».' },
    ],
    sansGuitare: {
      titre: 'Le concert',
      materiel: [{ dessins: CLAVIER_OU_ECRAN, texte: 'Le clavier ou l’écran' }, UN_PUBLIC],
      bref: 'clavier ou écran',
      etapes: [
        { texte: 'Il choisit deux morceaux qu’il aime dans la liste.', route: 'morceaux', bouton: 'Voir les morceaux' },
        { texte: 'On annonce le morceau, il joue, on applaudit. C’est tout, et c’est beaucoup.' },
        { texte: 'Ensuite, les morceaux plus longs l’attendent : « Ah ! vous dirai-je, maman », « Ode à la joie », puis « Frère Jacques ».' },
      ],
    },
  },
]

/** Les huit séances telles que cette famille les verra : avec une guitare-jouet, aucune ne demande de l'accorder ; avec un clavier décalé, la ronde se joue sur l'écran. */
export function seancesPour(guitareJouet: boolean, reperes: Reperes = reperesCourants(), clavierDecale = false): readonly Seance[] {
  if (!guitareJouet && reperes === 'gommettes' && !clavierDecale) return SEANCES
  return SEANCES.map((s) => {
    const variante = (guitareJouet ? s.sansGuitare : undefined) ?? (reperes === 'piano' ? s.avecLePiano : undefined)
    const choisie: Seance = variante ? { numero: s.numero, ...variante } : s
    return clavierDecale && choisie.surLEcran ? { ...choisie, ...choisie.surLEcran } : choisie
  })
}

/** Le matériel en une phrase, pour qui écoute l'écran : « la guitare, accordée avant ; deux gommettes : sur l’une, dessinez deux oreilles ». */
export const direMateriel = (choses: readonly Chose[]): string => choses.map((c) => c.texte.charAt(0).toLowerCase() + c.texte.slice(1)).join(' ; ')

/** Sans ce geste, la même séance reviendrait le lendemain (#143). */
const NOTER = 'Fini ? Notez-le : touchez « C’est fait pour aujourd’hui ».'

/** Les étapes à lire. La dernière dit de noter la séance, tant qu'elle ne l'est pas : le bouton est juste dessous. */
export function etapesALire(s: Seance, dejaFaite: boolean): readonly Etape[] {
  return dejaFaite ? s.etapes : s.etapes.map((e, i) => (i === s.etapes.length - 1 ? { ...e, texte: `${e.texte} ${NOTER}` } : e))
}

/**
 * L'écran d'où l'on revient sans rien avoir à lire de plus : il ne reste qu'à noter la séance.
 * Aucun si une étape reste à faire ensuite, loin de l'écran ou au choix (séances 7 et 8).
 */
export function derniereActivite(s: Seance): string | undefined {
  return s.etapes.filter((e) => !e.surLeMemeEcran).at(-1)?.route
}

const CLE = 'doremi.seances'
const CLE_JOUR = 'doremi.seance-du-jour'

export function lireSeancesFaites(stockage: Pick<Stockage, 'getItem'> | undefined = STOCKAGE): number[] {
  try {
    const brut: unknown = JSON.parse(stockage?.getItem(CLE) ?? '[]')
    return Array.isArray(brut) ? [...new Set(brut.filter((n): n is number => SEANCES.some((s) => s.numero === n)))].sort((a, b) => a - b) : []
  } catch {
    return []
  }
}

export function marquerSeance(numero: number, faite: boolean, stockage: Stockage | undefined = STOCKAGE): number[] {
  const faites = lireSeancesFaites(stockage).filter((n) => n !== numero)
  if (faite) faites.push(numero)
  faites.sort((a, b) => a - b)
  try {
    stockage?.setItem(CLE, JSON.stringify(faites))
  } catch {
    /* navigation privée */
  }
  try {
    // Décocher la séance finie aujourd'hui (cochée par erreur) : ce n'est plus « à demain ».
    if (!faite && lireDerniere(stockage)?.numero === numero) stockage?.removeItem(CLE_JOUR)
  } catch {
    /* navigation privée */
  }
  return faites
}

/** Le jour d'une date, à l'heure de l'appareil : « 2026-12-27 ». */
export function jour(date: Date): string {
  const deux = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${deux(date.getMonth() + 1)}-${deux(date.getDate())}`
}

/** La dernière séance finie par « C'est fait pour aujourd'hui », et quel jour. */
export interface Derniere {
  numero: number
  jour: string
}

export function lireDerniere(stockage: Stockage | undefined = STOCKAGE): Derniere | null {
  try {
    const brut: unknown = JSON.parse(stockage?.getItem(CLE_JOUR) ?? 'null')
    if (typeof brut !== 'object' || brut === null) return null
    const { numero, jour: j } = brut as Record<string, unknown>
    return typeof numero === 'number' && (numero === ENSUITE || SEANCES.some((s) => s.numero === numero)) && typeof j === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(j) ? { numero, jour: j } : null
  } catch {
    return null
  }
}

/** « C'est fait pour aujourd'hui » : la séance est cochée, et le jour est retenu. */
export function finirPourAujourdhui(numero: number, aujourdhui: string, stockage: Stockage | undefined = STOCKAGE): number[] {
  // Celle d'après les huit ne se coche pas : elle revient chaque jour (lot 21).
  const faites = numero === ENSUITE ? lireSeancesFaites(stockage) : marquerSeance(numero, true, stockage)
  try {
    stockage?.setItem(CLE_JOUR, JSON.stringify({ numero, jour: aujourdhui }))
  } catch {
    /* navigation privée : on reproposera une séance, rien de grave */
  }
  return faites
}

export function effacerSeances(stockage: Stockage | undefined = STOCKAGE): void {
  effacerEnsuite(stockage)
  try {
    stockage?.removeItem(CLE)
  } catch {
    /* rien à effacer */
  }
  try {
    stockage?.removeItem(CLE_JOUR)
  } catch {
    /* rien à effacer */
  }
}

/** La première séance pas encore faite ; quand tout est fait, la dernière. */
export function seanceDuJour(faites: readonly number[], liste: readonly Seance[] = SEANCES): Seance {
  return liste.find((s) => !faites.includes(s.numero)) ?? liste[liste.length - 1]!
}

/**
 * Où en est la famille aujourd'hui. Une séance par jour : après « C'est fait
 * pour aujourd'hui », on dit « à demain » jusqu'au lendemain — la suivante
 * reste ouvrable à la demande, mais on ne la pousse pas. Les huit faites, `ensuite`
 * est la séance composée pour ce jour (`ensuite.ts`).
 */
export type Programme =
  | { quoi: 'a-faire'; seance: Seance }
  | { quoi: 'a-demain'; prochaine: Seance | null }
  | { quoi: 'tout-fait'; seance: Seance }

export function programme(faites: readonly number[], derniere: Derniere | null, aujourdhui: string, liste: readonly Seance[] = SEANCES, ensuite?: () => Seance): Programme {
  const toutFait = liste.every((s) => faites.includes(s.numero))
  const prochaine = seanceDuJour(faites, liste)
  if (derniere && derniere.jour === aujourdhui && (derniere.numero === ENSUITE || faites.includes(derniere.numero))) return { quoi: 'a-demain', prochaine: toutFait ? null : prochaine }
  return toutFait ? { quoi: 'tout-fait', seance: ensuite?.() ?? prochaine } : { quoi: 'a-faire', seance: prochaine }
}

export function seance(numero: number, liste: readonly Seance[] = SEANCES): Seance | undefined {
  return liste.find((s) => s.numero === numero)
}
