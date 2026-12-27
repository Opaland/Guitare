import { describe, expect, it } from 'vitest'
import { NIVEAUX } from '../../src/core/oreille'
import { FIN, memeRythme, plusSimple, REBOND, RYTHMES, rythmeDuNiveau, TEMPS, type Rythme } from '../../src/core/rythme'

/** Les instants d'un rythme joué à une vitesse donnée, avec une irrégularité par coup. */
function jouer(r: Rythme, vitesse = 1, ecart: (i: number) => number = () => 0): number[] {
  let t = 1000
  return r.map((temps, i) => {
    const ici = t + ecart(i)
    t += temps * TEMPS * vitesse
    return ici
  })
}
const tous = RYTHMES.flat()

describe('le tambour', () => {
  it('un niveau par palier des jeux d’oreille, de deux à cinq coups', () => {
    expect(RYTHMES.length).toBe(NIVEAUX.length)
    for (const r of tous) {
      expect(r.length).toBeGreaterThanOrEqual(2)
      expect(r.length).toBeLessThanOrEqual(5)
    }
    // Le premier niveau ne demande que de compter ; les suivants ont du long et du court QUI S'ENTENDENT (avant le dernier coup, que rien ne suit).
    for (const r of RYTHMES[0]!) expect(new Set(r).size).toBe(1)
    for (const r of [...RYTHMES[1]!, ...RYTHMES[2]!]) expect(new Set(r.slice(0, -1)).size).toBe(2)
  })

  it('accepte le modèle, plus lent, plus vite, et un peu irrégulier', () => {
    for (const r of tous) {
      for (const vitesse of [0.5, 1, 1.8]) expect(memeRythme(r, jouer(r, vitesse)), `${r} ×${vitesse}`).toBe(true)
      // 60 ms de travers, un coup sur deux.
      expect(memeRythme(r, jouer(r, 1, (i) => (i % 2 ? 60 : 0))), `${r} irrégulier`).toBe(true)
    }
  })

  it('refuse un coup de trop ou de moins', () => {
    for (const r of tous) {
      const t = jouer(r)
      expect(memeRythme(r, t.slice(0, -1))).toBe(false)
      expect(memeRythme(r, [...t, t.at(-1)! + 500])).toBe(false)
    }
  })

  it('refuse des coups tous pareils quand le modèle a du long et du court', () => {
    for (const r of tous) {
      const attendu = new Set(r.slice(0, -1)).size === 1
      expect(memeRythme(r, jouer(r.map(() => 1))), `${r}`).toBe(attendu)
    }
  })

  it('refuse le long à la mauvaise place', () => {
    expect(memeRythme([2, 1, 1], jouer([1, 2, 1]))).toBe(false)
    expect(memeRythme([1, 1, 2, 1], jouer([2, 1, 1, 1]))).toBe(false)
    expect(memeRythme([1, 1, 1], jouer([1, 3, 1]))).toBe(false)
  })

  it('jamais deux fois de suite le même, et tous peuvent sortir', () => {
    for (let n = 0; n < RYTHMES.length; n++) {
      for (const avant of RYTHMES[n]!) {
        const sortis = new Set(Array.from({ length: 50 }, (_, i) => rythmeDuNiveau(n, () => i / 50, avant)))
        expect(sortis.has(avant)).toBe(false)
        expect(sortis.size).toBe(RYTHMES[n]!.length - 1)
      }
    }
    expect(RYTHMES[2]).toContain(rythmeDuNiveau(99, () => 0.999))
  })

  it('l’irrégularité ne passe pas pour du long : il faut attendre nettement plus (revue du lot 17)', () => {
    expect(memeRythme([2, 1, 1], [0, 500, 900])).toBe(false)
    expect(memeRythme([2, 1, 1], [0, 750, 1250])).toBe(true)
  })

  it('un silence de fin plus long que l’écart entre deux coups du modèle, et un rebond bien plus court', () => {
    expect(FIN).toBeGreaterThan(TEMPS)
    for (const r of tous) expect(REBOND).toBeLessThan((Math.min(...r) * TEMPS) / 2)
  })

  it('après deux erreurs : le niveau d’en dessous, ou moins de coups au premier', () => {
    for (const hasard of [0, 0.5, 0.99]) {
      for (const niveau of [1, 2]) {
        for (const r of RYTHMES[niveau]!) {
          const s = plusSimple(niveau, r, () => hasard)
          expect(s.niveau).toBe(niveau - 1)
          expect(RYTHMES[niveau - 1]).toContain(s.rythme)
        }
      }
      for (const r of RYTHMES[0]!.filter((x) => x.length > 2)) expect(plusSimple(0, r, () => hasard).rythme.length).toBeLessThan(r.length)
      expect(plusSimple(0, [1, 1], () => hasard)).toEqual({ niveau: 0, rythme: [1, 1] })
    }
  })
})
