import { describe, expect, it } from 'vitest'
import { CORDES, jugerCorde } from '../../src/core/guitare'
import { noterCorde, sembleUnJouet, type Loin } from '../../src/core/jouet'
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
