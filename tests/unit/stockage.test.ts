import { afterEach, describe, expect, it, vi } from 'vitest'
import { ajouterEtoile, ajouterEtoileDuJeu, lireEtoiles, lireEtoilesDuJeu } from '../../src/core/progres'
import { ecrireClavier, ecrireGuitareJouet, ecrireLa, lireClavier, lireCouleurs, lireGuitareJouet, lireLa } from '../../src/core/reglages'
import { effacerSeances, finirPourAujourdhui, lireDerniere, lireSeancesFaites } from '../../src/core/seances'
import { ecritureRefusee, etatDeLAppareil, STOCKAGE, suivreLeStockage, unAutreOngletAEcrit } from '../../src/core/stockage'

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
  for (const c of ['doremi.la', 'doremi.clavier', 'doremi.guitare', 'doremi.etoiles', 'doremi.etoiles-jeux', 'doremi.seances', 'doremi.seance-du-jour']) {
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
    expect(lireGuitareJouet()).toBe(true)
    expect(lireEtoiles()).toEqual({})
    expect(lireSeancesFaites()).toEqual([])
    expect(lireDerniere()).toBeNull()
  })

  it('dit d’avance si l’appareil garde, sans rien laisser derrière (lot 19)', () => {
    poser({ get() { throw new Error('SecurityError') } })
    expect(etatDeLAppareil()).toBe('refuse')
    poser({ value: faux(true) })
    expect(etatDeLAppareil()).toBe('refuse')
    const s = faux()
    poser({ value: s })
    expect(etatDeLAppareil()).toBe('garde')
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

  it('presque plein, une sonde d’un caractère passerait : l’alerte vient avant de perdre une étoile (#153)', () => {
    const s = faux()
    const ecrire = s.setItem.bind(s)
    s.setItem = (c, v) => {
      if (c.length + v.length > 16) throw new Error('QuotaExceededError')
      ecrire(c, v)
    }
    poser({ value: s })
    expect(etatDeLAppareil()).toBe('presque-plein')
  })

  it('une séance refusée se sait ; la place revenue, elle s’écrit avec la première écriture qui passe (#153)', async () => {
    const s = faux(true)
    poser({ value: s })
    let prevenu = 0
    const quitter = suivreLeStockage(() => prevenu++)
    finirPourAujourdhui(1, '2026-12-29')
    expect(ecritureRefusee()).toBe(true)
    // Une seule fois pour les deux écritures, et jamais pendant : React dessine peut-être.
    expect(prevenu).toBe(0)
    await Promise.resolve()
    expect(prevenu).toBe(1)
    s.pleine = false
    ajouterEtoile('coucou')
    expect(ecritureRefusee()).toBe(false)
    expect(s.m.get('doremi.seances')).toBe('[1]')
    expect(s.m.get('doremi.seance-du-jour')).toContain('2026-12-29')
    await Promise.resolve()
    expect(prevenu).toBe(2)
    quitter()
  })

  it('tant qu’une étoile n’est pas écrite, l’appareil ne « garde » pas, même si la sonde passe (#153)', () => {
    const s = faux()
    const ecrire = s.setItem.bind(s)
    s.setItem = (c, v) => {
      if (c === 'doremi.etoiles') throw new Error('QuotaExceededError')
      ecrire(c, v)
    }
    poser({ value: s })
    ajouterEtoile('coucou')
    expect(etatDeLAppareil()).toBe('refuse')
    s.setItem = ecrire
    expect(etatDeLAppareil()).toBe('garde')
    expect(s.m.get('doremi.etoiles')).toBe('{"coucou":1}')
  })

  it('trop peu de place pour la sonde, assez pour l’étoile : ce qui attendait s’écrit, et rien ne dit « refuse » (#153)', () => {
    const s = faux(true)
    poser({ value: s })
    ajouterEtoile('coucou')
    expect(etatDeLAppareil()).toBe('refuse')
    const ecrire = (c: string, v: string) => void s.m.set(c, v)
    s.setItem = (c, v) => {
      if (c.length + v.length > 60) throw new Error('QuotaExceededError')
      ecrire(c, v)
    }
    expect(etatDeLAppareil()).toBe('presque-plein')
    expect(s.m.get('doremi.etoiles')).toBe('{"coucou":1}')
  })

  it('l’étoile d’un jeu refusée se sait, se compte le temps de la page, et s’écrit quand la place revient ; l’autre onglet a raison (#178)', () => {
    const s = faux(true)
    poser({ value: s })
    ajouterEtoileDuJeu('tambour')
    expect(ajouterEtoileDuJeu('tambour')).toBe(2)
    expect(etatDeLAppareil()).toBe('refuse')
    s.pleine = false
    expect(etatDeLAppareil()).toBe('garde')
    expect(s.m.get('doremi.etoiles-jeux')).toBe('{"tambour":2}')
    s.pleine = true
    ajouterEtoileDuJeu('tambour')
    s.pleine = false
    s.m.set('doremi.etoiles-jeux', '{"tambour":7,"voix":1}')
    expect(lireEtoilesDuJeu('tambour')).toBe(7)
    expect(ajouterEtoileDuJeu('tambour')).toBe(8)
    expect(s.m.get('doremi.etoiles-jeux')).toBe('{"tambour":8,"voix":1}')
  })

  describe('deux onglets : ce qui attend n’écrase pas ce que l’autre a fait depuis (#153)', () => {
    /** Cet onglet a une étoile refusée ; l'appareil en contenait déjà une autre. */
    function etoileRefusee() {
      const s = faux()
      s.m.set('doremi.etoiles', '{"mi-re-do":1}')
      poser({ value: s })
      s.pleine = true
      ajouterEtoile('coucou')
      expect(lireEtoiles()).toEqual({ 'mi-re-do': 1, coucou: 1 })
      s.pleine = false
      return s
    }
    const DE_L_AUTRE = '{"coucou":3,"frere-jacques":2}'

    it('l’autre a gagné des étoiles : elles restent, la refusée est abandonnée, et l’écran ne la montre plus', async () => {
      const s = etoileRefusee()
      s.m.set('doremi.etoiles', DE_L_AUTRE)
      let prevenu = 0
      const quitter = suivreLeStockage(() => prevenu++)
      expect(etatDeLAppareil()).toBe('garde')
      expect(s.m.get('doremi.etoiles')).toBe(DE_L_AUTRE)
      expect(lireEtoiles()).toEqual({ coucou: 3, 'frere-jacques': 2 })
      await Promise.resolve()
      expect(prevenu).toBe(1)
      quitter()
    })

    it('l’autre a tout remis à zéro : les étoiles ne reviennent pas', () => {
      const s = etoileRefusee()
      s.m.delete('doremi.etoiles')
      expect(etatDeLAppareil()).toBe('garde')
      expect(s.m.has('doremi.etoiles')).toBe(false)
      expect(lireEtoiles()).toEqual({})
    })

    /** Rien dans l'appareil, une étoile refusée ici : « rien » avant, « rien » après la remise à zéro, seul l'autre onglet peut le dire. */
    function premiereRefusee() {
      const s = faux(true)
      poser({ value: s })
      ajouterEtoile('coucou')
      s.pleine = false
      return s
    }
    const ETOILES = 'doremi.etoiles'

    it('l’appareil était vide, l’autre gagne une étoile puis remet tout à zéro : celle d’ici ne revient pas (lot 54)', async () => {
      const s = premiereRefusee()
      let prevenu = 0
      const quitter = suivreLeStockage(() => prevenu++)
      await Promise.resolve()
      prevenu = 0
      unAutreOngletAEcrit({ key: ETOILES, oldValue: null, newValue: DE_L_AUTRE })
      unAutreOngletAEcrit({ key: ETOILES, oldValue: DE_L_AUTRE, newValue: null })
      await Promise.resolve()
      expect(prevenu).toBe(1)
      expect(etatDeLAppareil()).toBe('garde')
      expect(s.m.has(ETOILES)).toBe(false)
      expect(lireEtoiles()).toEqual({})
      quitter()
    })

    it('une nouvelle en retard, d’avant le refus, ou d’un autre réglage : l’étoile d’ici attend toujours, et s’écrit (lot 54)', () => {
      const s = etoileRefusee()
      const vu = s.m.get(ETOILES)!
      unAutreOngletAEcrit({ key: ETOILES, oldValue: null, newValue: '{"coucou":9}' })
      unAutreOngletAEcrit({ key: ETOILES, oldValue: '{"coucou":9}', newValue: vu })
      unAutreOngletAEcrit({ key: 'doremi.la', oldValue: null, newValue: '445' })
      unAutreOngletAEcrit({ key: null, oldValue: null, newValue: null })
      expect(etatDeLAppareil()).toBe('garde')
      expect(JSON.parse(s.m.get(ETOILES)!)).toEqual({ 'mi-re-do': 1, coucou: 1 })
    })

    it('une étoile de plus ici s’ajoute à celles de l’autre, pas à l’ancien compte', () => {
      const s = etoileRefusee()
      s.m.set('doremi.etoiles', DE_L_AUTRE)
      expect(ajouterEtoile('coucou')).toBe(4)
      expect(JSON.parse(s.m.get('doremi.etoiles')!)).toEqual({ coucou: 4, 'frere-jacques': 2 })
    })

    it('personne n’y a touché : deux étoiles refusées de suite s’écrivent quand la place revient', () => {
      const s = etoileRefusee()
      s.pleine = true
      ajouterEtoile('coucou')
      s.pleine = false
      expect(etatDeLAppareil()).toBe('garde')
      expect(JSON.parse(s.m.get('doremi.etoiles')!)).toEqual({ 'mi-re-do': 1, coucou: 2 })
    })
  })
})
