import { describe, expect, it } from 'vitest'
import { MORCEAUX } from '../../src/core/morceaux'
import { estCouche, grossissement, hauteurRonde, largeurRonde, lignesVisibles, placePourUneLigne } from '../../src/core/partition'
import { CLE, debordDesPetitesLignes, degre, ENTRE_PORTEES, LIGNE_DE_LA_CLE, LIGNES_DE_PORTEE, lignesAjoutees, PLACE_DES_MOTS, placePourLesPortees, placerSurPortee } from '../../src/core/portee'
import { ecrirePortee, lirePortee } from '../../src/core/reglages'

/**
 * La clé de sol, écrite à la main (règle 1) : les lignes, de bas en haut, sont Mi Sol Si Ré Fa ; les espaces, Fa La Do
 * Mi. Le Do du milieu a sa petite ligne sous la portée. (https://fr.wikipedia.org/wiki/Port%C3%A9e_(musique))
 */
const SUR_LES_LIGNES = [64, 67, 71, 74, 77]
const ENTRE_LES_LIGNES = [65, 69, 72, 76]

describe('la vraie portée, en clé de sol', () => {
  it('Mi Sol Si Ré Fa sur les lignes, Fa La Do Mi entre elles', () => {
    expect(SUR_LES_LIGNES.map(degre)).toEqual([...LIGNES_DE_PORTEE])
    expect(ENTRE_LES_LIGNES.map(degre)).toEqual([1, 3, 5, 7])
    expect(degre(67)).toBe(LIGNE_DE_LA_CLE)
    for (const midi of [...SUR_LES_LIGNES, ...ENTRE_LES_LIGNES]) expect(lignesAjoutees(midi), `${midi}`).toEqual([])
  })

  it('sous la portée : Ré sans rien, Do sur une petite ligne, Si dessous, La sur une deuxième, Sol dessous', () => {
    expect([62, 60, 59, 57, 55].map(degre)).toEqual([-1, -2, -3, -4, -5])
    expect([62, 60, 59, 57, 55].map(lignesAjoutees)).toEqual([[], [-2], [-2], [-2, -4], [-2, -4]])
    // Au-dessus : le La aigu est le premier à en demander une.
    expect([79, 81].map(lignesAjoutees)).toEqual([[], [10]])
  })

  for (const [largeur, hauteur] of [[360, 640], [320, 568], [568, 320], [640, 360], [393, 851], [800, 1280], [1280, 800]] as const) it(`tous les morceaux au piano, ${largeur} × ${hauteur} : un rond remplit un interligne, à sa place, et rien ne déborde`, () => {
    const grossi = grossissement(largeur, hauteur)
    const place = placePourUneLigne(estCouche(largeur, hauteur) ? largeur / 2 : largeur, grossi)
    const auPlus = lignesVisibles(hauteur)
    for (const m of MORCEAUX.filter((x) => x.instrument === 'clavier')) {
      const mots = m.paroles ? PLACE_DES_MOTS : 0
      const libre = placePourLesPortees(largeur, hauteur, !!m.paroles)
      const p = placerSurPortee(m.lignes, place, libre, mots, auPlus, grossi)
      expect(hauteurRonde(64, 1) * p.echelle, m.id).toBeCloseTo(p.interligne)
      expect(p.interligne, m.id).toBeGreaterThanOrEqual(largeur >= 360 && !estCouche(largeur, hauteur) ? 23 : 16)
      expect((p.hauteur + mots) * p.combien + ENTRE_PORTEES * (p.combien - 1), m.id).toBeLessThanOrEqual(libre + 0.001)
      const centre = (midi: number) => p.hauteur / 2 + p.decalage(midi)
      expect(centre(64), m.id).toBeCloseTo(p.bas)
      expect(centre(77), m.id).toBeCloseTo(p.bas - 4 * p.interligne)
      // La clé tient dans la rangée, et les notes aussi.
      expect(p.bas - p.interligne * (1 + 4.39), m.id).toBeGreaterThanOrEqual(-0.001)
      expect(p.bas + p.interligne * 1.63, m.id).toBeLessThanOrEqual(p.hauteur + 0.001)
      for (const [i, l] of m.lignes.entries()) {
        expect(p.ecarts[i]!, m.id).toBeGreaterThanOrEqual(0.3 * p.interligne - 0.001)
        // Deux Do voisins : deux petites lignes, pas une sixième.
        expect(2 * debordDesPetitesLignes(p.ecarts[i]!), m.id).toBeLessThan(p.ecarts[i]! - 1)
        for (const n of l) {
          expect(centre(n.midi) - p.interligne / 2, m.id).toBeGreaterThanOrEqual(-0.001)
          expect(centre(n.midi) + p.interligne / 2, m.id).toBeLessThanOrEqual(p.hauteur + 0.001)
        }
        const prise = l.reduce((a, n) => a + largeurRonde(n.midi, n.temps) * p.echelle, 0) + (l.length - 1) * p.ecarts[i]! + CLE.place * p.interligne
        expect(prise, m.id).toBeLessThanOrEqual(place + 0.001)
      }
    }
  })

  it('plusieurs portées seulement si elles tiennent avec leur écart', () => {
    const ligne = [[{ midi: 64, temps: 1 }]]
    const seule = placerSurPortee(ligne, 1000, 1000, 0, 1)
    expect(seule.combien).toBe(1)
    const deux = 2 * seule.hauteur + 20
    expect(placerSurPortee(ligne, 1000, deux + 0.01, 0, 4).combien).toBe(2)
    expect(placerSurPortee(ligne, 1000, deux - 1, 0, 4).combien).toBe(1)
  })
})

describe('le choix de la portée est gardé', () => {
  it('les ronds seuls par défaut ; la portée si le parent l’a choisie', () => {
    const contenu = new Map<string, string>()
    const s = { getItem: (c: string) => contenu.get(c) ?? null, setItem: (c: string, v: string) => void contenu.set(c, v), removeItem: (c: string) => void contenu.delete(c) }
    expect(lirePortee(s)).toBe(false)
    expect(ecrirePortee(true, s)).toBe(true)
    expect(lirePortee(s)).toBe(true)
    expect(ecrirePortee(false, s)).toBe(true)
    expect(lirePortee(s)).toBe(false)
    expect(contenu.size).toBe(0)
  })

  it('un appareil qui refuse de garder le dit, et montre les ronds seuls', () => {
    const refuse = () => { throw new Error('refusé') }
    expect(ecrirePortee(true, { setItem: refuse, removeItem: refuse })).toBe(false)
    expect(lirePortee({ getItem: refuse })).toBe(false)
  })
})
