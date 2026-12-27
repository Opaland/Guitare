import { describe, expect, it } from 'vitest'
import { frequence, rang } from '../../src/core/notes'
import { toucheEncoreTenue } from '../../src/core/relache'

describe('après une touche comptée, au contrôle du clavier', () => {
  const Do = rang(60)

  it('la même note tenue, même un peu fausse ou à l’octave, ne compte pas deux fois', () => {
    for (const midi of [60, 60.4, 59.6, 72]) expect(toucheEncoreTenue(Do, frequence(midi)), `${midi}`).toBe(Do)
  })

  it('le silence libère', () => {
    expect(toucheEncoreTenue(Do, null)).toBeNull()
  })

  it('une autre note enchaînée sans silence libère aussi (issue 36)', () => {
    expect(toucheEncoreTenue(Do, frequence(62))).toBeNull()
  })

  it('quand on n’attend rien, rien à libérer', () => {
    expect(toucheEncoreTenue(null, frequence(60))).toBeNull()
  })
})
