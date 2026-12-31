import { afterEach, describe, expect, it } from 'vitest'
import { couleur, direCouleurs, echelleDuRepere, frequence, PALETTE, PIANO_DE_LA_FAMILLE, reperesCourants, signe, utiliserReperes } from '../../src/core/notes'
import { ecrireReperes, lireReperes } from '../../src/core/reglages'
import { seancesPour } from '../../src/core/seances'

/** Ce que le propriétaire a relevé au-dessus des onze touches blanches, de gauche à droite. */
const RELEVE = ['rond rouge', 'rond orange', 'lapin orange', 'rond jaune', 'rond vert', 'lapin vert', 'rond bleu clair', 'rond rose', 'lapin violet', 'rond violet', 'rond gris']
const BLANCHES = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77]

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

const memoire = () => {
  const boite = new Map<string, string>()
  return { boite, getItem: (c: string) => boite.get(c) ?? null, setItem: (c: string, v: string) => void boite.set(c, v), removeItem: (c: string) => void boite.delete(c) }
}

describe('le piano-jouet de la famille (lot 29)', () => {
  afterEach(() => utiliserReperes('piano'))

  it('est le réglage par défaut', () => {
    expect(reperesCourants()).toBe('piano')
  })

  it('a onze blanches et sept noires, du Do 3 au Fa 4 : les fréquences sont celles de la gamme', () => {
    expect(PIANO_DE_LA_FAMILLE.map((t) => t.midi)).toEqual(BLANCHES)
    expect(Array.from({ length: 18 }, (_, i) => 60 + i).filter((m) => !BLANCHES.includes(m))).toEqual([61, 63, 66, 68, 70, 73, 75])
    expect(frequence(BLANCHES[0]!)).toBeCloseTo(261.626, 3)
    expect(frequence(BLANCHES[10]!)).toBeCloseTo(698.456, 3)
  })

  it('porte, touche par touche, la couleur et la forme relevées', () => {
    expect(BLANCHES.map((m) => `${signe(m)!.nom} ${couleur(m).nom.replace('lapin ', '')}`)).toEqual(RELEVE)
    expect(BLANCHES.map((m) => couleur(m).nom)).toEqual(RELEVE.map((r) => r.replace('rond ', '')))
    for (const m of [61, 63, 66, 68, 70, 73, 75]) {
      expect(signe(m)).toBeNull()
      expect(couleur(m).nom).toBe('touche noire')
    }
  })

  it('hors du piano (cordes, notes graves), une note prend la couleur et la forme de la même note dans la première octave', () => {
    for (const [hors, dedans] of [[40, 64], [45, 69], [50, 62], [55, 67], [59, 71], [79, 67], [84, 60]] as const) {
      expect(couleur(hors), `${hors}`).toEqual(couleur(dedans))
      expect(signe(hors), `${hors}`).toBe(signe(dedans))
    }
  })

  it('les repères diminuent vers l’aigu', () => {
    const tailles = BLANCHES.map(echelleDuRepere)
    for (let i = 1; i < tailles.length; i++) expect(tailles[i]!).toBeLessThan(tailles[i - 1]!)
    expect(tailles[0]).toBe(1)
    expect(tailles[10]!).toBeGreaterThanOrEqual(0.6)
  })

  it('le nom écrit sur chaque repère reste lisible (contraste AA ≥ 4,5)', () => {
    for (const m of BLANCHES) expect(contraste(couleur(m).fond, couleur(m).texte), couleur(m).nom).toBeGreaterThanOrEqual(4.5)
  })

  it('les phrases disent le rond par sa couleur, et le lapin', () => {
    expect(direCouleurs('{Do}, {Ré}, {Mi}, {Fa}, {Sol}, {La}, {Si}')).toBe('rouge, rond orange, lapin orange, jaune, rond vert, lapin vert, bleu clair')
    expect(direCouleurs('deux gommettes de couleur {Mi} : voilà')).toBe('deux gommettes « lapin orange » : voilà')
    expect(direCouleurs('les gommettes de couleur {Sol} et {Si}')).toBe('les gommettes « rond vert » et bleu clair')
    utiliserReperes('gommettes')
    expect(direCouleurs('deux gommettes de couleur {Mi}, et {Sol}')).toBe('deux gommettes de couleur jaune, et bleu')
    expect(couleur(72).fond).toBe(PALETTE.rouge.fond)
    expect(signe(62)!.nom).toBe('triangle')
  })

  it('un appareil neuf a le piano ; un appareil qui avait choisi ses couleurs les garde', () => {
    const s = memoire()
    expect(lireReperes(s)).toBe('piano')
    s.boite.set('doremi.couleurs', JSON.stringify({ Do: 'rouge', Ré: 'orange', Mi: 'jaune', Fa: 'vert', Sol: 'bleu-clair', La: 'rose', Si: 'violet' }))
    expect(lireReperes(s)).toBe('gommettes')
    ecrireReperes('piano', s)
    expect(lireReperes(s)).toBe('piano')
    ecrireReperes('gommettes', s)
    s.boite.delete('doremi.couleurs')
    expect(lireReperes(s)).toBe('gommettes')
    s.boite.set('doremi.reperes', 'abîmé')
    expect(lireReperes(s)).toBe('piano')
  })

  it('avec le piano, la séance 2 ne fait rien coller sur le clavier', () => {
    const dire = () => {
      const s = seancesPour(false)[1]!
      return [s.titre, ...s.materiel.map((c) => c.texte), s.bref, ...s.etapes.map((e) => e.texte)].join(' ')
    }
    expect(dire()).not.toMatch(/coll|gommette/i)
    utiliserReperes('gommettes')
    expect(dire()).toMatch(/Collez ensemble les gommettes/)
  })
})
