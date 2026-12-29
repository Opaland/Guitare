import { describe, expect, it } from 'vitest'
import { CORDES, gesteDansLeDoute, jugerEcoute, PLAGE_GUITARE, type Corde, type Etat, type Verdict } from '../../src/core/guitare'
import { chercherMelange, detecterHauteur, Lissage, type IndiceDeMelange } from '../../src/core/hauteur'
import { frequence } from '../../src/core/notes'
import { bruit } from '../sons'

// #131 : une autre corde sonne encore. Le vrai chemin de l'accordeur : détecteur, lecture stable, verdict.
const FE = 48000
const TAILLE = 4096
/** 45 ms entre deux analyses, comme `src/audio/micro.ts`. */
const PAS = 2160
const TRAMES = 5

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
}

function ensemble(cordes: CordePincee[]): Float32Array {
  const s = bruit(TAILLE + PAS * TRAMES, 0.0015, 5)
  for (const { midi, timbre, niveau = 1, extinction = Infinity, phase = 0 } of cordes) {
    const poids = TIMBRES[timbre]
    const total = Math.hypot(...poids)
    poids.forEach((p, k) => {
      const w = (2 * Math.PI * frequence(midi) * (k + 1)) / FE
      for (let i = 0; i < s.length; i++) s[i]! += ((0.2 * niveau * p) / total) * Math.exp(-i / FE / extinction) * Math.sin(w * i + phase * (k + 1) ** 2)
    })
  }
  return s
}

/** Tous les verdicts affichés pendant que ce son dure. */
function verdicts(s: Float32Array, corde: Corde): Verdict[] {
  const lissage = new Lissage()
  let indices: IndiceDeMelange[] = []
  const rendus: Verdict[] = []
  for (let k = 0; k < TRAMES; k++) {
    const trame = s.subarray(k * PAS, k * PAS + TAILLE)
    const h = detecterHauteur(trame, FE, PLAGE_GUITARE)
    const brut = h && h.clarte > 0.8 ? h.hz : null
    const hz = lissage.ajouter(brut)
    if (brut !== null) indices = [...indices, chercherMelange(trame, FE, brut)].slice(-5)
    if (hz !== null) rendus.push(jugerEcoute(hz, indices, corde))
  }
  return rendus
}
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

  it('balayage : toutes les paires de cordes, de juste à +300 centièmes, plusieurs volumes, timbres et phases', () => {
    let doutes = 0
    let n = 0
    const rates: string[] = []
    for (const c of CORDES) {
      for (const autre of CORDES) {
        if (autre === c) continue
        for (const ecart of [0, 1, 2, 3]) {
          for (const niveau of [0.4, 1, 2.5]) {
            const [timbre, second] = ([['nylon', 'nylon'], ['faible', 'faible'], ['riche', 'nylon'], ['absente', 'riche']] as const)[n % 4]!
            const extinction = n % 3 === 0 ? 1.2 : Infinity
            const vus = verdicts(ensemble([{ midi: c.midi + ecart, timbre, extinction }, { midi: autre.midi, timbre: second, niveau, phase: 1 + (n % 5), extinction }]), c)
            n++
            if (vus.some((v) => v.etat === 'melange')) doutes++
            if (vus.some(faitTendre)) rates.push(`corde ${c.numero} +${ecart}, ${niveau} × corde ${autre.numero}, ${timbre}`)
          }
        }
      }
    }
    expect(rates).toEqual([])
    // Le doute sert vraiment, il n'est pas là pour la forme.
    expect(doutes).toBeGreaterThan(80)
  }, 60_000)

  it('une corde seule garde son verdict, même sans sa fondamentale, même quand elle s’éteint', () => {
    for (const c of CORDES) {
      for (const ecart of [-6, -3, -0.4, 0, 2]) {
        for (const timbre of Object.keys(TIMBRES) as Timbre[]) {
          for (const extinction of [Infinity, 0.4]) {
            const vus = etats(ensemble([{ midi: c.midi + ecart, timbre, extinction }]), c)
            const cas = `corde ${c.numero} ${ecart}, ${timbre}`
            expect(vus.length, cas).toBeGreaterThan(0)
            expect(vus, cas).not.toContain('melange')
            if (ecart < 0 && ecart >= -3) expect(GRAVES.includes(vus[0]!) || vus[0] === 'autre-corde', cas).toBe(true)
          }
        }
      }
    }
  }, 60_000)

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
      expect(v.geste).toMatch(/Posez la main sur les autres cordes et pincez la corde 4.*Si c'est bien elle, seule, .*tendez d'un quart de tour, doucement ; si ce chiffre ne baisse pas, arrêtez/)
    }
  })

  it('dans le doute entre deux cordes (lot 19) aussi, plusieurs sons ne font rien tourner', () => {
    const v = jugerEcoute(frequence(44), Array(3).fill({ hz: frequence(44), horsNote: 0.4, commune: false }), corde(5))
    expect(gesteDansLeDoute(v, corde(5), corde(6))).toBe(v.geste)
  })
})
