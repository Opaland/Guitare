import { describe, expect, it } from 'vitest'
import { MORCEAUX } from '../../src/core/morceaux'
import { estCouche, grossissement, HAUTEUR_COUCHE, lignesVisibles, placePourUneLigne, tailleDesMots, centresDesNotes, ECART, echelleDeLigne, estOurs, hauteurRonde, largeurRonde, monteesDe, PAS_DE_MONTEE, PAS_SAUTE, PAS_SERRE, placePourUneRangee, placerLeMorceau, SAUT_MAXIMAL } from '../../src/core/partition'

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
    expect(centresDesNotes([n(60), n(60)], 0.5, 20)).toEqual([14, 62])
  })
})

describe('en gris, la hauteur du rond dit la note (#147, #179)', () => {
  const n = (midi: number, temps = 1) => ({ midi, temps })

  it('chaque touche voisine monte d’un pas ; la plus grave ne monte pas ; une touche sautée compte un peu', () => {
    expect([...monteesDe([n(64), n(62), n(60), n(62)])]).toEqual([[60, 0], [62, PAS_DE_MONTEE], [64, 2 * PAS_DE_MONTEE]])
    // D'une octave à l'autre aussi : le Sol grave de « ding, daing, dong » est sous le Do.
    expect([...monteesDe([n(60), n(55)])]).toEqual([[55, 0], [60, PAS_DE_MONTEE + 2 * PAS_SAUTE]])
    expect([...monteesDe([n(67)])]).toEqual([[67, 0]])
    expect(monteesDe([n(60), n(62)], PAS_SERRE).get(62)).toBe(PAS_SERRE)
  })

  it('d’un Mi à l’autre de la guitare, la montée est bornée', () => {
    expect(monteesDe([n(40), n(64)]).get(64)).toBe(PAS_DE_MONTEE + SAUT_MAXIMAL * PAS_SAUTE)
  })

  // Largeur d'une ligne et hauteur de l'écran : 360 × 640, 320 × 568, 640 × 360, 568 × 320, 412 × 915, tablette.
  const ECRANS = [[288, 640, 1], [248, 568, 1], [248, 360, 1], [212, 320, 1], [288, 823, 1], [288, 915, 1], [432, 1180, 1.5]] as const

  for (const [place, hauteurEcran, grossi] of ECRANS) it(`tous les morceaux, ${place} px par ligne, écran de ${hauteurEcran} px : deux notes voisines s’écartent d’au moins 5 px, la plus aiguë plus haut, et rien ne déborde`, () => {
    for (const m of MORCEAUX) {
      const { echelle, hauteur, decalage, ecarts } = placerLeMorceau(m.lignes, place, grossi, placePourUneRangee(hauteurEcran))
      const midis = [...new Set(m.lignes.flat().map((x) => x.midi))].sort((a, b) => a - b)
      midis.slice(1).forEach((midi, i) => expect(decalage(midis[i]!) - decalage(midi), m.id).toBeGreaterThanOrEqual(5 * grossi))
      // La rangée contient les ronds de toutes les lignes, au plus juste.
      const bords = m.lignes.flat().map((x) => [decalage(x.midi) - (hauteurRonde(x.midi, x.temps) * echelle) / 2, decalage(x.midi) + (hauteurRonde(x.midi, x.temps) * echelle) / 2] as const)
      expect(Math.min(...bords.map((b) => b[0])), m.id).toBeCloseTo(-hauteur / 2)
      expect(Math.max(...bords.map((b) => b[1])), m.id).toBeCloseTo(hauteur / 2)
      expect(hauteur, m.id).toBeLessThanOrEqual(placePourUneRangee(hauteurEcran))
      m.lignes.forEach((l, i) => {
        // Chaque ligne tient dans sa largeur, et deux ronds ne se touchent pas : c'est là que l'anneau se dessine.
        const large = l.reduce((a, x) => a + largeurRonde(x.midi, x.temps) * echelle, 0) + (l.length - 1) * ecarts[i]!
        expect(large, m.id).toBeLessThanOrEqual(place + 0.01)
        if (l.length > 1) expect(ecarts[i]!, m.id).toBeGreaterThanOrEqual(ECART * echelle - 0.01)
      })
    }
  })

  it('« J’ai du bon tabac » : ses petits ronds gardent leurs 27 px à 640 × 360', () => {
    const { echelle } = placerLeMorceau(MORCEAUX.find((m) => m.id === 'jai-du-bon-tabac')!.lignes, 248, 1, placePourUneRangee(360))
    expect(hauteurRonde(60, 0.5) * echelle).toBeGreaterThanOrEqual(27)
  })

  it('trop haut pour l’écran : la montée se serre d’abord, puis les ronds ; jamais sous 5 px par touche', () => {
    const lignes = [[n(60), n(62)]]
    expect(placerLeMorceau(lignes).hauteur).toBeCloseTo(56 + PAS_DE_MONTEE)
    const serre = placerLeMorceau(lignes, 288, 1, 61)
    expect([serre.echelle, serre.hauteur]).toEqual([1, expect.closeTo(56 + PAS_SERRE)])
    const petit = placerLeMorceau(lignes, 288, 1, 50)
    expect(petit.echelle).toBeLessThan(1)
    expect(petit.hauteur).toBeLessThanOrEqual(50)
    expect(petit.decalage(60) - petit.decalage(62)).toBeCloseTo(PAS_SERRE)
  })

  it('sur une tablette, les ronds montent comme ils grossissent', () => {
    const { decalage } = placerLeMorceau([[n(60), n(62)]], 432, 1.5)
    expect(decalage(60) - decalage(62)).toBeCloseTo(PAS_DE_MONTEE * 1.5)
  })
})
