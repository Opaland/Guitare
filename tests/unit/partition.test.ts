import { describe, expect, it } from 'vitest'
import { MORCEAUX } from '../../src/core/morceaux'
import { estCouche, grossissement, HAUTEUR_COUCHE, lignesVisibles, placePourUneLigne, tailleDesMots, centresDesNotes, ECART, echelleDeLigne, estOurs, hauteurRonde, largeurRonde, MONTEE_MAXIMALE, monteesDeLaLigne, PAS_DE_MONTEE, placerLaLigne } from '../../src/core/partition'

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

  it('tablette tenue droite : les ronds grandissent, sans dépasser l’écran', () => {
    expect(grossissement(800, 1280)).toBe(1.5)
    expect(grossissement(768, 1024)).toBe(1.5)
    expect(grossissement(412, 915)).toBe(1)
    expect(grossissement(1280, 800)).toBe(1)
    expect(placePourUneLigne(800, 1.5)).toBe(432)
    expect(placePourUneLigne(360, 1.5)).toBe(288)
  })

  it('téléphone couché : plus large que haut, et pas assez haut pour empiler', () => {
    expect(estCouche(640, 360)).toBe(true)
    expect(estCouche(844, 390)).toBe(true)
    expect(estCouche(360, 640)).toBe(false)
    // Petite tablette couchée : trop basse aussi (revue du lot 9b).
    expect(estCouche(1024, 600)).toBe(true)
    // Une tablette couchée a la hauteur qu'il faut.
    expect(estCouche(1280, 800)).toBe(false)
    expect(estCouche(HAUTEUR_COUCHE + 100, HAUTEUR_COUCHE + 1)).toBe(false)
  })
})

describe('taille des mots chantés (CI du lot 22)', () => {
  it('14 px quand tout tient ; sinon, la plus grande taille qui garde 6 px entre deux mots', () => {
    expect(tailleDesMots([20, 20], [0, 26])).toBe(14)
    expect(tailleDesMots([20, 20], [0, 60])).toBe(14)
    expect(tailleDesMots([20, 20], [0, 16])).toBe(7)
    // C'est la paire la plus serrée qui décide pour toute la ligne.
    expect(tailleDesMots([10, 20, 20], [0, 60, 76])).toBe(7)
    expect(tailleDesMots([20], [0])).toBe(14)
  })
})

describe('la géométrie des ronds', () => {
  const n = (midi: number, temps = 1) => ({ midi, temps })

  it('l’ours est la grosse corde de Mi, sous le midi 52', () => {
    expect(estOurs(40)).toBe(true)
    expect(estOurs(51)).toBe(true)
    expect(estOurs(52)).toBe(false)
    expect(estOurs(64)).toBe(false)
  })

  it('un rond s’allonge avec la durée et rétrécit pour une note courte ; l’ours est plus gros', () => {
    expect(largeurRonde(60, 1)).toBe(56)
    expect(largeurRonde(40, 1)).toBe(66)
    expect(largeurRonde(60, 0.5)).toBeCloseTo(40.32)
    expect(largeurRonde(60, 1.5)).toBeCloseTo(75.6)
    expect(largeurRonde(60, 2)).toBeCloseTo(95.2)
    expect(largeurRonde(60, 4)).toBeCloseTo(134.4)
  })

  it('une ligne trop longue est réduite pour tenir ; sinon elle grandit au plus jusqu’au grossissement', () => {
    // Six ronds et cinq écarts : 6 × 56 + 5 × 12 = 396 px pour 288.
    expect(echelleDeLigne(Array.from({ length: 6 }, () => n(60)))).toBeCloseTo(288 / 396)
    expect(echelleDeLigne([n(60), n(62)])).toBe(1)
    expect(echelleDeLigne([n(60), n(62)], 432, 1.5)).toBe(1.5)
  })

  it('le milieu de chaque note, écarts compris, pour placer les mots dessous', () => {
    expect(ECART).toBe(12)
    expect(centresDesNotes([n(60), n(60, 2)], 1)).toEqual([28, expect.closeTo(56 + 12 + 47.6)])
    expect(centresDesNotes([n(60), n(60)], 0.5)).toEqual([14, 48])
  })
})

describe('en gris, la hauteur du rond dit la note (#147)', () => {
  const n = (midi: number, temps = 1) => ({ midi, temps })

  it('chaque touche blanche monte d’autant ; la plus grave de la ligne ne monte pas', () => {
    expect(monteesDeLaLigne([n(60), n(60), n(67), n(67)])).toEqual([0, 0, 4 * PAS_DE_MONTEE, 4 * PAS_DE_MONTEE])
    expect(monteesDeLaLigne([n(64), n(62), n(60)])).toEqual([2 * PAS_DE_MONTEE, PAS_DE_MONTEE, 0])
    // D'une octave à l'autre aussi : le Sol grave de « ding, daing, dong » est sous le Do.
    expect(monteesDeLaLigne([n(60), n(55)])).toEqual([3 * PAS_DE_MONTEE, 0])
    expect(monteesDeLaLigne([n(67)])).toEqual([0])
  })

  it('d’un Mi à l’autre de la guitare, la montée est bornée', () => {
    expect(monteesDeLaLigne([n(40), n(64)])).toEqual([0, MONTEE_MAXIMALE])
  })

  it('dans tous les morceaux, deux notes différentes d’une ligne ne sont jamais à la même hauteur, et l’aiguë est plus haut', () => {
    for (const m of MORCEAUX) for (const ligne of m.lignes) {
      const montees = monteesDeLaLigne(ligne)
      ligne.forEach((a, i) => ligne.forEach((b, j) => {
        if (a.midi > b.midi) expect(montees[i]! - montees[j]!, m.id).toBeGreaterThanOrEqual(1)
      }))
    }
  })

  it('l’ensemble des ronds est centré dans la ligne, sans déborder de la hauteur annoncée', () => {
    for (const [ligne, echelle, grossi] of [[[n(60), n(60), n(67), n(67)], 1, 1], [[n(67, 0.5), n(69, 0.5), n(64), n(60)], 0.8, 1], [[n(40), n(64)], 1.5, 1.5]] as const) {
      const { hauteur, decalages } = placerLaLigne(ligne, echelle, grossi)
      const demie = (i: number) => (hauteurRonde(ligne[i]!.midi, ligne[i]!.temps) * echelle) / 2
      expect(Math.min(...decalages.map((d, i) => d - demie(i)))).toBeCloseTo(-hauteur / 2)
      expect(Math.max(...decalages.map((d, i) => d + demie(i)))).toBeCloseTo(hauteur / 2)
    }
    // Sur une tablette, les ronds montent comme ils grossissent.
    const { decalages } = placerLaLigne([n(60), n(67)], 1.5, 1.5)
    expect(decalages[0]! - decalages[1]!).toBeCloseTo(4 * PAS_DE_MONTEE * 1.5)
  })
})
