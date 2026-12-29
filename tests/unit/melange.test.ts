import { describe, expect, it } from 'vitest'
import { CORDES, gesteDansLeDoute, jugerCorde, jugerEcoute, type Corde, type Etat, type Verdict } from '../../src/core/guitare'
import type { IndiceDeMelange } from '../../src/core/hauteur'
import { frequence } from '../../src/core/notes'
import { aLEcran, TAILLE } from '../ecran-accordeur'
import { bruit } from '../sons'

// #131 : une autre corde sonne encore. Le vrai chemin de l'accordeur : détecteur, lecture stable, verdict.
const FE = 48000
/** Assez pour cinq analyses. */
const COURT = TAILLE + 4 * 2160

/** Nylon ordinaire, fondamentale faible ou absente (petit micro), timbre riche. */
const TIMBRES = { nylon: [1, 0.5, 0.33, 0.2, 0.12], faible: [0.08, 1, 0.7, 0.5, 0.3], absente: [0, 1, 0.7, 0.5, 0.3], riche: [0.6, 1, 0.8, 0.5, 0.5, 0.35, 0.3, 0.2] }
type Timbre = keyof typeof TIMBRES

interface CordePincee {
  midi: number
  timbre: Timbre
  /** Volume, relatif à celui de la corde choisie. */
  niveau?: number
  /** Durée d'extinction (s) ; absente = son tenu. */
  extinction?: number
  phase?: number
  /** Moment où on la pince (s). */
  debut?: number
}

function ensemble(cordes: CordePincee[], n = COURT, souffle = 0.0015): Float32Array {
  const s = bruit(n, souffle, 5)
  for (const { midi, timbre, niveau = 1, extinction = Infinity, phase = 0, debut = 0 } of cordes) {
    const depart = Math.round(debut * FE)
    const poids = TIMBRES[timbre]
    const total = Math.hypot(...poids)
    poids.forEach((p, k) => {
      const w = (2 * Math.PI * frequence(midi) * (k + 1)) / FE
      for (let i = 0; i < s.length - depart; i++) s[i + depart]! += ((0.2 * niveau * p) / total) * Math.exp(-i / FE / extinction) * Math.sin(w * i + phase * (k + 1) ** 2)
    })
  }
  return s
}

/** Tous les verdicts affichés pendant que ce son dure. */
const verdicts = (s: Float32Array, corde: Corde): Verdict[] => aLEcran(s, corde, FE).map((v) => v.montre)
const etats = (s: Float32Array, corde: Corde): Etat[] => verdicts(s, corde).map((v) => v.etat)
const corde = (n: number) => CORDES.find((c) => c.numero === n)!
const GRAVES: Etat[] = ['trop-grave', 'presque-grave']
/** « tendez » sans condition ; « Si c'est bien elle, seule… » en a une. */
const faitTendre = (v: Verdict) => /(?<!Dé|dé)[Tt]endez/.test(v.geste.replace(/Ne tendez plus/g, '')) && !/Si c'est bien elle, seule/.test(v.geste)

describe('une autre corde sonne encore (#131, règle 4)', () => {
  it('les cas de l’étude : corde 5 trop tendue avec la 3, corde 4 juste avec la 6 — jamais « trop grave », la main sur les autres cordes', () => {
    for (const [choisie, autre, ecart] of [[5, 3, 2], [5, 3, 3], [4, 6, 0]] as const) {
      const cas = `corde ${choisie} +${ecart} avec la ${autre}`
      let entendues = 0
      for (const [niveau, extinction] of [[1, Infinity], [1, 1.2], [0.5, Infinity], [0.5, 1.2]] as const) {
        const s = ensemble([{ midi: corde(choisie).midi + ecart, timbre: 'nylon', extinction }, { midi: corde(autre).midi, timbre: 'nylon', niveau, extinction, phase: 1 }])
        const vus = verdicts(s, corde(choisie))
        entendues += vus.length
        for (const v of vus) {
          expect(v.etat, cas).toBe('melange')
          expect(v.geste, cas).toMatch(/^Ne tournez rien\. Posez la main sur les autres cordes.*repincez la corde/)
          expect(v.geste, cas).not.toMatch(/tende[zs]/i)
        }
      }
      expect(entendues, cas).toBeGreaterThan(0)
    }
  })

  // Les douze seuls mélanges d'un balayage de 450 où, sans le doute, l'écran disait « tendez » sans condition ou
  // « Juste ! » d'une corde nettement trop haute : la note lue était à −200
  // centièmes (les deux premiers) ou à la bonne note. [choisie, autre, écart en demi-tons, volume de l'autre, timbres]
  it.each([
    [6, 4, 0.6, 2.5, 'nylon', 'nylon'],
    [6, 4, 3, 2.5, 'faible', 'faible'],
    [6, 2, 0.6, 1, 'faible', 'faible'],
    [6, 2, 0.6, 2.5, 'riche', 'nylon'],
    [6, 2, 1, 1, 'nylon', 'nylon'],
    [6, 2, 1, 2.5, 'faible', 'faible'],
    [6, 2, 2, 2.5, 'nylon', 'nylon'],
    [6, 1, 0.6, 1, 'nylon', 'nylon'],
    [6, 1, 1, 2.5, 'nylon', 'nylon'],
    [5, 1, 0.6, 1, 'absente', 'riche'],
    [5, 1, 0.6, 2.5, 'nylon', 'nylon'],
    [5, 1, 1, 2.5, 'absente', 'riche'],
  ] as const)('corde %i avec la %i, +%d demi-ton, %d fois plus fort (%s, %s)', (n, autre, ecart, niveau, timbre, second) => {
    const vus = etats(ensemble([{ midi: corde(n).midi + ecart, timbre }, { midi: corde(autre).midi, timbre: second, niveau, phase: 1 }]), corde(n))
    for (const etat of vus) expect(['melange', 'danger', 'trop-aigu']).toContain(etat)
  })

  it('balayage : jamais « tendez » sans condition ni « Juste ! » de travers quand une autre corde sonne', () => {
    let doutes = 0
    let n = 0
    const rates: string[] = []
    // Les paires où la période commune trompait le plus souvent.
    for (const [choisie, autre] of [[5, 6], [5, 3], [4, 6], [4, 2], [3, 4], [3, 1], [2, 3], [2, 1], [1, 6], [1, 2]] as const) {
      const c = corde(choisie)
      for (const ecart of [0, 1, 3]) {
        for (const niveau of [1, 2.5]) {
          const [timbre, second] = ([['nylon', 'nylon'], ['faible', 'faible'], ['riche', 'nylon'], ['absente', 'riche']] as const)[n % 4]!
          const extinction = n % 3 === 0 ? 1.2 : Infinity
          const vus = verdicts(ensemble([{ midi: c.midi + ecart, timbre, extinction }, { midi: corde(autre).midi, timbre: second, niveau, phase: 1 + (n % 5), extinction }]), c)
          n++
          if (vus.some((v) => v.etat === 'melange')) doutes++
          if (vus.some((v) => faitTendre(v) || (ecart > 0 && v.etat === 'juste'))) rates.push(`corde ${choisie} +${ecart}, ${niveau} × corde ${autre}, ${timbre}`)
        }
      }
    }
    expect(rates).toEqual([])
    // Le doute sert vraiment, il n'est pas là pour la forme.
    expect(doutes).toBeGreaterThan(30)
  }, 30_000)

  it('une corde seule garde son verdict, même sans sa fondamentale, même quand elle s’éteint', () => {
    let n = 0
    for (const c of CORDES) {
      for (const timbre of Object.keys(TIMBRES) as Timbre[]) {
        for (const extinction of [Infinity, 0.4]) {
          const ecart = [-6, -3, -0.4, 0, 2][n++ % 5]!
          const vus = etats(ensemble([{ midi: c.midi + ecart, timbre, extinction }]), c)
          const cas = `corde ${c.numero} ${ecart}, ${timbre}`
          expect(vus.length, cas).toBeGreaterThan(0)
          expect(vus, cas).not.toContain('melange')
          if (ecart < 0 && ecart >= -3) expect(GRAVES.includes(vus[0]!) || vus[0] === 'autre-corde', cas).toBe(true)
        }
      }
    }
  }, 30_000)

  it('une corde trop tendue seule dit « Stop ! », et une autre qui vibre à peine ne l’en empêche pas', () => {
    for (const niveau of [0, 0.1]) {
      const vus = etats(ensemble([{ midi: 48, timbre: 'nylon' }, { midi: 55, timbre: 'nylon', niveau }]), corde(5))
      expect(new Set(vus), String(niveau)).toEqual(new Set(['danger']))
    }
  })

  it('« Stop ! » passe avant le doute, et une seule trame suspecte ne suffit pas à douter', () => {
    const suspect = (hz: number): IndiceDeMelange => ({ hz, horsNote: 0.4, commune: false })
    const [trois, dix] = [frequence(48), frequence(44.5)]
    expect(jugerEcoute(trois, [suspect(trois), suspect(trois), suspect(trois)], corde(5)).etat).toBe('danger')
    expect(jugerEcoute(dix, [suspect(dix)], corde(5)).etat).toBe('trop-grave')
    expect(jugerEcoute(dix, [suspect(dix), suspect(dix)], corde(5)).etat).toBe('melange')
  })

  it('la part étrangère qui fait douter : 2 % quand l’écran dirait « tendez », 5 % quand se tromper ne casse rien', () => {
    const etat = (midi: number, horsNote: number) => jugerEcoute(frequence(midi), Array(3).fill({ hz: frequence(midi), horsNote, commune: false }), corde(5)).etat
    for (const [midi, etatSeul] of [[44.5, 'trop-grave'], [44.85, 'presque-grave']] as const) {
      expect(etat(midi, 0.015)).toBe(etatSeul)
      expect(etat(midi, 0.03)).toBe('melange')
    }
    for (const [midi, etatSeul] of [[45, 'juste'], [45.5, 'trop-aigu']] as const) {
      expect(etat(midi, 0.04)).toBe(etatSeul)
      expect(etat(midi, 0.06)).toBe('melange')
    }
  })

  it('près de la note, une corde dont seuls les harmoniques 2, 3 et 4 arrivent n’est pas prise pour deux cordes', () => {
    const hz = frequence(39.6)
    const commune: IndiceDeMelange = { hz, horsNote: 0, commune: true }
    expect(jugerEcoute(hz, [commune, commune, commune], corde(6)).etat).toBe('trop-grave')
  })

  it('très loin en dessous, sans corde reconnue : on fait vérifier qu’elle sonne seule avant de tendre', () => {
    // La 6, un ton trop basse, sous la 4 : ses harmoniques recouvrent ceux de la 4, rien ne les distingue.
    for (const midi of [38.8, 40]) {
      const v = jugerEcoute(frequence(midi), [], corde(4))
      expect(v.etat).toBe('autre-corde')
      expect(v.geste).toMatch(/Posez la main sur les autres cordes et pincez la corde 4.*Si c'est bien elle, seule, .*tendez d'un quart de tour, doucement, et repincez : l'écran dit si ça monte\. S'il ne le dit pas, arrêtez/)
    }
  })

  it('une voisine mal accordée, qui ne ressemble à aucune corde : « tendez » a toujours sa condition', () => {
    // Corde 1 choisie et juste, la 2 trop basse de 1,2 demi-ton et seule à sonner.
    const v = jugerEcoute(frequence(57.8), [], corde(1))
    expect(v.cents).toBeCloseTo(-620)
    expect(v.entendue).toBeUndefined()
    expect(v.geste).toMatch(/^Posez la main sur les autres cordes et pincez la corde 1, la plus fine\. Si c'est bien elle, seule/)
    for (const c of CORDES) {
      for (let cents = -251; cents > -2000; cents -= 7) expect(faitTendre(jugerCorde(frequence(c.midi + cents / 100), c)), `corde ${c.numero} ${cents}`).toBe(false)
    }
    // En deçà, c'est bien elle : le geste ordinaire.
    expect(faitTendre(jugerCorde(frequence(corde(1).midi - 2.45), corde(1)))).toBe(true)
  })

  it('dans le doute entre deux cordes (lot 19) aussi, plusieurs sons ne font rien tourner', () => {
    const v = jugerEcoute(frequence(44), Array(3).fill({ hz: frequence(44), horsNote: 0.4, commune: false }), corde(5))
    expect(gesteDansLeDoute(v, corde(5), corde(6))).toBe(v.geste)
  })
})

describe('un doute qui naît pendant que la corde s’éteint (#131)', () => {
  /** Une corde seule jusqu'au silence : le souffle de la pièce, ou le ronflement d'un transformateur, finit par compter. */
  const seule = (midi: number, timbre: Timbre, souffle: number, ronflement: number) =>
    ensemble([{ midi, timbre, niveau: 0.6, extinction: 0.7 }], 3 * FE, souffle).map((v, i) => v + ronflement * Math.sin((2 * Math.PI * 100 * i) / FE))

  it.each([
    [5, -1, 'nylon', 0.006, 0],
    [3, 0, 'nylon', 0.006, 0],
    [2, -1.5, 'nylon', 0.0015, 0.004],
    [3, -1.5, 'nylon', 0.0015, 0.004],
    [6, 0, 'faible', 0.0015, 0.004],
  ] as const)('corde %i à %d demi-ton (%s), souffle %d, ronflement %d : le verdict reste jusqu’au bout', (n, ecart, timbre, souffle, ronflement) => {
    const vues = aLEcran(seule(corde(n).midi + ecart, timbre, souffle, ronflement), corde(n), FE)
    // Sans quoi le test ne prouverait rien : le doute est bien né, mais pas tout de suite.
    expect(vues.slice(0, 8).some((v) => v.brut.etat === 'melange')).toBe(false)
    expect(vues.some((v) => v.brut.etat === 'melange')).toBe(true)
    expect(new Set(vues.map((v) => v.montre.etat))).toEqual(new Set([ecart === 0 ? 'juste' : 'trop-grave']))
  })

  it('une autre corde pincée pendant « tendez » : le doute apparaît ; deux cordes dès l’attaque : il reste', () => {
    const vues = aLEcran(ensemble([{ midi: 44, timbre: 'nylon', extinction: 1.5 }, { midi: 55, timbre: 'nylon', niveau: 0.6, debut: 1, phase: 1 }], 2 * FE), corde(5), FE)
    expect(vues.find((v) => v.t > 800)!.montre.etat).toBe('trop-grave')
    expect(vues.at(-1)!.montre.etat).toBe('melange')
    const deux = aLEcran(ensemble([{ midi: 48, timbre: 'nylon', extinction: 0.7 }, { midi: 55, timbre: 'nylon', extinction: 0.7, phase: 1 }], 1.5 * FE), corde(5), FE)
    expect(new Set(deux.map((v) => v.montre.etat))).toEqual(new Set(['melange']))
  })
})
