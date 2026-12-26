/**
 * Les morceaux : très courts, peu de notes, une couleur par note.
 *
 * Au clavier, tout tient sur six touches blanches voisines, du Do du milieu
 * au La : une main de 4 ans n'a pas à se déplacer, et un petit clavier
 * d'enfant les a toujours. Seule exception, le « ding, dang, dong » de Frère
 * Jacques descend au Sol grave — et l'application accepte l'autre Sol. À la guitare, seulement des cordes à vide : à
 * 4 ans, appuyer sur une case d'une main et pincer de l'autre viendra plus tard.
 *
 * Les mélodies « traditionnelles » sont du domaine public ; les « jeux » sont
 * écrits pour l'application.
 */
export interface Note {
  midi: number
  /** Durée en temps : 1 = une pulsation, 2 = une note longue, 0.5 = une courte. */
  temps: number
}

export interface Morceau {
  id: string
  titre: string
  instrument: 'clavier' | 'guitare'
  /** 1 = le tout premier, 5 = le plus long. */
  niveau: number
  origine: 'traditionnel' | 'jeu'
  /** Pulsations par minute pour « Écouter ». */
  tempo: number
  /** Une ligne à l'écran par phrase. */
  lignes: Note[][]
  /** Ce que le parent fait pendant que l'enfant joue. */
  pourLeParent: string
}

const HAUTEURS: Record<string, number> = { sol0: 55, si0: 59, do: 60, re: 62, mi: 64, fa: 65, sol: 67, la: 69, MI: 40 }

/**
 * Écriture compacte : « do re mi- » ; un tiret allonge la note (2 temps),
 * deux tirets font 4 temps, un point la raccourcit (½ temps).
 * `MI` est la grosse corde de Mi de la guitare, `sol0` et `si0` ses cordes de Sol et de Si.
 */
export function phrase(texte: string): Note[] {
  return texte
    .trim()
    .split(/\s+/)
    .map((mot) => {
      const m = /^([A-Za-z0]+)(--|-|\.)?$/.exec(mot)
      const midi = m ? HAUTEURS[m[1]!] : undefined
      if (!m || midi === undefined) throw new Error(`Note inconnue : « ${mot} »`)
      return { midi, temps: m[2] === '--' ? 4 : m[2] === '-' ? 2 : m[2] === '.' ? 0.5 : 1 }
    })
}

const lignes = (...phrases: string[]) => phrases.map(phrase)

export const MORCEAUX: readonly Morceau[] = [
  {
    id: 'coucou',
    titre: 'Coucou !',
    instrument: 'clavier',
    niveau: 1,
    origine: 'jeu',
    tempo: 76,
    lignes: lignes('sol mi-', 'sol mi-', 'sol sol mi-'),
    pourLeParent:
      'Deux touches seulement : bleu, jaune. Chantez « cou-cou » avec lui en jouant. Un seul doigt suffit, n’importe lequel.',
  },
  {
    id: 'mi-re-do',
    titre: 'Je descends l’escalier',
    instrument: 'clavier',
    niveau: 2,
    origine: 'traditionnel',
    tempo: 76,
    lignes: lignes('mi re do-', 'mi re do-', 'do. do. do. do. re. re. re. re.', 'mi re do-'),
    pourLeParent:
      'Trois touches voisines : jaune, orange, rouge. La troisième ligne va deux fois plus vite : tapez dans vos mains pour donner la vitesse.',
  },
  {
    id: 'au-clair-de-la-lune',
    titre: 'Au clair de la lune',
    instrument: 'clavier',
    niveau: 3,
    origine: 'traditionnel',
    tempo: 80,
    lignes: lignes('do do do re', 'mi- re-', 'do mi re re', 'do--'),
    pourLeParent:
      'Toujours trois touches. Chantez les paroles pendant qu’il joue : il retrouve la chanson qu’il connaît, c’est ce qui le fait recommencer.',
  },
  {
    id: 'ah-vous-dirai-je-maman',
    titre: 'Ah ! vous dirai-je, maman',
    instrument: 'clavier',
    niveau: 4,
    origine: 'traditionnel',
    tempo: 80,
    lignes: lignes('do do sol sol', 'la la sol-', 'fa fa mi mi', 're re do-'),
    pourLeParent:
      'Six touches, et un grand saut du rouge au bleu au début : montrez-le-lui d’abord. Un doigt de chaque main, c’est très bien.',
  },
  {
    id: 'frere-jacques',
    titre: 'Frère Jacques',
    instrument: 'clavier',
    niveau: 5,
    origine: 'traditionnel',
    tempo: 84,
    lignes: lignes('do re mi do', 'do re mi do', 'mi fa sol-', 'mi fa sol-', 'sol. la. sol. fa. mi do', 'sol. la. sol. fa. mi do', 'do sol0 do-', 'do sol0 do-'),
    pourLeParent:
      'Le plus long : une ligne par jour suffit, chaque ligne terminée allume une petite étoile. Chaque ligne est écrite deux fois. Le Sol de « ding, dang, dong » est le Sol grave, à gauche du Do ; si le clavier ne l’a pas, le Sol bleu habituel marche aussi.',
  },
  {
    id: 'grosse-voix-petite-voix',
    titre: 'La grosse voix et la petite voix',
    instrument: 'guitare',
    niveau: 1,
    origine: 'jeu',
    tempo: 66,
    lignes: lignes('MI MI mi mi', 'MI mi MI-'),
    pourLeParent:
      'Deux cordes : la plus grosse (l’ours) et la plus fine (la souris). Guitare à plat sur ses genoux ou tenue par vous, il pince avec le pouce.',
  },
  {
    id: 'escalier-trois-cordes',
    titre: 'L’escalier des trois cordes',
    instrument: 'guitare',
    niveau: 2,
    origine: 'jeu',
    tempo: 66,
    lignes: lignes('sol0 si0 mi-', 'mi si0 sol0-', 'sol0 sol0 si0 si0', 'mi--'),
    pourLeParent:
      'Les trois cordes fines, celles des gommettes bleue, rose et jaune. On monte, on redescend. Rien à appuyer de la main gauche.',
  },
  {
    id: 'petit-train',
    titre: 'Le petit train',
    instrument: 'guitare',
    niveau: 3,
    origine: 'jeu',
    tempo: 72,
    lignes: lignes('sol0 sol0 si0 si0', 'mi mi si0-', 'sol0 sol0 si0 si0', 'mi si0 sol0-'),
    pourLeParent:
      'Le même jeu que l’escalier, en rythme de train : « tchou-tchou » sur chaque corde. Régulier vaut mieux que vite.',
  },
]

export function morceau(id: string): Morceau | undefined {
  return MORCEAUX.find((m) => m.id === id)
}

export function notesDe(m: Morceau): Note[] {
  return m.lignes.flat()
}

/** Le morceau suivant du même instrument, s'il y en a un. */
export function suivant(m: Morceau): Morceau | undefined {
  return MORCEAUX.filter((x) => x.instrument === m.instrument && x.niveau > m.niveau).sort((a, b) => a.niveau - b.niveau)[0]
}
