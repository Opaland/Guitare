/**
 * Les morceaux : très courts, peu de notes, une couleur par note.
 *
 * Au clavier, tout tient sur six touches blanches voisines, du Do du milieu
 * au La : une main de 4 ans n'a pas à se déplacer, et un petit clavier
 * d'enfant les a toujours. Des exceptions : quelques airs descendent au Si ou au Sol
 * graves — et l'application accepte l'autre Si, l'autre Sol —, d'autres montent, au plus
 * jusqu'au Fa aigu, dernière touche du piano de la famille (l'écran ajoute une rangée). À la guitare, seulement des cordes à vide : à
 * 4 ans, appuyer sur une case d'une main et pincer de l'autre viendra plus tard.
 *
 * Les mélodies « traditionnelles » et « classiques » (Beethoven, Pierpont) sont du domaine public,
 * et vérifiées note à note sur une partition trouvée en ligne (`docs/MELODIES.md`, `melodies.test.ts`) ; les « jeux » sont
 * écrits pour l'application.
 */
export interface Note {
  midi: number
  /** Durée en temps : 1 = une pulsation, 2 = une note longue, 2.5 = longue et un peu plus, 1.5 = un peu longue (pointée), 0.5 = une courte. */
  temps: number
}

export interface Morceau {
  id: string
  titre: string
  /** Un air de Noël : un sapin le signale dans la liste (#205). */
  noel?: true
  instrument: 'clavier' | 'guitare'
  /** 1 = le tout premier ; ensuite, de plus en plus difficile. Calculé (`parDifficulte`), jamais écrit à la main. */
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

type SansNiveau = Omit<Morceau, 'niveau'>

const HAUTEURS: Record<string, number> = { sol0: 55, si0: 59, do: 60, re: 62, mi: 64, fa: 65, sol: 67, la: 69, si: 71, do2: 72, re2: 74, mi2: 76, fa2: 77, MI: 40 }

/**
 * Écriture compacte : « do re mi- » ; un tiret allonge la note (2 temps),
 * deux tirets font 4 temps, un plus fait 1 temps ½, un tiret et un plus 2 temps ½,
 * un point la raccourcit (½ temps), « :3 » fait 3 temps. `do2` est le Do aigu, au-dessus du La.
 * `MI` est la grosse corde de Mi de la guitare, `sol0` et `si0` ses cordes de Sol et de Si.
 */
export function phrase(texte: string): Note[] {
  return texte
    .trim()
    .split(/\s+/)
    .map((mot) => {
      const m = /^([A-Za-z02]+)(--|-\+|-|\+|\.|:[356])?$/.exec(mot)
      const midi = m ? HAUTEURS[m[1]!] : undefined
      if (!m || midi === undefined) throw new Error(`Note inconnue : « ${mot} »`)
      return { midi, temps: m[2]?.startsWith(':') ? Number(m[2][1]) : m[2] === '--' ? 4 : m[2] === '-+' ? 2.5 : m[2] === '-' ? 2 : m[2] === '+' ? 1.5 : m[2] === '.' ? 0.5 : 1 }
    })
}

/**
 * « Dor- mez-- vous_? » : une syllabe par note. `-` coupe un mot, `--` est un vrai trait d'union,
 * `_` garde deux mots (ou un signe) sur la même note, `~` tient la syllabe d'avant sur une note de plus. Une syllabe coupée garde son trait, comme sur une partition.
 */
export function syllabes(ligne: string): string[] {
  return ligne.split(' ').map((s) => (s === '~' ? '' : s).replace('--', '-').replaceAll('_', '\u00a0'))
}

/** Les paroles telles qu'on les lit, d'une traite. */
export function direParoles(paroles: readonly string[]): string {
  return paroles.join(' ').replaceAll(' ~', '').replaceAll('-- ', '\0').replaceAll('- ', '').replaceAll('\0', '-').replaceAll('_', '\u00a0')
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

/** Dans l'ordre où ils ont été ajoutés ; celui de l'écran est `MORCEAUX`. */
const RECUEIL: readonly SansNiveau[] = [
  {
    id: 'coucou',
    titre: 'Coucou !',
    instrument: 'clavier',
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
    origine: 'classique',
    tempo: 96,
    lignes: lignes('mi mi fa sol', 'sol fa mi re', 'do do re mi', 'mi+ re. re-', 'mi mi fa sol', 'sol fa mi re', 'do do re mi', 're+ do. do-'),
    pourLeParent:
      'De Beethoven. Les notes se suivent presque toujours, comme dans un escalier : cinq touches, un doigt sur chacune si sa main est assez grande. La seconde moitié est la même que la première, sauf la fin.',
  },
  {
    id: 'vive-le-vent',
    titre: 'Vive le vent (Jingle Bells)',
    noel: true,
    instrument: 'clavier',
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
    id: 'dodo-lenfant-do',
    titre: 'Dodo, l’enfant do',
    instrument: 'clavier',
    origine: 'traditionnel',
    tempo: 60,
    lignes: lignes('re do re. re. do', 're. mi. fa. mi. re. mi. do'),
    paroles: ['Do do l’en- fant do,', 'l’en- fant dor- mi- ra tan- tôt_;'],
    pourLeParent:
      'Deux lignes, très lentes. Quatre touches voisines : {Do}, {Ré}, {Mi}, {Fa}. C’est un bon dernier morceau avant d’aller dormir.',
  },
  {
    id: 'ainsi-font',
    titre: 'Ainsi font, font, font',
    instrument: 'clavier',
    origine: 'traditionnel',
    tempo: 100,
    lignes: lignes('do. mi. sol la sol', 'do. do. re. fa. mi. re. mi. do.', 'do. mi. sol la sol', 'do. do. re. fa. mi. re. do'),
    paroles: ['Ain- si font, font, font', 'Les pe- ti- tes ma- rion- net- tes,', 'Ain- si font, font, font', 'Trois p’tits tours Et puis s’en vont.'],
    pourLeParent:
      'Les six touches servent toutes. Les lignes 1 et 3 sont les mêmes : commencez par elles, en faisant les marionnettes avec les mains.',
  },
  {
    id: 'dansons-la-capucine',
    titre: 'Dansons la capucine',
    instrument: 'clavier',
    origine: 'traditionnel',
    tempo: 90,
    lignes: lignes('do re. re. sol. sol. mi. mi.', 'do re. re. sol. sol. mi', 'do re. re. sol. sol. mi. mi.', 'do re. re. sol. sol. do'),
    paroles: ['Dan- sons la ca- pu- ci- ne', 'Y’a pas de pain chez nous_!', 'Y’en a chez la voi- si- ne', 'Mais ce n’est pas pour nous.'],
    pourLeParent:
      'Les quatre lignes commencent pareil, seule la fin change. Après la dernière note, criez « Youh ! » et accroupissez-vous ensemble, comme dans la ronde.',
  },
  {
    id: 'fais-dodo-colas',
    titre: 'Fais dodo Colas',
    instrument: 'clavier',
    origine: 'traditionnel',
    tempo: 80,
    lignes: lignes(
      'mi re. do do. re.', 'do. re. mi do.', 'mi re. do do. re. mi. re. do',
      'sol. sol. fa. mi. re', 'sol. sol. fa. mi. re', 'sol. sol. fa. mi. re.', 're. re. sol. fa. mi. re+',
      'mi re. do do. re.', 'do. re. mi do.', 'mi re. do do. re. mi. re. do',
    ),
    paroles: [
      'Fais do- do Co- las', 'mon p’tit frè- re,', 'Fais do- do t’au- ras du lo- lo.',
      'Ma- man est en haut', 'qui fait du gâ- teau,', 'Pa- pa est en bas', 'qui fait du cho- co- lat.',
      'Fais do- do Co- las', 'mon p’tit frè- re,', 'Fais do- do t’au- ras du lo- lo.',
    ],
    pourLeParent:
      'Une berceuse : chantez-la doucement. Les trois premières lignes n’ont que trois touches, {Do}, {Ré}, {Mi}, et elles reviennent à la fin. Celles du milieu montent jusqu’au {Sol} : gardez-les pour un autre jour.',
  },
  {
    id: 'il-etait-une-bergere',
    titre: 'Il était une bergère',
    instrument: 'clavier',
    origine: 'traditionnel',
    tempo: 110,
    lignes: lignes(
      'do. fa sol. la sol. fa+ fa', 'do. re re. do.', 'do. do. re re. do', 'do. fa sol. la sol. fa+ fa',
      'do2. la fa. sol do. fa fa. fa', 'do2. la fa. sol do. fa-',
    ),
    paroles: [
      'Il é- tait un’ ber- gè- re,', 'Et ron ron ron,', 'Pe- tit pa- ta- pon,', 'Il é- tait un’ ber- gè- re',
      'Qui gar- dait ses mou- tons, ron ron,', 'Qui gar- dait ses mou- tons.',
    ],
    pourLeParent:
      'Une nouvelle touche, tout à droite : le Do aigu, sur la seconde rangée à l’écran. Sur le vrai clavier, c’est le Do suivant, huit touches blanches en comptant le premier. Jouez les deux dernières lignes vous-même tant qu’il le faut.',
  },
  {
    id: 'le-bon-roi-dagobert',
    titre: 'Le bon roi Dagobert',
    instrument: 'clavier',
    origine: 'traditionnel',
    tempo: 100,
    lignes: lignes(
      'mi. mi re. re do. do+', 're+ mi. fa. mi. re. do. re. re-+', 'mi. mi re. re do. do+', 're+ mi. fa. mi. re. do. re. do-',
      'do. re. mi mi. mi. fa. sol.', 're re. re. do. re.', 'mi mi. mi. fa. sol. re re. re',
      'mi. mi re. re do. do+', 're+ mi. fa. mi. re. do. re. do-',
    ),
    paroles: [
      'Le bon roi Da- go- bert', 'A- vait sa cu- lotte à l’en- vers_!', 'Le bon roi Da- go- bert', 'A- vait sa cu- lotte à l’en- vers_;',
      'Le grand Saint É- loi Lui dit_:', 'ô mon roi_! Vo- tre', 'Ma- jes- té Est mal cu- lot- té.',
      '«_C’est vrai, lui dit le roi,', 'Je vais la re- met- tre_à l’en- droit._»',
    ],
    pourLeParent:
      'La première ligne n’a que trois touches, {Mi}, {Ré}, {Do}, et elle revient trois fois : une ligne par jour suffit.',
  },
  {
    id: 'a-paris-petit-cheval-gris',
    titre: 'À Paris, sur un petit cheval gris',
    instrument: 'clavier',
    origine: 'traditionnel',
    tempo: 160,
    lignes: lignes('do mi re-', 'do mi re-', 'do mi re fa', 'mi re do-'),
    paroles: ['À Pa- ris,', 'à Pa- ris', 'Sur un pe- tit', 'che- val gris.'],
    pourLeParent:
      'Quatre touches voisines : {Do}, {Ré}, {Mi}, {Fa}. Les deux premières lignes sont les mêmes. Prenez-le sur vos genoux et faites le cheval avant de jouer.',
  },
  {
    id: 'savez-vous-planter-les-choux',
    titre: 'Savez-vous planter les choux',
    instrument: 'clavier',
    origine: 'traditionnel',
    tempo: 210,
    lignes: lignes(
      'do- mi sol- do2', 'sol- mi do:3', 'si0- do re- re', 'do- re mi- do',
      'do- mi sol- do2', 'sol- mi do:3', 'si0- do re- fa', 'mi- re do-',
    ),
    paroles: [
      'Sa- vez-- vous plan-', 'ter les choux,', 'À la mo- de,', 'à la mo- de,',
      'Sa- vez-- vous plan-', 'ter les choux,', 'À la mo- de', 'de chez nous_?',
    ],
    pourLeParent:
      'Une chanson à gestes : on plante les choux avec la main, le pied, le coude, le nez. Elle monte au Do aigu, sur la seconde rangée à l’écran. Le Si de « à la mode » s’écrit sous le Do ; si le clavier ne l’a pas, jouez vous-même l’autre {Si}, à droite.',
  },
  {
    id: 'une-poule-sur-un-mur',
    titre: 'Une poule sur un mur',
    instrument: 'clavier',
    origine: 'traditionnel',
    tempo: 170,
    lignes: lignes(
      'do2 do2 do2- sol-', 'la la sol-', 'do2 do2 do2- sol-', 'la la sol-',
      'do2 re2 mi2-', 're2 re2 sol-', 'do2 si. do2. la re2', 'do2 si do2-',
    ),
    paroles: [
      'U- ne pou- le', 'sur un mur,', 'Qui pi- co- tait', 'du pain dur,',
      'Pi- co- ti,', 'pi- co- ta,', 'Lèv’ la ~ queue et', 'puis s’en va.',
    ],
    pourLeParent:
      'Tout se joue à droite du clavier, du {Sol} au Mi aigu. Les lignes 1 et 3 sont les mêmes, les lignes 2 et 4 aussi. L’avant-dernière va vite, jouez-la vous-même au début. Sur un petit clavier, la même note plus à gauche marche aussi.',
  },
  {
    id: 'il-court-le-furet',
    titre: 'Il court, il court, le furet',
    instrument: 'clavier',
    origine: 'traditionnel',
    tempo: 100,
    lignes: lignes(
      'do. fa. sol. la sol. sol. re', 'fa. mi. re. do. re. mi. fa.', 'do. fa. sol. la sol. sol. re', 'fa. mi. re. do. re. mi. fa',
      'fa. mi. re. do. re. mi. fa', 'fa. mi. re. do. re. mi. fa. fa.', 'fa. mi. re. do. re. mi. fa', 'fa. mi. re. do. re. mi. fa.',
      'do. fa. sol. la sol. sol. re', 'fa. mi. re. do. re. mi. fa.', 'do. fa. sol. la sol. sol. re', 'fa. mi. re. do. re. mi. fa',
    ),
    paroles: [
      'Il court, il court le fu- ret,', 'Le fu- ret du bois, Mes dam’s,', 'Il court, il court le fu- ret,', 'Le fu- ret du bois jo- li.',
      'Il a pas- sé par i- ci', 'Le fu- ret du bois, Mes da- mes,', 'Il a pas- sé par i- ci', 'Le fu- ret du bois jo- li_!',
      'Il court, il court le fu- ret,', 'Le fu- ret du bois, Mes dam’s,', 'Il court, il court le fu- ret,', 'Le fu- ret du bois jo- li.',
    ],
    pourLeParent:
      'Douze lignes, mais deux airs seulement : « il court, il court » et « le furet du bois », qui descend de {Fa} à {Do} et remonte, une touche après l’autre. Commencez par celui-là. Cachez un petit objet dans une main : c’est le furet.',
  },
  {
    id: 'douce-nuit',
    titre: 'Douce nuit',
    noel: true,
    instrument: 'clavier',
    origine: 'classique',
    tempo: 120,
    lignes: lignes(
      'sol+ la. sol mi:3', 'sol+ la. sol mi:3', 're2- re2 si:3', 'do2- do2 sol:3', 'la- la do2+ si. la', 'sol+ la. sol mi:3',
      'la- la do2+ si. la', 'sol+ la. sol mi:3', 're2- re2 fa2+ re2. si', 'do2:3 mi2-', 'do2+ sol. mi', 'sol+ fa. re do:5',
    ),
    pourLeParent:
      'De Franz Xaver Gruber. Toutes les touches blanches du piano servent, du premier {Do} au Fa aigu : jouez avec lui. La première ligne, {Sol}, {La}, {Sol}, {Mi}, revient quatre fois : c’est la sienne, les autres sont pour vous. Sur un petit clavier, la même note plus à gauche marche aussi. L’application n’écrit pas les paroles françaises : leur auteur n’est pas vérifié.',
  },
  {
    id: 'il-etait-un-petit-navire',
    titre: 'Il était un petit navire',
    instrument: 'clavier',
    origine: 'traditionnel',
    tempo: 192,
    lignes: lignes(
      'si si si re- si-', 'do2 si si- la', 'la la la re- la-', 'si la la- sol',
      'si si si si- si-', 'si re2 do2 si la', 'la la la la- la-', 'la do2 si la sol', 're sol si re2--',
      'si- re2- si- re2-', 'do2+ si. la--', 'la si do2 re2 mi2- re2-', 'mi2- re2- si:6',
      'si- re2- si- re2-', 'do2+ si. la--', 'la si do2 re2 mi2- re2-', 'mi2- re2- sol--',
    ),
    paroles: [
      'Il é- tait un pe-', 'tit na- vi- re,', 'Il é- tait un pe-', 'tit na- vi- re,',
      'Qui n’a- vait ja-- ja--', 'ja- mais na- vi- gué,', 'Qui n’a- vait ja-- ja--', 'ja- mais na- vi- gué.', 'O- hé, o- hé_!',
      'O- hé, o- hé,', 'ma- te- lot,', 'ma- te- lot na- vi- gue', 'sur les flots.',
      'O- hé, o- hé,', 'ma- te- lot,', 'ma- te- lot na- vi- gue', 'sur les flots.',
    ],
    pourLeParent:
      'Une longue chanson : jouez le couplet vous-même, il attend le refrain. « Ohé, ohé, » n’a que deux touches, le {Si} et le Ré aigu, l’une après l’autre. Sur un petit clavier, la même note plus à gauche marche aussi.',
  },
  {
    id: 'une-souris-verte',
    titre: 'Une souris verte',
    instrument: 'clavier',
    origine: 'traditionnel',
    tempo: 78,
    lignes: lignes(
      'sol. sol. sol. la. sol re', 'sol. sol. sol. la. sol re', 'do2. si. la. si. do2. si. la', 'do2. si. la. si. do2. si. la',
      'sol. sol. sol. la. sol re', 'sol. sol. sol. la. sol re', 'sol. sol. sol. sol. la', 'sol. sol. la. sol. la. re2. sol', 're2 sol',
      'sol. sol. sol. sol. sol. sol. la', 'sol. sol. sol. sol. sol. sol. la', 'sol. sol. sol. sol. sol. sol. la', 'sol. sol. sol. sol. la. re2. sol',
    ),
    paroles: [
      'U- ne sou- ris ver- te', 'Qui cou- rait dans l’her- be,', 'Je l’at- tra- pe par la queue,', 'Je la montre à ces mes- sieurs',
      'Ces mes- sieurs me di- sent_:', 'Trem- pez-- la dans l’hui- le,', 'Trem- pez-- la dans l’eau,', 'Ça fe- ra un es- car- got', 'Tout chaud.',
      'Je la mets dans un ti- roir,', 'Elle me dit qu’il fait trop noir,', 'Je la mets dans mon cha- peau,', 'Elle me dit qu’il fait trop chaud.',
    ],
    pourLeParent:
      'La touche qui revient le plus est le {Sol}. La première ligne revient quatre fois : c’est par elle qu’on commence. Pour la fin, le {Sol} se répète six fois : comptez avec lui. Sur un petit clavier, la même note plus à gauche marche aussi.',
  },
  {
    id: 'sur-le-pont-davignon',
    titre: 'Sur le pont d’Avignon',
    instrument: 'clavier',
    origine: 'traditionnel',
    tempo: 100,
    lignes: lignes(
      'do. do. do re. re. re', 'mi. fa. sol. do.', 'si0. do. re. sol0.', 'do. do. do re. re. re', 'mi. fa. sol. do. re. si0. do',
      'do. do. do. do. re do', 'do. do. do. do. re do',
      'do. do. do re. re. re', 'mi. fa. sol. do.', 'si0. do. re. sol0.', 'do. do. do re. re. re', 'mi. fa. sol. do. re. si0. do',
    ),
    paroles: [
      'Sur le pont d’A- vi- gnon,', 'on y dan- se,', 'on y dan- se,', 'Sur le pont d’A- vi- gnon,', 'on y dan- se tous en rond.',
      'Les belles dames font comm’ ça,', 'et puis en- cor’ comm’ ça.',
      'Sur le pont d’A- vi- gnon,', 'on y dan- se,', 'on y dan- se,', 'Sur le pont d’A- vi- gnon,', 'on y dan- se tous en rond.',
    ],
    pourLeParent:
      'La première ligne n’a que deux touches, {Do} et {Ré}, et revient quatre fois. Deux notes de « on y danse », Si et Sol, s’écrivent sous le Do ; si le clavier ne les a pas, jouez vous-même l’autre Si ({Si}) et l’autre Sol ({Sol}), à droite. Au milieu, faites les belles dames.',
  },
  {
    id: 'mon-beau-sapin',
    titre: 'Mon beau sapin',
    noel: true,
    instrument: 'clavier',
    origine: 'traditionnel',
    tempo: 160,
    lignes: lignes(
      'sol0 do+ do. do-', 're- mi+ mi. mi:3', 'mi re mi fa-', 'si0- re- do-',
      'sol sol mi la:3', 'sol sol fa fa:3', 'fa fa re sol:3', 'fa fa mi mi-',
      'sol0 do+ do. do-', 're- mi+ mi. mi:3', 'mi re mi fa-', 'si0- re- do-',
    ),
    paroles: [
      'Mon beau sa- pin,', 'roi des fo- rêts,', 'Que j’ai- me ta', 'ver- du- re.',
      'Quand par l’hi- ver,', 'bois et gué- rets', 'Sont dé- pouil- lés', 'de leurs at- traits.',
      'Mon beau sa- pin,', 'roi des fo- rêts,', 'Tu gar- des ta', 'pa- ru- re.',
    ],
    pourLeParent:
      'Trois ou quatre notes par ligne, et la fin est la même que le début. Le tout premier Sol et le Si de « verdure » s’écrivent sous le Do ; si le clavier ne les a pas, jouez vous-même l’autre Sol ({Sol}) et l’autre Si ({Si}), à droite.',
  },
  {
    id: 'grosse-voix-petite-voix',
    titre: 'La grosse voix et la petite voix',
    instrument: 'guitare',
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
    origine: 'jeu',
    tempo: 72,
    lignes: lignes('sol0 sol0 si0 si0', 'mi mi si0-', 'sol0 sol0 si0 si0', 'mi si0 sol0-'),
    pourLeParent:
      'Le même jeu que l’escalier, en rythme de train : « tchou-tchou » sur chaque corde. Régulier vaut mieux que vite.',
  },
]

/** Les lignes à apprendre : une ligne qui en répète une autre ne coûte rien de plus. */
function lignesUniques(m: SansNiveau): number[] {
  const textes = m.lignes.map((l) => l.map((n) => `${n.midi}:${n.temps}`).join(' '))
  return textes.flatMap((t, i) => (textes.indexOf(t) === i ? [i] : []))
}

/** Le rang d'une touche blanche : d'une blanche à sa voisine, 1. */
const BLANCHES = [0, 2, 4, 5, 7, 9, 11]
export const rangBlanche = (midi: number) => Math.floor(midi / 12) * 7 + BLANCHES.indexOf(midi % 12)

/**
 * Ce qu'un morceau de clavier demande à l'enfant, un point pour chaque (#145) :
 * - longueur : une note à apprendre (les lignes répétées ne comptent qu'une fois) ;
 * - étendue : une touche blanche, de la plus grave à la plus aiguë ;
 * - sauts : une note qui n'est pas sur la même touche ni sur la voisine, dans une ligne à apprendre ;
 * - vitesse : une note par seconde, en moyenne, quand on l'écoute ;
 * - seconde rangée : trois points par touche au-dessus du La, la main doit s'y déplacer (lot 69).
 */
export function effort(m: SansNiveau): number {
  const apprises = lignesUniques(m).map((i) => m.lignes[i]!.map((n) => rangBlanche(n.midi)))
  const rangs = apprises.flat()
  const etendue = Math.max(...rangs) - Math.min(...rangs) + 1
  const sauts = apprises.flatMap((l) => l.slice(1).filter((r, i) => Math.abs(r - l[i]!) > 1)).length
  const notes = m.lignes.flat()
  const secondes = (notes.reduce((a, n) => a + n.temps, 0) * 60) / m.tempo
  const hautes = new Set(notes.map((n) => n.midi).filter((midi) => midi > 69)).size
  return rangs.length + etendue + sauts + notes.length / secondes + 3 * hautes
}

/** Du plus simple au plus difficile. À la guitare, tout est à vide : c'est le nombre de cordes qui compte, puis la longueur. */
function parDifficulte(a: SansNiveau, b: SansNiveau): number {
  if (a.instrument === 'clavier') return effort(a) - effort(b)
  const cordes = (m: SansNiveau) => new Set(m.lignes.flat().map((n) => n.midi)).size
  return cordes(a) - cordes(b) || a.lignes.flat().length - b.lignes.flat().length
}

/** Le clavier puis la guitare, chacun du plus simple au plus difficile, quel que soit l'ordre du recueil. */
export const ranger = (recueil: readonly SansNiveau[]): Morceau[] => (['clavier', 'guitare'] as const).flatMap((instrument) =>
  recueil.filter((m) => m.instrument === instrument)
    .sort(parDifficulte)
    .map((m, i) => ({ ...m, niveau: i + 1 })),
)

export const MORCEAUX: readonly Morceau[] = ranger(RECUEIL)

export function morceau(id: string): Morceau | undefined {
  return MORCEAUX.find((m) => m.id === id)
}

export function notesDe(m: Morceau): Note[] {
  return m.lignes.flat()
}

/** Les numéros (à partir de 1) des lignes à apprendre : ni une ligne qui en répète une autre, ni une note seule. */
export function lignesDifferentes(m: Morceau): number[] {
  return lignesUniques(m).flatMap((i) => (m.lignes[i]!.length > 1 ? [i + 1] : []))
}

/** Le morceau suivant du même instrument, s'il y en a un. */
export function suivant(m: Morceau): Morceau | undefined {
  return MORCEAUX.filter((x) => x.instrument === m.instrument && x.niveau > m.niveau).sort((a, b) => a.niveau - b.niveau)[0]
}

/**
 * Les premières notes, sur la carte de la liste : cinq (à quatre, trop de chansons ont le même début), et une de plus
 * tant qu'un autre morceau commence pareil, comme « Le furet » et « Il était une bergère » (lot 69).
 */
export function apercuDe(m: Morceau): Note[] {
  const debut = (x: Morceau, n: number) => notesDe(x).slice(0, n).map((y) => y.midi).join(' ')
  let n = 5
  while (n < notesDe(m).length && MORCEAUX.some((x) => x.id !== m.id && x.instrument === m.instrument && debut(x, n) === debut(m, n))) n++
  return notesDe(m).slice(0, n)
}
