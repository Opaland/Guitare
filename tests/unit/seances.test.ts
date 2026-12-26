import { describe, expect, it } from 'vitest'
import { morceau } from '../../src/core/morceaux'
import { accord, type Accord } from '../../src/core/accords'
import { annonceDeSeance, effacerSeances, jourLocal, lireJourDeSeance, lireSeancesFaites, marquerSeance, noterJourDeSeance, seanceDuJour, seanceFaiteAujourdhui, SEANCES } from '../../src/core/seances'

const ROUTES_FIXES = ['guitare', 'piano', 'morceaux', 'accords', 'accords/mim/guitare', 'parents/gommettes']

describe('les séances de cinq minutes', () => {
  it('huit séances numérotées de 1 à 8, deux à trois étapes chacune', () => {
    expect(SEANCES.map((s) => s.numero)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    for (const s of SEANCES) {
      expect(s.etapes.length, s.titre).toBeGreaterThanOrEqual(2)
      expect(s.etapes.length, s.titre).toBeLessThanOrEqual(3)
    }
  })

  it('chaque lien mène à un écran ou à un morceau qui existe', () => {
    for (const s of SEANCES) {
      for (const e of s.etapes) {
        if (!e.route) continue
        expect(e.bouton, `${s.titre} : un lien a un bouton`).toBeTruthy()
        if (e.route.startsWith('morceaux/')) expect(morceau(e.route.slice(9)), e.route).toBeDefined()
        else expect(ROUTES_FIXES, e.route).toContain(e.route)
      }
    }
  })

  it('la séance du premier accord ouvre bien le Mi mineur à la guitare (revue du lot 4)', () => {
    const etape = SEANCES[4]!.etapes.find((e) => e.route?.startsWith('accords/'))!
    const [, id, instrument] = etape.route!.split('/')
    expect(accord(id as Accord['id']).nomComplet).toBe('Mi mineur')
    expect(instrument).toBe('guitare')
    expect(etape.texte).toMatch(/Mi mineur/)
  })

  it('séance 7 : le parent accompagne à la guitare, pas sur les touches de l’enfant', () => {
    expect(SEANCES[6]!.etapes[2]!.texte).toMatch(/à la guitare.*chef au clavier/)
  })

  it('la toute première séance ne demande aucun matériel ni aucune préparation', () => {
    expect(SEANCES[0]!.materiel).toMatch(/rien d’autre/)
    expect(SEANCES[0]!.etapes.some((e) => e.route === 'guitare')).toBe(false)
  })

  it('toute séance avec la guitare commence par dire de l’accorder, ou le rappelle dans le matériel', () => {
    for (const s of SEANCES.filter((x) => /guitare/i.test(x.materiel) && x.numero !== 7)) expect(s.materiel, s.titre).toMatch(/accordée/)
    expect(SEANCES.filter((x) => /guitare/i.test(x.materiel)).length).toBeGreaterThanOrEqual(3)
  })

  it('aucune étape n’est un pavé : 220 caractères au plus', () => {
    for (const s of SEANCES) for (const e of s.etapes) expect(e.texte.length, e.texte).toBeLessThanOrEqual(220)
  })
})

describe('séance du jour', () => {
  const faux = () => {
    const m = new Map<string, string>()
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
  }

  it('la première pas encore faite, même si on en a sauté', () => {
    expect(seanceDuJour([]).numero).toBe(1)
    expect(seanceDuJour([1, 2]).numero).toBe(3)
    expect(seanceDuJour([1, 3]).numero).toBe(2)
    expect(seanceDuJour([1, 2, 3, 4, 5, 6, 7, 8]).numero).toBe(8)
  })

  it('se coche, se décoche, et ignore un stockage abîmé', () => {
    const s = faux()
    expect(marquerSeance(2, true, s)).toEqual([2])
    expect(marquerSeance(1, true, s)).toEqual([1, 2])
    expect(marquerSeance(1, true, s)).toEqual([1, 2])
    expect(marquerSeance(2, false, s)).toEqual([1])
    s.setItem('doremi.seances', '[1,1,"deux",99,3]')
    expect(lireSeancesFaites(s)).toEqual([1, 3])
    s.setItem('doremi.seances', '{')
    expect(lireSeancesFaites(s)).toEqual([])
  })

  it('« à demain » : la séance suivante attend le lendemain', () => {
    const s = faux()
    const soir = new Date(2026, 11, 27, 18, 30)
    const tard = new Date(2026, 11, 27, 23, 59)
    const lendemain = new Date(2026, 11, 28, 0, 1)
    expect(jourLocal(soir)).toBe('2026-12-27')
    expect(jourLocal(new Date(2027, 0, 5, 9))).toBe('2027-01-05')
    expect(seanceFaiteAujourdhui(lireJourDeSeance(s), soir)).toBe(false)
    noterJourDeSeance(jourLocal(soir), s)
    expect(seanceFaiteAujourdhui(lireJourDeSeance(s), soir)).toBe(true)
    expect(seanceFaiteAujourdhui(lireJourDeSeance(s), tard)).toBe(true)
    expect(seanceFaiteAujourdhui(lireJourDeSeance(s), lendemain)).toBe(false)
    // Une horloge de l'appareil reculée ne bloque pas la suite.
    expect(seanceFaiteAujourdhui(lireJourDeSeance(s), new Date(2026, 11, 20))).toBe(false)
  })

  it('l’accueil annonce « à demain » le jour même, la séance suivante le lendemain', () => {
    const jour = new Date(2026, 11, 27, 18)
    expect(annonceDeSeance([], null, jour)).toBe('Séance du jour (5 minutes) : n° 1, Coucou !')
    expect(annonceDeSeance([1], '2026-12-27', jour)).toBe('Séance faite, à demain ! Ensuite : n° 2, Les gommettes')
    expect(annonceDeSeance([1], '2026-12-27', new Date(2026, 11, 28, 8))).toBe('Séance du jour (5 minutes) : n° 2, Les gommettes')
    expect(annonceDeSeance([1, 2, 3, 4, 5, 6, 7, 8], '2026-12-27', jour)).toMatch(/^Les huit séances sont faites/)
  })

  it('le jour noté s’oublie, s’efface avec les séances, et un stockage abîmé ne compte pas', () => {
    const s = faux()
    noterJourDeSeance('2026-12-27', s)
    noterJourDeSeance(null, s)
    expect(lireJourDeSeance(s)).toBeNull()
    noterJourDeSeance('2026-12-27', s)
    effacerSeances(s)
    expect(lireJourDeSeance(s)).toBeNull()
    s.setItem('doremi.seance-jour', 'hier')
    expect(lireJourDeSeance(s)).toBeNull()
  })

  it('le jour est celui de l’appareil, pas le temps universel (tests joués à l’heure de Paris)', () => {
    expect(new Date(2026, 11, 27, 0, 30).getTimezoneOffset()).toBe(-60)
    // 0 h 30 à Paris le 27 : encore le 26 en temps universel.
    expect(jourLocal(new Date('2026-12-26T23:30:00Z'))).toBe('2026-12-27')
    expect(seanceFaiteAujourdhui('2026-12-26', new Date('2026-12-26T23:30:00Z'))).toBe(false)
  })

  it('un stockage qui refuse (navigation privée) ne casse rien', () => {
    const refus = { getItem: () => { throw new Error('refus') }, setItem: () => { throw new Error('refus') }, removeItem: () => { throw new Error('refus') } }
    expect(lireJourDeSeance(refus)).toBeNull()
    expect(() => noterJourDeSeance('2026-12-27', refus)).not.toThrow()
    expect(() => noterJourDeSeance(null, refus)).not.toThrow()
  })
})
