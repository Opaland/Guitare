import { describe, expect, it } from 'vitest'
import { CORDES, gesteAvecProgres, jugerCorde } from '../../src/core/guitare'
import { frequence } from '../../src/core/notes'
import { Pincements } from '../../src/core/pincements'

const c = CORDES[1]!
const verdict = (cents: number) => jugerCorde(frequence(c.midi + cents / 100), c)
const geste = (avant: number | null, cents: number) => gesteAvecProgres(verdict(cents), avant)

describe('d’un pincement à l’autre, le progrès se dit en mots (#132)', () => {
  it('de −120 à −100 : « ça monte » ; deux mesures égales : le geste ordinaire', () => {
    expect(geste(-120, -100)).toMatch(/^Ça monte, vous approchez de la note\. Encore environ 1 demi-ton\. Continuez doucement, un quart de tour au plus/)
    expect(geste(-120, -100)).not.toMatch(/arrêtez/)
    expect(geste(-120, -120)).toBe(verdict(-120).geste)
    expect(geste(-120, -120)).toMatch(/l'écran dit si ça monte\. S'il ne le dit pas, arrêtez/)
    expect(geste(null, -120)).toBe(verdict(-120).geste)
  })

  it('le seuil : 15 centièmes, pas 10', () => {
    expect(geste(-120, -110)).toBe(verdict(-110).geste)
    expect(geste(-120, -104)).toMatch(/^Ça monte/)
  })

  it('la phrase ne clignote pas quand la note glisse autour du seuil pendant que la corde sonne', () => {
    const phrases = [-106, -104, -107, -103].map((cents) => gesteAvecProgres(verdict(cents), -120, -104))
    expect(new Set(phrases).size).toBe(1)
    expect(phrases[0]).toMatch(/^Ça monte/)
  })

  it('trop haut et qui descend, on approche ; on s’éloigne, on le dit aussi', () => {
    expect(geste(110, 80)).toMatch(/^Ça descend, vous approchez.*Continuez de détendre/)
    expect(geste(-80, -110)).toMatch(/^Ça descend, vous vous éloignez.*Si vous venez de tourner.*autre sens/)
    expect(geste(60, 100)).toMatch(/^Ça monte, vous vous éloignez de la note\. Détendez/)
    expect(geste(-60, -20)).toMatch(/^Ça monte\. Tendez encore un tout petit peu/)
  })

  it('note dépassée, autre corde, « Stop ! » et « Juste ! » : le geste ne change pas', () => {
    expect(geste(-60, 50)).toBe(verdict(50).geste)
    expect(geste(-900, -150)).toBe(verdict(-150).geste)
    for (const [avant, cents] of [[100, 130], [200, 150], [-40, 0], [-520, -500]] as const) expect(geste(avant, cents)).toBe(verdict(cents).geste)
  })

  it('jamais « tendez » ni « continuez doucement » au-dessus de la note', () => {
    for (let cents = 9; cents < 300; cents += 7) {
      for (let avant = -200; avant < 400; avant += 13) expect(geste(avant, cents).replace(/Ne tendez plus/g, ''), `${avant} → ${cents}`).not.toMatch(/(?<![Dd]é)[Tt]endez|Continuez doucement/)
    }
  })
})

/** Joue des trames de 45 ms : [écart ou null, volume, nombre de trames]. */
function jouer(p: Pincements, suite: [number | null, number, number][]): (number | null)[] {
  let t = 1000
  const vus: (number | null)[] = []
  for (const [cents, volume, trames] of suite) for (let i = 0; i < trames; i++, t += 45) {
    p.entendre(cents, volume, t)
    vus.push(p.avant)
  }
  return vus
}

describe('distinguer deux pincements', () => {
  it('un vrai silence sépare ; les trames d’un même son, qui glisse, ne se comparent pas', () => {
    const p = new Pincements()
    expect(new Set(jouer(p, [[-120, 0.1, 5], [-100, 0.08, 5], [-80, 0.06, 5]]))).toEqual(new Set([null]))
    expect(jouer(p, [[null, 0, 10], [-60, 0.1, 1]]).at(-1)).toBe(-120)
  })

  it('une hésitation d’une ou deux trames n’est pas un nouveau pincement', () => {
    expect(jouer(new Pincements(), [[-120, 0.1, 5], [null, 0, 2], [-120, 0.1, 5]]).at(-1)).toBeNull()
  })

  it('repincée sans silence : le volume qui remonte compte, une fois la lecture stable', () => {
    const vus = jouer(new Pincements(), [[-120, 0.1, 3], [-120, 0.04, 5], [-120, 0.1, 3], [-90, 0.09, 10]])
    expect(vus.at(-1)).toBe(-120)
    expect(vus.slice(0, 12).every((v) => v === null)).toBe(true)
  })

  it('changer de corde oublie tout', () => {
    const p = new Pincements()
    jouer(p, [[-120, 0.1, 5]])
    p.oublier()
    expect(jouer(p, [[null, 0, 10], [-100, 0.1, 5]]).at(-1)).toBeNull()
  })
})
