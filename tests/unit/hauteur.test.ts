import { describe, expect, it } from 'vitest'
import { CORDES } from '../../src/core/guitare'
import { detecterHauteur, Lissage } from '../../src/core/hauteur'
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

  it('mesure un désaccord de 15 centièmes sans l’arrondir', () => {
    const h = entendre(frequence(45.15), 48000)
    expect(ecartEnCents(h!.hz, 45)).toBeCloseTo(15, 0)
  })

  it('ne se trompe pas d’octave quand la fondamentale est presque absente', () => {
    // Petit haut-parleur ou micro de téléphone : le grave passe mal.
    const h = entendre(frequence(40), 48000, [0.08, 1, 0.7, 0.5, 0.3])
    expect(Math.abs(ecartEnCents(h!.hz, 40))).toBeLessThan(5)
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
