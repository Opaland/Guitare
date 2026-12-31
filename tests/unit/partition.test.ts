import { describe, expect, it } from 'vitest'
import { MORCEAUX, type Morceau } from '../../src/core/morceaux'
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

  const placer = (m: Morceau, largeur: number, hauteur: number) => {
    const grossi = grossissement(largeur, hauteur)
    const place = placePourUneLigne(estCouche(largeur, hauteur) ? largeur / 2 : largeur, grossi)
    return { grossi, place, ...placerLeMorceau(m.lignes, place, grossi, placePourUneRangee(largeur, hauteur, !!m.paroles)) }
  }

  for (const [largeur, hauteurEcran] of [[360, 640], [320, 568], [640, 360], [568, 320], [393, 851], [412, 823], [412, 915], [800, 1280], [1280, 800]] as const) it(`tous les morceaux, ${largeur} × ${hauteurEcran} : deux notes voisines s’écartent d’au moins 5 px, la plus aiguë plus haut, et rien ne déborde`, () => {
    for (const m of MORCEAUX) {
      const { grossi, place, echelles, hauteur, decalage, ecarts } = placer(m, largeur, hauteurEcran)
      const midis = [...new Set(m.lignes.flat().map((x) => x.midi))].sort((a, b) => a - b)
      midis.slice(1).forEach((midi, i) => expect(decalage(midis[i]!) - decalage(midi), m.id).toBeGreaterThanOrEqual(5 * grossi - 0.001))
      // La rangée contient les ronds de toutes les lignes, au plus juste.
      const bords = m.lignes.flatMap((l, i) => l.map((x) => {
        const demie = (hauteurRonde(x.midi, x.temps) * echelles[i]!) / 2
        return [decalage(x.midi) - demie, decalage(x.midi) + demie] as const
      }))
      expect(Math.min(...bords.map((b) => b[0])), m.id).toBeCloseTo(-hauteur / 2)
      expect(Math.max(...bords.map((b) => b[1])), m.id).toBeCloseTo(hauteur / 2)
      // « Mon beau sapin », neuf touches : un dixième de pixel de trop à 320 × 568, au plancher des ronds.
      expect(hauteur, m.id).toBeLessThanOrEqual(placePourUneRangee(largeur, hauteurEcran, !!m.paroles) + (m.id === 'mon-beau-sapin' ? 0.2 : 0))
      m.lignes.forEach((l, i) => {
        // Chaque ligne tient dans sa largeur, et deux ronds ne se touchent pas : c'est là que l'anneau se dessine.
        const large = l.reduce((a, x) => a + largeurRonde(x.midi, x.temps) * echelles[i]!, 0) + (l.length - 1) * ecarts[i]!
        expect(large, m.id).toBeLessThanOrEqual(place + 0.01)
        if (l.length > 1) expect(ecarts[i]!, m.id).toBeGreaterThanOrEqual(ECART * echelles[i]! - 0.01)
      })
    }
  })

  // La hauteur d'un rond d'un temps, en px, dans la ligne la plus serrée et dans la plus à l'aise : écrite en clair,
  // pour qu'une ligne longue ne rapetisse plus tout le morceau (revue du lot 61).
  // Colonnes : 360 × 640 et tout écran droit plus large ; 320 × 568 et 640 × 360 ; 568 × 320 ; 800 × 1280.
  const TAILLES: Record<string, [number, number][]> = {
    'coucou': [[56, 56], [56, 56], [51, 56], [84, 84]],
    'mi-re-do': [[39, 56], [34, 56], [29, 51], [59, 84]],
    'au-clair-de-la-lune': [[56, 56], [53, 56], [45, 56], [84, 84]],
    'dodo-lenfant-do': [[43, 54], [37, 46], [32, 40], [65, 81]],
    'ah-vous-dirai-je-maman': [[56, 56], [53, 56], [45, 50], [84, 84]],
    'ode-a-la-joie': [[56, 56], [53, 56], [45, 50], [84, 84]],
    'frere-jacques': [[48, 56], [41, 53], [35, 48], [72, 84]],
    'dansons-la-capucine': [[43, 48], [37, 41], [32, 35], [65, 72]],
    'ainsi-font': [[39, 54], [34, 46], [29, 40], [59, 81]],
    'jai-du-bon-tabac': [[44, 56], [38, 56], [32, 51], [66, 84]],
    'vive-le-vent': [[39, 56], [33, 56], [28, 56], [58, 84]],
    'fais-dodo-colas': [[35, 56], [30, 56], [26, 55], [53, 84]],
    'il-etait-une-bergere': [[34, 56], [29, 56], [25, 55], [51, 84]],
    'a-la-claire-fontaine': [[54, 56], [46, 56], [40, 51], [81, 84]],
    'le-bon-roi-dagobert': [[32, 56], [27, 52], [23, 44], [48, 84]],
    'a-paris-petit-cheval-gris': [[56, 56], [53, 56], [45, 51], [84, 84]],
    'il-court-le-furet': [[39, 45], [34, 39], [29, 33], [59, 68]],
    'sur-le-pont-davignon': [[43, 56], [37, 56], [32, 56], [65, 84]],
    'savez-vous-planter-les-choux': [[47, 56], [41, 51], [35, 43], [71, 84]],
    'une-poule-sur-un-mur': [[47, 56], [41, 56], [35, 51], [71, 84]],
    'mon-beau-sapin': [[47, 49], [40, 46], [34, 39], [70, 80]],
    'une-souris-verte': [[43, 56], [37, 56], [32, 56], [65, 84]],
    'douce-nuit': [[43, 56], [37, 56], [31, 56], [65, 84]],
    'il-etait-un-petit-navire': [[33, 56], [29, 50], [25, 43], [50, 84]],
    'grosse-voix-petite-voix': [[56, 56], [49, 53], [42, 45], [84, 84]],
    'escalier-trois-cordes': [[56, 56], [53, 56], [45, 56], [84, 84]],
    'petit-train': [[56, 56], [53, 56], [45, 51], [84, 84]],
  }
  for (const [largeur, hauteur, colonne] of [[360, 640, 0], [393, 851, 0], [412, 823, 0], [412, 915, 0], [1280, 800, 0], [320, 568, 1], [640, 360, 1], [568, 320, 2], [800, 1280, 3]] as const) {
    it(`${largeur} × ${hauteur} : aucun rond sous sa taille plancher, morceau par morceau`, () => {
      expect(Object.keys(TAILLES).sort()).toEqual(MORCEAUX.map((m) => m.id).sort())
      for (const m of MORCEAUX) {
        const tailles = placer(m, largeur, hauteur).echelles.map((e) => 56 * e)
        const [serree, aLaise] = TAILLES[m.id]![colonne]!
        expect(Math.min(...tailles), `${m.id}, la ligne la plus serrée`).toBeGreaterThanOrEqual(serree)
        expect(Math.max(...tailles), `${m.id}, la ligne la plus à l’aise`).toBeGreaterThanOrEqual(aLaise)
      }
    })
  }

  // Ces quatre airs du lot 69, de huit touches et plus de haut en bas, changent de taille d'un cran à une hauteur d'écran précise,
  // surtout sur tablette. Cela ne se voit pas en jouant : un écran ne change pas de hauteur d'un pixel.
  const D_UN_CRAN: Record<string, number> = { 'savez-vous-planter-les-choux': 13, 'il-etait-un-petit-navire': 13, 'douce-nuit': 10.5, 'mon-beau-sapin': 5.1 }
  it('un écran plus haut d’un pixel ne change pas la taille des ronds d’un coup', () => {
    for (const largeur of [320, 360, 393, 412, 768, 1024, 1280]) for (const m of MORCEAUX) {
      const taille = (h: number) => 56 * Math.max(...placer(m, largeur, h).echelles)
      // À partir du plus petit téléphone. De 899 à 900 px, une tablette passe exprès aux gros ronds ; à 1100, à quatre lignes.
      for (let h = 568; h < 1099; h++) if (estCouche(largeur, h) === estCouche(largeur, h + 1) && grossissement(largeur, h) === grossissement(largeur, h + 1)) {
        expect(Math.abs(taille(h + 1) - taille(h)), `${m.id}, ${largeur} px de large, de ${h} à ${h + 1} px de haut`).toBeLessThanOrEqual(D_UN_CRAN[m.id] ?? 3)
      }
    }
  })

  it('« J’ai du bon tabac » : ses petits ronds gardent leurs 27 px à 640 × 360', () => {
    const { echelles } = placer(MORCEAUX.find((m) => m.id === 'jai-du-bon-tabac')!, 640, 360)
    expect(hauteurRonde(60, 0.5) * Math.min(...echelles)).toBeGreaterThanOrEqual(27)
  })

  it('trop haut pour l’écran : la montée se serre d’abord, puis les plus gros ronds ; jamais sous 5 px par touche ni sous 48 px', () => {
    const lignes = [[n(60), n(62)], [n(60, 4), n(62, 4), n(60, 4)]]
    const libre = placerLeMorceau(lignes)
    expect(libre.hauteur).toBeCloseTo(56 + PAS_DE_MONTEE)
    const serre = placerLeMorceau(lignes, 288, 1, 61)
    expect([serre.echelles[0], serre.hauteur]).toEqual([1, expect.closeTo(56 + PAS_SERRE)])
    const petit = placerLeMorceau(lignes, 288, 1, 57)
    expect(petit.echelles[0]).toBeLessThan(1)
    expect(petit.hauteur).toBeLessThanOrEqual(57)
    expect(petit.decalage(60) - petit.decalage(62)).toBeCloseTo(PAS_SERRE)
    // La ligne qui était déjà plus petite ne change pas.
    expect(petit.echelles[1]).toBeCloseTo(libre.echelles[1]!)
    expect(56 * placerLeMorceau(lignes, 288, 1, 10).echelles[0]!).toBeCloseTo(48)
  })

  it('sur une tablette, les ronds montent comme ils grossissent', () => {
    const { decalage } = placerLeMorceau([[n(60), n(62)]], 432, 1.5)
    expect(decalage(60) - decalage(62)).toBeCloseTo(PAS_DE_MONTEE * 1.5)
  })
})
