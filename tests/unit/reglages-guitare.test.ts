import { describe, expect, it } from 'vitest'
import { ecrireGuitareJouet, lireGuitareJouet } from '../../src/core/reglages'

function memoire(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const m = new Map<string, string>()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }
}

describe('la guitare-jouet, dite une fois par le parent', () => {
  it('par défaut, la guitare est une vraie guitare', () => {
    expect(lireGuitareJouet(memoire())).toBe(false)
    expect(lireGuitareJouet(undefined)).toBe(false)
  })

  it('se retient, et s’oublie', () => {
    const s = memoire()
    expect(ecrireGuitareJouet(true, s)).toBe(true)
    expect(lireGuitareJouet(s)).toBe(true)
    ecrireGuitareJouet(false, s)
    expect(lireGuitareJouet(s)).toBe(false)
    expect(s.getItem('doremi.guitare')).toBeNull()
  })

  it('une valeur abîmée ou un stockage qui refuse : vraie guitare, sans planter', () => {
    const s = memoire()
    s.setItem('doremi.guitare', '{"jouet":true}')
    expect(lireGuitareJouet(s)).toBe(false)
    const refus = { getItem: () => { throw new Error('refus') }, setItem: () => { throw new Error('refus') }, removeItem: () => { throw new Error('refus') } }
    expect(lireGuitareJouet(refus)).toBe(false)
    expect(ecrireGuitareJouet(true, refus)).toBe(false)
  })
})
