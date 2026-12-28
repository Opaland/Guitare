import { describe, expect, it } from 'vitest'
import { ecrireGuitareJouet, lireGuitareJouet } from '../../src/core/reglages'

function memoire(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const m = new Map<string, string>()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }
}

describe('la guitare-jouet : le choix de la famille', () => {
  it('par défaut, la guitare est un jouet : on ne l’accorde pas (règle 4)', () => {
    expect(lireGuitareJouet(memoire())).toBe(true)
    expect(lireGuitareJouet(undefined)).toBe(true)
  })

  it('« c’est une vraie guitare » se retient, et se reprend', () => {
    const s = memoire()
    expect(ecrireGuitareJouet(false, s)).toBe(true)
    expect(lireGuitareJouet(s)).toBe(false)
    expect(s.getItem('doremi.guitare')).toBe('vraie')
    ecrireGuitareJouet(true, s)
    expect(lireGuitareJouet(s)).toBe(true)
  })

  it('un appareil qui l’avait déclarée jouet le reste', () => {
    const s = memoire()
    s.setItem('doremi.guitare', 'jouet')
    expect(lireGuitareJouet(s)).toBe(true)
  })

  it('une valeur abîmée ou un stockage qui refuse : jouet, sans planter', () => {
    const s = memoire()
    s.setItem('doremi.guitare', '{"jouet":false}')
    expect(lireGuitareJouet(s)).toBe(true)
    const refus = { getItem: () => { throw new Error('refus') }, setItem: () => { throw new Error('refus') }, removeItem: () => { throw new Error('refus') } }
    expect(lireGuitareJouet(refus)).toBe(true)
    expect(ecrireGuitareJouet(false, refus)).toBe(false)
  })
})
