import { describe, expect, it } from 'vitest'
import { morceau, notesDe } from '../../src/core/morceaux'

/**
 * Chaque mélodie connue, comparée à une partition (sources : `docs/MELODIES.md`).
 * Les notes sont recopiées de la source, dans sa tonalité ; c'est le test qui transpose.
 */
const DEMI_TONS: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }

/** Lit du LilyPond « relatif » : chaque note est la plus proche de la précédente ; la durée se répète si elle n'est pas dite. */
function lilypond(texte: string, noireVaut = 1) {
  let degre = 7 * 5 // Do du milieu, compté en lettres
  let duree = 1
  return texte.trim().split(/[\s|]+/).map((mot) => {
    const m = /^([a-g])(es|is)?([',]*)(\d+)?(\.)?$/.exec(mot)
    if (!m) throw new Error(`Note illisible : « ${mot} »`)
    const lettre = 'cdefgab'.indexOf(m[1]!)
    let ecart = (((lettre - degre) % 7) + 7) % 7
    if (ecart > 3) ecart -= 7
    degre += ecart
    for (const o of m[3]!) degre += o === "'" ? 7 : -7
    if (m[4]) duree = (4 / Number(m[4])) * noireVaut * (m[5] ? 1.5 : 1)
    return { midi: 12 * Math.floor(degre / 7) + DEMI_TONS[m[1]!]! + (m[2] === 'is' ? 1 : m[2] === 'es' ? -1 : 0), temps: duree }
  })
}

/**
 * Deux notes liées (« ~ » en LilyPond) n'en font qu'une : `lilypond()` ne lit pas la liaison, on la
 * fusionne ici à la main. `i` est le rang de la première des deux ; elles doivent être à la même hauteur.
 */
function lier(notes: { midi: number; temps: number }[], i: number) {
  const [a, b] = [notes[i]!, notes[i + 1]!]
  expect(b.midi, 'une liaison unit deux fois la même note').toBe(a.midi)
  return [...notes.slice(0, i), { midi: a.midi, temps: a.temps + b.temps }, ...notes.slice(i + 2)]
}

/** Lit de l'ABC simple : « e3/2 », « d1/2 », « e4 ». */
const abc = (texte: string) =>
  texte.trim().split(/[\s|]+/).map((mot) => {
    const m = /^([a-g])(\d+)?(?:\/(\d+))?$/.exec(mot)
    if (!m) throw new Error(`Note illisible : « ${mot} »`)
    return { midi: 60 + DEMI_TONS[m[1]!]!, temps: Number(m[2] ?? 1) / Number(m[3] ?? 1) }
  })

/** La même mélodie, à la transposition près : mêmes intervalles, mêmes durées. */
function memeMelodie(id: string, source: { midi: number; temps: number }[]) {
  const nous = notesDe(morceau(id)!)
  const forme = (l: { midi: number; temps: number }[]) => l.map((n) => [n.midi - l[0]!.midi, n.temps])
  expect(forme(nous), id).toEqual(forme(source))
}

describe('les mélodies sont celles d’une partition', () => {
  it('Ode à la joie', () => {
    memeMelodie('ode-a-la-joie', lilypond("b'4 b c d | d c b a | g g a b | b4. a8 a2 | b4 b c d | d c b a | g g a b | a4. g8 g2"))
  })

  it('Vive le vent : le refrain de Jingle Bells', () => {
    memeMelodie('vive-le-vent', abc(`
      e e e2 | e e e2 | e g c3/2 d1/2 | e4 | f f f3/2 f1/2 | f e e e1/2 e1/2 | e d d e | d2 g2 |
      e e e2 | e e e2 | e g c3/2 d1/2 | e4 | f f f3/2 f1/2 | f e e e1/2 e1/2 | g g f d | c4`))
  })

  it('À la claire fontaine (la croche y est la pulsation)', () => {
    memeMelodie('a-la-claire-fontaine', lilypond(
      'f4 f8 a | a g a g | f4 f8 a | a g a4 | a4 a8 g | f a c a | c4 c8 a | f a g4 | f4 f8 a | a g16 f a8 f | a4 a8 g16 f | a8 g f4', 2))
  })

  it('J’ai du bon tabac', () => {
    memeMelodie('jai-du-bon-tabac', lilypond(
      "g'8 a b g | a4 a8 b c4 c | b b g8 a b g | a4 a8 b c4 d | g,2 | d'4 d8 c | b4 a8 b c4 d | a2 d4 d8 c | b4 a8 b c4 d | a2 g8 a b g | a4 a8 b c4 c | b b g8 a b g | a4 a8 b c4 d | g,2"))
  })

  it('Au clair de la lune : la première phrase', () => {
    memeMelodie('au-clair-de-la-lune', lilypond('c4 c c d e2 d c4 e d d c1'))
  })

  it('Ah ! vous dirai-je, maman : la première phrase', () => {
    memeMelodie('ah-vous-dirai-je-maman', lilypond("c4 c g' g a a g2 f4 f e e d d c2"))
  })

  it('Frère Jacques', () => {
    memeMelodie('frere-jacques', lilypond("f4 g a f | f g a f | a bes c2 | a4 bes c2 | c8 d c bes a4 f | c'8 d c bes a4 f | f c f2 | f4 c f2"))
  })

  it('Je descends l’escalier : c’est « Hot Cross Buns »', () => {
    memeMelodie('mi-re-do', lilypond('b4 a g2 | b4 a g2 | g8 g g g a a a a | b4 a g2'))
  })

  // Les partitions ci-dessous sont recopiées du texte source des pages (balises <score>), consultées le 28/12/2026.

  it('Fais dodo Colas', () => {
    // « \\repeat volta » et « \\repeat unfold 2 » dépliés à la main : couplet, « Maman… Papa… », puis retour au couplet jusqu'à « FIN ».
    // La levée « fis4 e8 » est écrite avant la reprise, et de nouveau à la fin de la seconde partie.
    const couplet = 'd4 d8 e d e fis4 d8 fis4 e8 d4 d8 e fis e d4'
    const milieu = "a'8 a g fis e4 a8 a g fis e4 a8 a g fis e e e a8 g fis e4."
    memeMelodie('fais-dodo-colas', lilypond(`fis4 e8 ${couplet} ${milieu} fis4 e8 ${couplet}`))
  })

  it('Dodo, l’enfant do : les deux premiers vers', () => {
    memeMelodie('dodo-lenfant-do', lilypond("a'4 g | a8 a g4 | a8 b c b | a b g4"))
  })

  it('Dansons la capucine, sans le « Youh » (des croix sur la partition, pas des notes)', () => {
    memeMelodie('dansons-la-capucine', lilypond('f4 g8 g c c a a | f4 g8 g c c a4 | f4 g8 g c c a a | f4 g8 g c c f,4'))
  })

  it('Ainsi font, font, font', () => {
    memeMelodie('ainsi-font', lilypond("g'8 b | d4 e | d g,8 g | a c b a | b g g b | d4 e | d g,8 g | a c b a | g4"))
  })

  it('Il était une bergère : le premier couplet', () => {
    // La liaison finale « a4.~ a8 » est fusionnée par `lier`.
    const lues = lilypond("e8 | a4 b8 cis4 b8 | a4. a4 e8 | fis4 fis8 e8 e e | fis4 fis8 e4 e8 | a4 b8 cis4 b8 | a4. a4 e'8 | cis4 a8 b4 e,8 | a4 a8 a4 e'8 | cis4 a8 b4 e,8 | a4. a8")
    memeMelodie('il-etait-une-bergere', lier(lues, lues.length - 2))
  })

  it('Le bon roi Dagobert', () => {
    // La source est en « \\relative c'' » : « b'8 » ici donne le même Si. Deux liaisons, fusionnées par `lier` :
    // « a4.~ a4 » (« envers ! ») et « g4.~ g8 » (« envers ; »). La troisième, « g4.~ g8 », finit le couplet.
    let lues = lilypond(
      "b'8 | b4 a8 a4 g8 | g4. a | b8 c b a g a | a4. a4 b8 | b4 a8 a4 g8 | g4. a | b8 c b a g a | g4. g8 g a | b4 b8 b c d | a4 a8 a g a | b4 b8 b c d | a4 a8 a4 b8 | b4 a8 a4 g8 | g4. a | b8 c b a g a | g4. g8")
    const liaisons = lues.flatMap((n, i) => (i > 0 && n.midi === lues[i - 1]!.midi && lues[i - 1]!.temps === 1.5 && (n.temps === 1 || n.temps === 0.5) ? [i - 1] : []))
    expect(liaisons).toHaveLength(3)
    for (const i of liaisons.reverse()) lues = lier(lues, i)
    memeMelodie('le-bon-roi-dagobert', lues)
  })

  // Consultées le 31/12/2026 (balises <score>). Quand la croche y est la pulsation, `noireVaut` est 2.
  it('À Paris, sur un petit cheval gris', () => {
    memeMelodie('a-paris-petit-cheval-gris', lilypond("g'8 b | a4 g8 b | a4 g8 b | a c b a | g4", 2))
  })

  it('Savez-vous planter les choux', () => {
    memeMelodie('savez-vous-planter-les-choux', lilypond("f4 a8 | c4 f8 c4 a8 | f4. e4 f8 | g4 g8 f4 g8 | a4 f8 f4 a8 | c4 f8 c4 a8 | f4. e4 f8 | g4 bes8 a4 g8 | f4", 2))
  })

  it('Une poule sur un mur', () => {
    memeMelodie('une-poule-sur-un-mur', lilypond("c'8 c | c4 g | a8 a g4 c8 c | c4 g | a8 a g4 | c8 d e4 | d8 d g,4 | c8 b16 c a8 d | c8 b c4", 2))
  })

  it('Il court, il court, le furet', () => {
    memeMelodie('il-court-le-furet', lilypond(`f8 bes c | d4 c8 c | g4 bes8 a | g f g a | bes f bes c | d4 c8 c | g4 bes8 a | g f g a | bes4 bes8 a |
      g f g a | bes4 bes8 a | g f g a | bes bes bes a | g f g a | bes4 bes8 a | g f g a | bes f bes c | d4 c8 c | g4 bes8 a |
      g f g a | bes f bes c | d4 c8 c | g4 bes8 a | g f g a bes4`))
  })

  it('Douce nuit, la version d’aujourd’hui', () => {
    // La liaison finale « c4.~ c4 » est fusionnée par `lier`.
    const lues = lilypond(`g'8. a16 g8 e4. | g8. a16 g8 e4. | d'4 d8 b4. | c4 c8 g4. | a4 a8 c8. b16 a8 | g8. a16 g8 e4. |
      a4 a8 c8. b16 a8 | g8. a16 g8 e4. | d'4 d8 f8. d16 b8 | c4. e4 | c8. g16 e8 g8. f16 d8 | c4. c4`, 2)
    memeMelodie('douce-nuit', lier(lues, lues.length - 2))
  })

  it('Il était un petit navire', () => {
    // La liaison « b2~ b4 » du premier « flots » est fusionnée par `lier`.
    const lues = lilypond(`b'8 b b | d,4 b' c8 b b4 a8 a a a d,4 a' b8 a a4 g8 b b b b4 b b8 d c b a a a a a4 a a8 c b a g
      d8 g b | d2 b4 | d4 b d c8. b16 | a2 | a8 b c d e4 d | e d | b2 b4 b | d b | d c8. b16 | a2 | a8 b c d | e4 d e d | g,2`, 2)
    const i = lues.findIndex((n, k) => n.temps === 4 && n.midi === 71 && lues[k + 1]?.midi === 71)
    memeMelodie('il-etait-un-petit-navire', lier(lues, i))
  })

  it('Une souris verte', () => {
    // Les trois « \\repeat unfold 2 » sont dépliés à la main.
    const debut = "g8 g g a g4 d g8 g g a g4 d"
    memeMelodie('une-souris-verte', lilypond(`g'8 g g a g4 d g8 g g a g4 d c'8 b a b c b a4 c8 b a b c b a4 ${debut}
      g8 g g g a4 g8 g a g a d g,4 d' g, g8 g g8 g g g a4 g8 g g g g g a4 g8 g g g g g a4 g8 g g g a d g,4`))
  })

  it('Sur le pont d’Avignon', () => {
    memeMelodie('sur-le-pont-davignon', lilypond(`f8 f | f4 g8 g | g4 a8 bes | c f, e f | g c, f8 f | f4 g8 g | g4 a8 bes | c f, g e | f4 f8 f |
      f f g4 | f f8 f | f f g4 | f f8 f | f4 g8 g | g4 a8 bes | c f, e f | g c, f8 f | f4 g8 g | g4 a8 bes | c f, g e | f4`))
  })

  it('Mon beau sapin', () => {
    // « D.C. al fine » : le début est rejoué à la fin.
    const debut = 'g8. g16 g4 a | b8. b16 b4. b8 | a b c4 fis, | a g'
    memeMelodie('mon-beau-sapin', lilypond(`d8 | ${debut} | d'8 | d b e4. d8 | d c c4. c8 | c a d4. c8 | c b b4 | d,8 | ${debut}`, 2))
  })

  it('le lecteur de partitions monte d’un demi-ton pour « is », descend pour « es »', () => {
    expect(lilypond('c4 cis bes').map((n) => n.midi)).toEqual([60, 61, 58])
  })

  it('une fausse note, ou une durée changée, se verrait', () => {
    const juste = notesDe(morceau('ode-a-la-joie')!)
    const avec = (i: number, change: Partial<{ midi: number; temps: number }>) => juste.map((n, k) => (k === i ? { ...n, ...change } : n))
    expect(() => memeMelodie('ode-a-la-joie', avec(5, {}))).not.toThrow()
    expect(() => memeMelodie('ode-a-la-joie', avec(5, { midi: juste[5]!.midi + 1 }))).toThrow()
    expect(() => memeMelodie('ode-a-la-joie', avec(5, { temps: 0.5 }))).toThrow()
    expect(lilypond("g'8 a4. d g,,2").map((n) => [n.midi, n.temps])).toEqual([[67, 0.5], [69, 1.5], [74, 1.5], [55, 2]])
  })
})

/** La vitesse d'« Écouter », en noires par minute : « partition » quand elle y est écrite, « ralentie » ou « choisie » comme le dit `docs/MELODIES.md`. */
it('les neuf airs du lot 69 : la vitesse est celle notée', () => {
  const VITESSES: Record<string, [number, 'partition' | 'ralentie' | 'choisie']> = {
    'douce-nuit': [120, 'partition'], 'il-etait-un-petit-navire': [192, 'partition'], 'une-souris-verte': [78, 'partition'],
    'savez-vous-planter-les-choux': [210, 'ralentie'], 'il-court-le-furet': [100, 'ralentie'], 'sur-le-pont-davignon': [100, 'ralentie'],
    'a-paris-petit-cheval-gris': [160, 'choisie'], 'une-poule-sur-un-mur': [170, 'choisie'], 'mon-beau-sapin': [160, 'choisie'],
  }
  for (const [id, [vitesse]] of Object.entries(VITESSES)) expect(morceau(id)!.tempo, id).toBe(vitesse)
})
