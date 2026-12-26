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

  // Issue 21 : thème n° 1 des détecteurs lus dans l'étude du 26/12 (G6, G14) — la grosse corde
  // entendue une octave trop haut. Avant le contrôle de l'octave, les trois quarts de ces sons
  // étaient rendus à l'octave au-dessus.
  for (const fe of [44100, 48000]) {
    it(`fondamentale faible, deuxième harmonique dominant : jamais l’octave au-dessus, sur les six cordes, avec ou sans bruit (${fe} Hz)`, () => {
      for (const corde of CORDES) {
        for (const fondamentale of [0.05, 0.1, 0.2, 0.3]) {
          for (const troisieme of [0.1, 0.2]) {
            for (const souffle of [0, 0.05]) {
              for (const depart of [300, 1700]) {
                const s = son({ hz: frequence(corde.midi), secondes: 0.3, frequenceEchantillonnage: fe, harmoniques: [fondamentale, 1, troisieme, 0.4, troisieme / 2, 0.2] }).subarray(depart, depart + TAILLE)
                const b = bruit(TAILLE, souffle, depart)
                const h = detecterHauteur(s.map((v, i) => v + b[i]!), fe, { hzMin: 55, hzMax: 700 })
                const cas = `corde ${corde.numero}, fondamentale ${fondamentale}, 3e ${troisieme}, bruit ${souffle}`
                expect(h, cas).not.toBeNull()
                expect(Math.abs(ecartEnCents(h!.hz, corde.midi)), cas).toBeLessThan(10)
              }
            }
          }
        }
      }
    })
  }

  it('le contrôle de l’octave ne fait pas descendre une vraie note : chaque corde et son octave, timbres variés, avec bruit', () => {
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

  it('dans un bruit fort, le repli ne rend jamais l’octave en dessous : la bonne note, ou rien', () => {
    let justes = 0
    for (const corde of CORDES) {
      for (const graine of [1, 2, 3, 4, 5, 6]) {
        const s = son({ hz: frequence(corde.midi), secondes: 0.3 }).subarray(300 * graine, 300 * graine + TAILLE)
        const b = bruit(TAILLE, 0.14, graine)
        const h = detecterHauteur(s.map((v, i) => v + b[i]!), 48000, { hzMin: 55, hzMax: 700 })
        if (!h || h.clarte <= 0.8) continue
        const ecart = ecartEnCents(h.hz, corde.midi)
        expect(Math.abs(ecart + 1200), `corde ${corde.numero}, graine ${graine}`).toBeGreaterThan(100)
        expect(Math.abs(ecart - 1200), `corde ${corde.numero}, graine ${graine}`).toBeGreaterThan(100)
        if (Math.abs(ecart) < 30) justes++
      }
    }
    // Et il ne se contente pas de se taire. (À ce niveau de bruit, le repli sert vraiment :
    // avec « le creux le plus profond » d'avant le lot 8, huit de ces sons tombaient d'une octave.)
    expect(justes).toBeGreaterThan(25)
  })

  it('une vraie note qui s’éteint dans le bruit ne descend pas d’une octave : le creux du double doit être nettement plus profond', () => {
    // Sans le rapport exigé entre les deux creux (RAPPORT_OCTAVE), le Mi de la 4e corde frettée,
    // timbre de corde, tombait d'une octave dans ce bruit (vérification des tests du lot 8).
    const timbres = [[1], [1, 0.5, 0.33, 0.2, 0.12], [1, 0.1], [0.5, 1, 0.5], [1, 0, 0.5, 0, 0.3], [1, 0.8, 0.1, 0.5]]
    for (const corde of CORDES) {
      for (const midi of [corde.midi, corde.midi + 12]) {
        for (const harmoniques of timbres) {
          for (let graine = 1; graine <= 8; graine++) {
            const s = son({ hz: frequence(midi), secondes: 0.3, harmoniques, extinction: graine % 2 ? 0.25 : Infinity }).subarray(300 * graine, 300 * graine + TAILLE)
            const b = bruit(TAILLE, 0.1, graine)
            const h = detecterHauteur(s.map((v, i) => v + b[i]!), 48000)
            if (!h || h.clarte <= 0.8) continue
            expect(Math.abs(ecartEnCents(h.hz, midi) + 1200), `midi ${midi}, timbre ${harmoniques.join('/')}, graine ${graine}`).toBeGreaterThan(100)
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
