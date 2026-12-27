import { describe, expect, it } from 'vitest'
import { CORDES } from '../../src/core/guitare'
import { detecterHauteur, Lissage } from '../../src/core/hauteur'
import { PLAGE_CLAVIER } from '../../src/core/instruments'
import { ecartEnCents, frequence } from '../../src/core/notes'
import { bruit, son } from '../sons'

const TAILLE = 4096

function entendre(hz: number, fe: number, harmoniques?: number[]) {
  return detecterHauteur(son({ hz, secondes: 0.2, frequenceEchantillonnage: fe, harmoniques }).subarray(1000, 1000 + TAILLE), fe)
}

describe('détecteur de hauteur', () => {
  for (const fe of [44100, 48000]) {
    it(`retrouve les six cordes à moins de 2 centièmes, à ${fe} Hz`, () => {
      for (const corde of CORDES) {
        const h = entendre(frequence(corde.midi), fe)
        expect(h, `corde ${corde.numero}`).not.toBeNull()
        expect(Math.abs(ecartEnCents(h!.hz, corde.midi)), `corde ${corde.numero}`).toBeLessThan(2)
      }
    })
  }

  for (const fe of [44100, 48000]) {
    it(`au clavier, entend toute note de 60 à 2 000 Hz, sans trou, à ${fe} Hz (audit du 27/12)`, () => {
      for (let hz = 65; hz <= 2000; hz *= 2 ** (1 / 24)) {
        const h = detecterHauteur(son({ hz, secondes: 0.2, frequenceEchantillonnage: fe }).subarray(1000, 1000 + TAILLE), fe, PLAGE_CLAVIER)
        expect(h, `${hz.toFixed(0)} Hz`).not.toBeNull()
        expect(Math.abs(1200 * Math.log2(h!.hz / hz)), `${hz.toFixed(0)} Hz`).toBeLessThan(15)
      }
    })
  }

  it('mesure un désaccord de 15 centièmes sans l’arrondir', () => {
    const h = entendre(frequence(45.15), 48000)
    expect(ecartEnCents(h!.hz, 45)).toBeCloseTo(15, 0)
  })

  it('ne se trompe pas d’octave quand la fondamentale est presque absente', () => {
    // Petit haut-parleur ou micro de téléphone : le grave passe mal.
    const h = entendre(frequence(40), 48000, [0.08, 1, 0.7, 0.5, 0.3])
    expect(Math.abs(ecartEnCents(h!.hz, 40))).toBeLessThan(5)
  })

  it('le détecteur ne fait pas descendre une vraie note : chaque corde et son octave, timbres variés, avec bruit', () => {
    const timbres = [[1], [1, 0.5, 0.33, 0.2, 0.12], [1, 0.1], [0.5, 1, 0.5], [1, 0, 0.5, 0, 0.3], [1, 0.8, 0.1, 0.5]]
    for (const corde of CORDES) {
      for (const midi of [corde.midi, corde.midi + 12, corde.midi + 0.3]) {
        for (const harmoniques of timbres) {
          for (const graine of [1, 2, 3]) {
            const s = son({ hz: frequence(midi), secondes: 0.3, harmoniques, extinction: graine === 2 ? 0.25 : Infinity }).subarray(400 * graine, 400 * graine + TAILLE)
            const b = bruit(TAILLE, 0.05, graine)
            const h = detecterHauteur(s.map((v, i) => v + b[i]!), 48000)
            const cas = `midi ${midi}, timbre ${harmoniques.join('/')}, graine ${graine}`
            expect(h, cas).not.toBeNull()
            expect(Math.abs(ecartEnCents(h!.hz, midi)), cas).toBeLessThan(10)
          }
        }
      }
    }
  })

  // Relecture adverse du lot 8 : un contrôle de l'octave dans le détecteur rendait la corde de Ré
  // une octave trop bas dès que la corde de La voisine vibrait encore — et l'accordeur disait
  // « Tendez » sur une corde juste (règle 4). Le détecteur ne descend jamais d'une octave de lui-même.
  it('une corde juste avec sa voisine qui vibre encore n’est jamais rendue une octave trop bas', () => {
    const grave = [0.2, 1, 0.3, 0.4, 0.1]
    const paires = [[4, 5], [3, 4], [3, 2], [2, 3], [1, 2]] as const
    for (const fe of [44100, 48000]) {
      for (const [jouee, voisine] of paires) {
        for (const part of [0.1, 0.15, 0.2]) {
          const a = son({ hz: frequence(CORDES.find((c) => c.numero === jouee)!.midi), secondes: 0.3, frequenceEchantillonnage: fe, harmoniques: grave })
          const b = son({ hz: frequence(CORDES.find((c) => c.numero === voisine)!.midi), secondes: 0.3, frequenceEchantillonnage: fe, harmoniques: grave })
          for (const depart of [500, 2000, 4000]) {
            const trame = a.subarray(depart, depart + TAILLE).map((v, i) => v + part * b[depart + i]!)
            const h = detecterHauteur(trame, fe, { hzMin: 55, hzMax: 700 })
            if (!h || h.clarte <= 0.8) continue
            const ecart = ecartEnCents(h.hz, CORDES.find((c) => c.numero === jouee)!.midi)
            expect(ecart, `corde ${jouee} + ${part} × corde ${voisine}, ${fe} Hz, départ ${depart}`).toBeGreaterThan(-600)
          }
        }
      }
    }
  })

  it('une trame s’analyse en quelques millisecondes : le téléphone suit une vingtaine d’analyses par seconde', () => {
    const s = son({ hz: frequence(40), secondes: 0.3 }).subarray(0, TAILLE)
    detecterHauteur(s, 48000, { hzMin: 55, hzMax: 700 })
    const debut = performance.now()
    for (let i = 0; i < 20; i++) detecterHauteur(s, 48000, { hzMin: 55, hzMax: 700 })
    // Très large : la machine de la CI n'est pas un téléphone. Seul un calcul cinq fois plus lent se verrait.
    expect((performance.now() - debut) / 20).toBeLessThan(25)
  })

  it('ne prend pas un sinus pur pour son octave grave', () => {
    const h = entendre(frequence(64), 48000, [1])
    expect(Math.abs(ecartEnCents(h!.hz, 64))).toBeLessThan(2)
  })

  it('entend le piano jusqu’au Do aigu d’un petit clavier', () => {
    for (const midi of [48, 60, 72, 84]) {
      const h = entendre(frequence(midi), 48000, [1, 0.4, 0.15])
      expect(Math.abs(ecartEnCents(h!.hz, midi)), `midi ${midi}`).toBeLessThan(3)
    }
  })

  it('se tait dans le silence', () => {
    expect(detecterHauteur(new Float32Array(TAILLE), 48000)).toBeNull()
    expect(detecterHauteur(son({ hz: 110, amplitude: 0.004 }).subarray(0, TAILLE), 48000)).toBeNull()
  })

  it('se tait dans le bruit', () => {
    expect(detecterHauteur(bruit(TAILLE, 0.3), 48000)).toBeNull()
  })

  it('reconnaît encore la note avec du bruit autour', () => {
    const s = son({ hz: frequence(55), secondes: 0.2 }).subarray(0, TAILLE)
    const b = bruit(TAILLE, 0.05, 7)
    const melange = s.map((v, i) => v + b[i]!)
    expect(Math.abs(ecartEnCents(detecterHauteur(melange, 48000)!.hz, 55))).toBeLessThan(5)
  })
})

describe('lecture stable', () => {
  it('attend trois mesures d’accord avant de parler', () => {
    const l = new Lissage()
    expect(l.ajouter(110)).toBeNull()
    expect(l.ajouter(110.2)).toBeNull()
    expect(l.ajouter(110.1)).toBeCloseTo(110.1, 5)
  })

  it('ignore une mesure aberrante isolée', () => {
    const l = new Lissage()
    for (const hz of [110, 110.1, 110.2]) l.ajouter(hz)
    expect(l.ajouter(220)).toBeCloseTo(110.2, 1)
  })

  it('ne dit rien quand les mesures ne sont pas d’accord', () => {
    const l = new Lissage()
    let v: number | null = 0
    for (const hz of [110, 147, 196, 247, 330]) v = l.ajouter(hz)
    expect(v).toBeNull()
  })

  it('garde la note pendant un court silence, puis l’oublie', () => {
    const l = new Lissage(5, 3, 0.7, 4)
    for (const hz of [110, 110, 110]) l.ajouter(hz)
    expect(l.ajouter(null)).toBe(110)
    l.ajouter(null)
    l.ajouter(null)
    expect(l.ajouter(null)).toBeNull()
  })
})
