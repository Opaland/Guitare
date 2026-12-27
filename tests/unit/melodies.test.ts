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
    const m = /^([a-g])(es)?([',]*)(\d+)?(\.)?$/.exec(mot)
    if (!m) throw new Error(`Note illisible : « ${mot} »`)
    const lettre = 'cdefgab'.indexOf(m[1]!)
    let ecart = (((lettre - degre) % 7) + 7) % 7
    if (ecart > 3) ecart -= 7
    degre += ecart
    for (const o of m[3]!) degre += o === "'" ? 7 : -7
    if (m[4]) duree = (4 / Number(m[4])) * noireVaut * (m[5] ? 1.5 : 1)
    return { midi: 12 * Math.floor(degre / 7) + DEMI_TONS[m[1]!]! - (m[2] ? 1 : 0), temps: duree }
  })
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

  it('une fausse note, ou une durée changée, se verrait', () => {
    const juste = notesDe(morceau('ode-a-la-joie')!)
    const avec = (i: number, change: Partial<{ midi: number; temps: number }>) => juste.map((n, k) => (k === i ? { ...n, ...change } : n))
    expect(() => memeMelodie('ode-a-la-joie', avec(5, {}))).not.toThrow()
    expect(() => memeMelodie('ode-a-la-joie', avec(5, { midi: juste[5]!.midi + 1 }))).toThrow()
    expect(() => memeMelodie('ode-a-la-joie', avec(5, { temps: 0.5 }))).toThrow()
    expect(lilypond("g'8 a4. d g,,2").map((n) => [n.midi, n.temps])).toEqual([[67, 0.5], [69, 1.5], [74, 1.5], [55, 2]])
  })
})
