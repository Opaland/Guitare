import { describe, expect, it } from 'vitest'
import { COULEURS, signe, SIGNES, couleur, ecartEnCents, frequence, midiDe, nom, nomComplet, noteLaPlusProche, octave } from '../../src/core/notes'

describe('notes', () => {
  it('le La du diapason est à 440 Hz et s’écrit La 3', () => {
    expect(frequence(69)).toBe(440)
    expect(nomComplet(69)).toBe('La 3')
  })

  it('le Do du milieu est le Do 3, à 261,63 Hz', () => {
    expect(nom(60)).toBe('Do')
    expect(octave(60)).toBe(3)
    expect(frequence(60)).toBeCloseTo(261.626, 2)
  })

  it('les six cordes à vide d’une guitare ont leur fréquence connue', () => {
    const attendu: [number, string, number][] = [
      [40, 'Mi', 82.41],
      [45, 'La', 110.0],
      [50, 'Ré', 146.83],
      [55, 'Sol', 196.0],
      [59, 'Si', 246.94],
      [64, 'Mi', 329.63],
    ]
    for (const [midi, n, hz] of attendu) {
      expect(nom(midi)).toBe(n)
      expect(frequence(midi)).toBeCloseTo(hz, 2)
    }
  })

  it('fréquence et numéro de note sont réciproques', () => {
    for (let m = 28; m <= 96; m++) expect(midiDe(frequence(m))).toBeCloseTo(m, 9)
  })

  it('mesure l’écart en centièmes de demi-ton', () => {
    expect(ecartEnCents(440, 69)).toBeCloseTo(0, 9)
    expect(ecartEnCents(frequence(69.25), 69)).toBeCloseTo(25, 6)
    expect(ecartEnCents(frequence(68), 69)).toBeCloseTo(-100, 6)
  })

  it('nomme la note la plus proche et son écart', () => {
    const n = noteLaPlusProche(frequence(64.3))
    expect(n.nom).toBe('Mi')
    expect(n.cents).toBeCloseTo(30, 6)
    expect(noteLaPlusProche(frequence(64.6)).nom).toBe('Fa')
  })

  it('suit un autre diapason quand on le demande', () => {
    expect(noteLaPlusProche(442, 442).cents).toBeCloseTo(0, 9)
    expect(noteLaPlusProche(442).cents).toBeGreaterThan(7)
  })
})

/** Contraste WCAG entre deux couleurs #rrggbb. */
function contraste(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!
  }
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x! + 0.05) / (y! + 0.05)
}

describe('couleurs des gommettes', () => {
  it('sept notes, sept couleurs différentes', () => {
    const fonds = Object.values(COULEURS).map((c) => c.fond)
    expect(new Set(fonds).size).toBe(7)
    expect(new Set(Object.values(COULEURS).map((c) => c.nom)).size).toBe(7)
  })

  it('le nom de la note reste lisible sur sa pastille (contraste AA ≥ 4,5)', () => {
    for (const [n, c] of Object.entries(COULEURS)) {
      expect(contraste(c.fond, c.texte), n).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('une note garde sa couleur à toutes les octaves ; les touches noires sont grises', () => {
    expect(couleur(60).nom).toBe('rouge')
    expect(couleur(72).nom).toBe('rouge')
    expect(couleur(40).nom).toBe('jaune')
    expect(couleur(61).nom).toBe('gris')
  })
})

describe('un second repère que la couleur (issue 23)', () => {
  it('sept notes, sept signes différents, de nom comme de tracé', () => {
    expect(Object.keys(SIGNES)).toEqual(Object.keys(COULEURS))
    expect(new Set(Object.values(SIGNES).map((s) => s.nom)).size).toBe(7)
    expect(new Set(Object.values(SIGNES).map((s) => s.trace)).size).toBe(7)
  })

  it('une note garde son signe à toutes les octaves ; les touches noires n’en ont pas', () => {
    expect(signe(60)?.nom).toBe('rond')
    expect(signe(72)?.nom).toBe('rond')
    expect(signe(40)?.nom).toBe(signe(64)?.nom)
    expect(signe(61)).toBeNull()
  })

  it('les paires de couleurs que l’on confond le plus (Do-Fa, Do-Ré, Sol-La) ont des signes sans rapport', () => {
    for (const [a, b] of [['Do', 'Fa'], ['Do', 'Ré'], ['Sol', 'La']] as const) expect(SIGNES[a].nom).not.toBe(SIGNES[b].nom)
  })
})
