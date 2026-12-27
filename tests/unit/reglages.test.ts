import { describe, expect, it } from 'vitest'
import { ATTRIBUTION_PAR_DEFAUT, echanger, LA_REFERENCE, PALETTE, type NoteBlanche } from '../../src/core/notes'
import { ecrireClavier, ecrireCouleurs, ecrireLa, lireClavier, lireCouleurs, LA_MAX, LA_MIN, laValide, lireLa } from '../../src/core/reglages'

/** Un stockage de navigateur, en mémoire. */
function memoire(depart: Record<string, string> = {}) {
  const contenu = new Map(Object.entries(depart))
  return {
    contenu,
    getItem: (cle: string) => contenu.get(cle) ?? null,
    setItem: (cle: string, valeur: string) => void contenu.set(cle, valeur),
    removeItem: (cle: string) => void contenu.delete(cle),
  }
}

// Ces bornes accordent une guitare : survivants des tests de mutation (issue 42).
describe('le diapason gardé sur l’appareil', () => {
  it('accepte les bornes elles-mêmes et rien au-delà', () => {
    expect([LA_MIN, LA_MAX].every(laValide)).toBe(true)
    for (const hz of [LA_MIN - 0.1, LA_MAX + 0.1, 0, Number.NaN, Number.POSITIVE_INFINITY]) expect(laValide(hz), `${hz}`).toBe(false)
  })

  it('retient un clavier décalé, au dixième de hertz', () => {
    const s = memoire()
    ecrireLa(447.66, s)
    expect([...s.contenu]).toEqual([['doremi.la', '447.7']])
    expect(lireLa(s)).toBe(447.7)
  })

  it('oublie le réglage revenu à 440, ou hors des bornes', () => {
    for (const hz of [LA_REFERENCE, LA_REFERENCE + 0.04, 500]) {
      const s = memoire({ 'doremi.la': '447.7' })
      ecrireLa(hz, s)
      expect(s.contenu.size, `${hz}`).toBe(0)
    }
  })

  it('une valeur abîmée ne désaccorde pas la guitare', () => {
    for (const v of ['abc', '1000', '']) expect(lireLa(memoire({ 'doremi.la': v })), v).toBe(LA_REFERENCE)
    expect(lireLa(undefined)).toBe(LA_REFERENCE)
  })
})

describe('couleurs et clavier appris gardés sur l’appareil (lot 11)', () => {
  const hz = [262, 294, 330, 349, 392, 440, 494]
  const autres = echanger(ATTRIBUTION_PAR_DEFAUT, 'Sol' as NoteBlanche, Object.keys(PALETTE).find((c) => !Object.values(ATTRIBUTION_PAR_DEFAUT).includes(c as never)) as never)

  it('chacun a sa place : l’un n’efface pas l’autre', () => {
    const s = memoire()
    ecrireClavier({ hz }, s)
    ecrireCouleurs(autres, s)
    expect([...s.contenu.keys()].sort()).toEqual(['doremi.clavier', 'doremi.couleurs'])
    expect(lireClavier(s)).toEqual({ hz })
    expect(lireCouleurs(s)).toEqual(autres)
  })

  it('un navigateur qui refuse de garder ne fait pas tomber l’écran', () => {
    const refus = { ...memoire(), setItem: () => { throw new Error('refusé') }, removeItem: () => { throw new Error('refusé') } }
    expect(() => { ecrireClavier({ hz }, refus); ecrireClavier(null, refus); ecrireCouleurs(autres, refus) }).not.toThrow()
  })
})
