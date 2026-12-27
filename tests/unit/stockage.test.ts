import { afterEach, describe, expect, it, vi } from 'vitest'
import { ajouterEtoile, lireEtoiles } from '../../src/core/progres'
import { ecrireClavier, ecrireGuitareJouet, ecrireLa, lireClavier, lireCouleurs, lireGuitareJouet, lireLa } from '../../src/core/reglages'
import { effacerSeances, finirPourAujourdhui, lireDerniere, lireSeancesFaites } from '../../src/core/seances'
import { appareilGarde, STOCKAGE } from '../../src/core/stockage'

const HZ = [277.2, 307.6, 343.2, 370, 420.1, 468.9, 520.3]

function poser(description: PropertyDescriptor) {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, ...description })
}
/** Un vrai stockage en mémoire, dont l'écriture peut se mettre à échouer. */
function faux(pleine = false) {
  const m = new Map<string, string>()
  return {
    m,
    pleine,
    getItem: (c: string) => m.get(c) ?? null,
    setItem(c: string, v: string) {
      if (this.pleine) throw new Error('QuotaExceededError')
      m.set(c, v)
    },
    removeItem: (c: string) => void m.delete(c),
  }
}

afterEach(() => {
  for (const c of ['doremi.la', 'doremi.clavier', 'doremi.guitare', 'doremi.etoiles']) {
    try { STOCKAGE.removeItem(c) } catch { /* stockage interdit dans ce test */ }
  }
  delete (globalThis as { localStorage?: unknown }).localStorage
  vi.restoreAllMocks()
})

describe('le stockage de l’appareil', () => {
  it('interdit par le navigateur : tout se lit quand même, rien ne casse (audit du 27/12)', () => {
    poser({ get() { throw new Error('SecurityError') } })
    expect(lireLa()).toBe(440)
    expect(lireCouleurs()).toBeTruthy()
    expect(lireClavier()).toBeNull()
    expect(lireGuitareJouet()).toBe(false)
    expect(lireEtoiles()).toEqual({})
    expect(lireSeancesFaites()).toEqual([])
    expect(lireDerniere()).toBeNull()
  })

  it('dit d’avance si l’appareil garde, sans rien laisser derrière (lot 19)', () => {
    poser({ get() { throw new Error('SecurityError') } })
    expect(appareilGarde()).toBe(false)
    poser({ value: faux(true) })
    expect(appareilGarde()).toBe(false)
    const s = faux()
    poser({ value: s })
    expect(appareilGarde()).toBe(true)
    expect(s.m.size).toBe(0)
  })

  it('un choix refusé tient le temps de la page, et l’écriture dit qu’il n’est pas gardé', () => {
    const s = faux(true)
    poser({ value: s })
    expect(ecrireLa(448)).toBe(false)
    expect(lireLa()).toBe(448)
    expect(ecrireClavier({ hz: HZ })).toBe(false)
    expect(lireClavier()?.hz).toEqual(HZ)
    expect(ecrireGuitareJouet(true)).toBe(false)
    expect(lireGuitareJouet()).toBe(true)
    ajouterEtoile('coucou')
    expect(ajouterEtoile('coucou')).toBe(2)
    expect(s.m.size).toBe(0)
  })

  it('revenir au réglage normal efface aussi ce qui n’était gardé que pour la page', () => {
    poser({ value: faux(true) })
    ecrireLa(450)
    ecrireLa(440)
    expect(lireLa()).toBe(440)
  })

  it('stockage interdit : « tout remettre à zéro » efface les séances ET le jour (relecture du lot 16)', () => {
    poser({ get() { throw new Error('SecurityError') } })
    finirPourAujourdhui(1, '2026-12-27')
    expect(lireDerniere()).toEqual({ numero: 1, jour: '2026-12-27' })
    effacerSeances()
    expect(lireSeancesFaites()).toEqual([])
    expect(lireDerniere()).toBeNull()
  })

  it('le nouveau choix, même non gardé, l’emporte sur l’ancien ; et l’appareil reprend dès qu’il peut', () => {
    const s = faux()
    poser({ value: s })
    expect(ecrireLa(445)).toBe(true)
    s.pleine = true
    expect(ecrireLa(450)).toBe(false)
    expect(lireLa()).toBe(450)
    s.pleine = false
    expect(ecrireLa(432)).toBe(true)
    expect(lireLa()).toBe(432)
    expect(s.m.get('doremi.la')).toBe('432.0')
    expect(ecrireLa(440)).toBe(true)
    expect(lireLa()).toBe(440)
  })
})
