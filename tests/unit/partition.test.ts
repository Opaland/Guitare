import { describe, expect, it } from 'vitest'
import { estCouche, HAUTEUR_COUCHE, lignesVisibles, placePourUneLigne } from '../../src/core/partition'

describe('la partition s’adapte à l’écran', () => {
  it('deux lignes sur un téléphone, davantage sur un écran haut', () => {
    for (const hauteur of [360, 568, 640, 664, 800]) expect(lignesVisibles(hauteur), `${hauteur}`).toBe(2)
    expect(lignesVisibles(915)).toBe(3)
    expect(lignesVisibles(1024)).toBe(3)
    expect(lignesVisibles(1280)).toBe(4)
  })

  it('une ligne de ronds a la place de l’écran, jamais plus que sur un téléphone ordinaire', () => {
    expect(placePourUneLigne(360)).toBe(288)
    expect(placePourUneLigne(320)).toBe(248)
    expect(placePourUneLigne(800)).toBe(288)
    expect(placePourUneLigne(100)).toBe(200)
  })

  it('téléphone couché : plus large que haut, et pas assez haut pour empiler', () => {
    expect(estCouche(640, 360)).toBe(true)
    expect(estCouche(844, 390)).toBe(true)
    expect(estCouche(360, 640)).toBe(false)
    // Une tablette couchée a la hauteur qu'il faut.
    expect(estCouche(1280, 800)).toBe(false)
    expect(estCouche(HAUTEUR_COUCHE + 100, HAUTEUR_COUCHE + 1)).toBe(false)
  })
})
