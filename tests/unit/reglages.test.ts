import { describe, expect, it } from 'vitest'
import { LA_REFERENCE } from '../../src/core/notes'
import { ecrireLa, LA_MAX, LA_MIN, laValide, lireLa } from '../../src/core/reglages'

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
