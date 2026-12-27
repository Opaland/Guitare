/**
 * Les morceaux : très courts, peu de notes, une couleur par note.
 *
 * Au clavier, tout tient sur six touches blanches voisines, du Do du milieu
 * au La : une main de 4 ans n'a pas à se déplacer, et un petit clavier
 * d'enfant les a toujours. Seule exception, le « ding, daing, dong » de Frère
 * Jacques descend au Sol grave — et l'application accepte l'autre Sol. À la guitare, seulement des cordes à vide : à
 * 4 ans, appuyer sur une case d'une main et pincer de l'autre viendra plus tard.
 *
 * Les mélodies « traditionnelles » et « classiques » (Beethoven, Pierpont) sont du domaine public,
 * et vérifiées note à note sur une partition trouvée en ligne (`docs/MELODIES.md`, `melodies.test.ts`) ; les « jeux » sont
 * écrits pour l'application.
 */
export interface Note {
  midi: number
  /** Durée en temps : 1 = une pulsation, 2 = une note longue, 1.5 = un peu longue (pointée), 0.5 = une courte. */
  temps: number
}

export interface Morceau {
  id: string
  titre: string
  instrument: 'clavier' | 'guitare'
  /** 1 = le tout premier ; ensuite, de plus en plus difficile. */
  niveau: number
  origine: 'traditionnel' | 'classique' | 'jeu'
  /** Pulsations par minute pour « Écouter ». */
  tempo: number
  /** Une ligne à l'écran par phrase. */
  lignes: Note[][]
  /**
   * Ce que le parent chante, une chaîne par ligne et une syllabe par note (`syllabes`).
   * Domaine public seulement, recopié d'une source (`docs/MELODIES.md`).
   */
  paroles?: string[]
  /** Ce que le parent fait pendant que l'enfant joue. */
  pourLeParent: string
  /** Le même conseil quand la guitare est un jouet : le morceau se joue sur les cordes de l'écran. */
  aLEcran?: string
}

const HAUTEURS: Record<string, number> = { sol0: 55, si0: 59, do: 60, re: 62, mi: 64, fa: 65, sol: 67, la: 69, MI: 40 }

/**
 * Écriture compacte : « do re mi- » ; un tiret allonge la note (2 temps),
 * deux tirets font 4 temps, un plus fait 1 temps ½, un point la raccourcit (½ temps).
 * `MI` est la grosse corde de Mi de la guitare, `sol0` et `si0` ses cordes de Sol et de Si.
 */
export function phrase(texte: string): Note[] {
  return texte
    .trim()
    .split(/\s+/)
    .map((mot) => {
      const m = /^([A-Za-z0]+)(--|-|\+|\.)?$/.exec(mot)
      const midi = m ? HAUTEURS[m[1]!] : undefined
      if (!m || midi === undefined) throw new Error(`Note inconnue : « ${mot} »`)
      return { midi, temps: m[2] === '--' ? 4 : m[2] === '-' ? 2 : m[2] === '+' ? 1.5 : m[2] === '.' ? 0.5 : 1 }
    })
}

/**
 * « Dor- mez-- vous_? » : une syllabe par note. `-` coupe un mot, `--` est un vrai trait d'union,
 * `_` garde deux mots (ou un signe) sur la même note. Une syllabe coupée garde son trait, comme sur une partition.
 */
export function syllabes(ligne: string): string[] {
  return ligne.split(' ').map((s) => s.replace('--', '-').replaceAll('_', '\u00a0'))
}

/** Les paroles telles qu'on les lit, d'une traite. */
export function direParoles(paroles: readonly string[]): string {
  return paroles.join(' ').replaceAll('-- ', '\0').replaceAll('- ', '').replaceAll('\0', '-').replaceAll('_', '\u00a0')
}

/** Les mots d'une ligne seule, complétés : « À la clai- » se lit « À la claire ». */
export function motsDeLaLigne(paroles: readonly string[], ligne: number): string {
  const mots = paroles.map((l) => l.split(' '))
  const avant = mots.slice(0, ligne).flat()
  const apres = mots.slice(ligne + 1).flat()
  const dedans = [...mots[ligne]!]
  while (avant.at(-1)?.endsWith('-')) dedans.unshift(avant.pop()!)
  while (dedans.at(-1)!.endsWith('-') && apres.length > 0) dedans.push(apres.shift()!)
  return direParoles(dedans)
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
    paroles: ['Cou- cou,', 'cou- cou,', 'où es-- tu_?'],
    pourLeParent:
      'Deux touches seulement : {Sol}, {Mi}. Chantez avec lui en jouant : les paroles sont sous les ronds, pour vous. Un seul doigt suffit, n’importe lequel.',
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
      'Trois touches voisines : {Mi}, {Ré}, {Do}. La troisième ligne va deux fois plus vite : tapez dans vos mains pour donner la vitesse.',
  },
  {
    id: 'au-clair-de-la-lune',
    titre: 'Au clair de la lune',
    instrument: 'clavier',
    niveau: 3,
    origine: 'traditionnel',
    tempo: 80,
    lignes: lignes('do do do re', 'mi- re-', 'do mi re re', 'do--'),
    paroles: ['Au clair de la', 'lu- ne,', 'Mon a- mi Pier-', 'rot,'],
    pourLeParent:
      'Toujours trois touches. Chantez les paroles, sous les ronds, pendant qu’il joue : il retrouve la chanson qu’il connaît, c’est ce qui le fait recommencer.',
  },
  {
    id: 'ah-vous-dirai-je-maman',
    titre: 'Ah ! vous dirai-je, maman',
    instrument: 'clavier',
    niveau: 4,
    origine: 'traditionnel',
    tempo: 80,
    lignes: lignes('do do sol sol', 'la la sol-', 'fa fa mi mi', 're re do-'),
    paroles: ['Ah_! vous di- rai--', 'je, ma- man,', 'Ce qui cau- se', 'mon tour- ment_?'],
    pourLeParent:
      'Six touches, et un grand saut du {Do} au {Sol} au début : montrez-le-lui d’abord. Un doigt de chaque main, c’est très bien.',
  },
  {
    id: 'frere-jacques',
    titre: 'Frère Jacques',
    instrument: 'clavier',
    niveau: 5,
    origine: 'traditionnel',
    tempo: 84,
    lignes: lignes('do re mi do', 'do re mi do', 'mi fa sol-', 'mi fa sol-', 'sol. la. sol. fa. mi do', 'sol. la. sol. fa. mi do', 'do sol0 do-', 'do sol0 do-'),
    paroles: ['Frè- re Jac- ques,', 'Frè- re Jac- ques,', 'Dor- mez-- vous_?', 'Dor- mez-- vous_?', 'Son- nez les ma- ti- nes_!', 'Son- nez les ma- ti- nes_!', 'Ding, daing, dong_!', 'Ding, daing, dong_!'],
    pourLeParent:
      'Un long morceau : une ligne par jour suffit, chaque ligne terminée allume une petite étoile. Chaque ligne est écrite deux fois. Le Sol de « ding, daing, dong » est le Sol grave, à gauche du Do ; si le clavier ne l’a pas, le {Sol} habituel marche aussi.',
  },
  {
    id: 'ode-a-la-joie',
    titre: 'Ode à la joie',
    instrument: 'clavier',
    niveau: 6,
    origine: 'classique',
    tempo: 96,
    lignes: lignes('mi mi fa sol', 'sol fa mi re', 'do do re mi', 'mi+ re. re-', 'mi mi fa sol', 'sol fa mi re', 'do do re mi', 're+ do. do-'),
    pourLeParent:
      'De Beethoven. Les notes se suivent presque toujours, comme dans un escalier : cinq touches, un doigt sur chacune si sa main est assez grande. La seconde moitié est la même que la première, sauf la fin.',
  },
  {
    id: 'vive-le-vent',
    titre: 'Vive le vent (Jingle Bells)',
    instrument: 'clavier',
    niveau: 7,
    origine: 'classique',
    tempo: 120,
    lignes: lignes(
      'mi mi mi-', 'mi mi mi-', 'mi sol do+ re. mi--', 'fa fa fa+ fa.', 'fa mi mi mi. mi.', 'mi re re mi', 're- sol-',
      'mi mi mi-', 'mi mi mi-', 'mi sol do+ re. mi--', 'fa fa fa+ fa.', 'fa mi mi mi. mi.', 'sol sol fa re do--',
    ),
    pourLeParent:
      'Le refrain. Commencez par la première ligne seule : une seule touche, le {Mi}, et tout le monde reconnaît la chanson. Une cuillère contre un gobelet en métal fait le grelot. Les paroles françaises ne sont pas libres de droits : l’application ne les écrit pas.',
  },
  {
    id: 'a-la-claire-fontaine',
    titre: 'À la claire fontaine',
    instrument: 'clavier',
    niveau: 8,
    origine: 'traditionnel',
    tempo: 126,
    lignes: lignes(
      'do- do mi', 'mi re mi re', 'do- do mi', 'mi re mi-', 'mi- mi re', 'do mi sol mi', 'sol- sol mi', 'do mi re-',
      'do- do mi', 'mi re. do. mi do', 'mi- mi re. do.', 'mi re do-',
    ),
    paroles: [
      'À la clai-', 're fon- tai- ne,', 'M’en al- lant', 'pro- me- ner,', 'J’ai trou- vé', 'l’eau si bel- le', 'Que je m’y', 'suis bai- gnée.', 'Il y_a long-', 'temps que je t’ai- me,', 'Ja- mais je ne', 't’ou- blie- rai_!',
    ],
    pourLeParent:
      'Quatre touches : {Do}, {Ré}, {Mi}, {Sol}. Les huit premières lignes sont le couplet, les quatre dernières « Il y a longtemps que je t’aime ». Une ligne par jour suffit. La fin est la plus rapide : laissez-lui le début, et jouez-la vous-même.',
  },
  {
    id: 'jai-du-bon-tabac',
    titre: 'J’ai du bon tabac',
    instrument: 'clavier',
    niveau: 9,
    origine: 'traditionnel',
    tempo: 80,
    lignes: lignes(
      'do. re. mi. do. re', 're. mi. fa fa mi mi', 'do. re. mi. do. re', 're. mi. fa sol do-',
      'sol sol. fa. mi', 're. mi. fa sol re-', 'sol sol. fa. mi', 're. mi. fa sol re-',
      'do. re. mi. do. re', 're. mi. fa fa mi mi', 'do. re. mi. do. re', 're. mi. fa sol do-',
    ),
    paroles: [
      'J’ai du bon ta- bac', 'dans ma ta- ba- tiè- re,', 'J’ai du bon ta- bac,', 'tu n’en au- ras pas.', 'J’en ai du fin', 'et du bien râ- pé,', 'Mais ce n’est pas', 'pour ton vi- lain nez_!', 'J’ai du bon ta- bac', 'dans ma ta- ba- tiè- re,', 'J’ai du bon ta- bac,', 'tu n’en au- ras pas.',
    ],
    pourLeParent:
      'Une ligne par jour suffit. Les petits ronds vont deux fois plus vite : jouez-le d’abord lentement en le chantant. Les quatre dernières lignes sont les mêmes que les quatre premières.',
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
    aLEcran: 'Deux cordes : la plus grosse (l’ours) et la plus fine (la souris). Il les touche sur l’écran ; faites la grosse voix et la petite voix avec lui.',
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
      'Les trois cordes fines, celles des gommettes {Sol}, {Si} et {Mi}. On monte, on redescend. Rien à appuyer de la main gauche.',
    aLEcran: 'Les trois cordes fines : {Sol}, {Si} et {Mi}. On monte, on redescend, en les touchant sur l’écran.',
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

/** Les numéros (à partir de 1) des lignes à apprendre : ni une ligne qui en répète une autre, ni une note seule. */
export function lignesDifferentes(m: Morceau): number[] {
  const textes = m.lignes.map((l) => l.map((n) => `${n.midi}:${n.temps}`).join(' '))
  return textes.flatMap((t, i) => (textes.indexOf(t) === i && m.lignes[i]!.length > 1 ? [i + 1] : []))
}

/** Le morceau suivant du même instrument, s'il y en a un. */
export function suivant(m: Morceau): Morceau | undefined {
  return MORCEAUX.filter((x) => x.instrument === m.instrument && x.niveau > m.niveau).sort((a, b) => a.niveau - b.niveau)[0]
}
