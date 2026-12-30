import { describe, expect, it } from 'vitest'
import { CORDES, jugerCorde } from '../../src/core/guitare'
import { Doutes, noterCorde, sembleUnJouet, type Loin } from '../../src/core/jouet'
import { frequence } from '../../src/core/notes'

const corde = (n: number) => CORDES.find((c) => c.numero === n)!
/** On choisit chaque corde à l'écran, et l'on entend cette note. */
const entendre = (paires: [number, number][]) =>
  paires.reduce<Loin>((loin, [n, midi]) => noterCorde(loin, n, jugerCorde(frequence(midi), corde(n))), new Map())

describe('une guitare-jouet, ou une vraie guitare ? (lot 11 bis)', () => {
  it('trois cordes qui sonnent toutes pareil : un jouet ; deux, pas encore', () => {
    expect(sembleUnJouet(entendre([[6, 55.35], [5, 55.35]]))).toBe(false)
    expect(sembleUnJouet(entendre([[6, 55.35], [5, 55.35], [4, 55.35]]))).toBe(true)
  })

  it('compte une corde qui ne ressemble à rien, et deux autres qui sonnent pareil', () => {
    expect(sembleUnJouet(entendre([[6, 55], [5, 55], [4, 42]]))).toBe(true)
  })

  it('une octave trop haut n’est excusée que pour les grosses cordes', () => {
    expect(sembleUnJouet(entendre([[1, 76], [2, 71], [3, 67]]))).toBe(true)
  })

  it('des grosses cordes très hautes, ni à l’octave ni proches d’une autre corde, comptent', () => {
    expect(sembleUnJouet(entendre([[6, 47.5], [5, 52.5], [4, 57.4]]))).toBe(true)
  })

  it('des cordes bien trop basses comptent aussi', () => {
    expect(sembleUnJouet(entendre(CORDES.map((c) => [c.numero, c.midi - 6.6])))).toBe(true)
  })

  it('une guitare juste dont le micro entend les grosses cordes une octave trop haut n’est pas un jouet', () => {
    const grosses = [6, 5, 4].map((n): [number, number] => [n, corde(n).midi + 12])
    for (const [n, midi] of grosses) expect(jugerCorde(frequence(midi), corde(n)).etat).toBe('danger')
    expect(sembleUnJouet(entendre(grosses))).toBe(false)
  })

  it('une guitare juste dont on prend les cordes à l’envers n’est pas un jouet', () => {
    expect(sembleUnJouet(entendre(CORDES.map((c) => [c.numero, corde(7 - c.numero).midi])))).toBe(false)
    expect(sembleUnJouet(entendre([[6, 64], [5, 59], [4, 55]]))).toBe(false)
  })

  it('une guitare désaccordée de deux demi-tons n’est pas un jouet', () => {
    for (const ecart of [-2, 2]) expect(sembleUnJouet(entendre(CORDES.map((c) => [c.numero, c.midi + ecart])))).toBe(false)
  })

  it('une corde ramenée près de sa note ne compte plus', () => {
    const trois: [number, number][] = [[6, 55.35], [5, 55.35], [4, 55.35]]
    expect(sembleUnJouet(entendre([...trois, [6, 40.2]]))).toBe(false)
  })
})

describe('« Deux sons ? » à chaque pincement (lot 52, Tonton Marc)', () => {
  /** Des pincements d'une seconde, séparés d'une demi-seconde de silence, une trame toutes les 50 ms. */
  const pincer = (sons: readonly ('doute' | 'net')[], { duree = 1000, silence = 500 } = {}) => {
    const doutes = new Doutes()
    let t = 0
    const suite: boolean[] = []
    for (const son of sons) {
      for (let i = 0; i < duree; i += 50, t += 50) doutes.entendre(son, t)
      suite.push(doutes.repetes)
      for (let i = 0; i < silence; i += 50, t += 50) doutes.entendre(null, t)
    }
    return suite
  }

  it('trois pincements douteux de suite : la question ; un ou deux, une voisine qui résonne, non', () => {
    expect(pincer(['doute', 'doute', 'doute'])).toEqual([false, false, true])
  })

  it('un pincement net entre deux doutes : on repart de zéro', () => {
    expect(pincer(['doute', 'doute', 'net', 'doute', 'doute'])).not.toContain(true)
    expect(pincer(['doute', 'doute', 'doute', 'net'])).toEqual([false, false, true, false])
  })

  it('un seul long son douteux, ou coupé une trame ou deux, ne compte qu’une fois', () => {
    expect(pincer(['doute'], { duree: 10_000 })).toEqual([false])
    expect(pincer(['doute', 'doute', 'doute', 'doute'], { silence: 200 })).not.toContain(true)
  })

  it('un doute bref, le choc du doigt, ne compte pas', () => {
    expect(pincer(['doute', 'doute', 'doute', 'doute'], { duree: 300 })).not.toContain(true)
  })

  it('une note nette, puis une voisine qui résonne dans le même son : ce n’est pas un pincement douteux', () => {
    const doutes = new Doutes()
    let t = 0
    for (let p = 0; p < 4; p++) {
      for (const son of ['net', 'doute', null] as const) for (let i = 0; i < 600; i += 50, t += 50) doutes.entendre(son, t)
      expect(doutes.repetes).toBe(false)
    }
  })

  it('une note nette trop brève, à l’attaque, n’efface pas les doutes', () => {
    const doutes = new Doutes()
    let t = 0
    for (let p = 0; p < 3; p++) {
      for (const [son, duree] of [['net', 100], ['doute', 600], [null, 500]] as const) for (let i = 0; i < duree; i += 50, t += 50) doutes.entendre(son, t)
    }
    expect(doutes.repetes).toBe(true)
  })
})
