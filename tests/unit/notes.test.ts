import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { ATTRIBUTION_PAR_DEFAUT, attribuer, attributionValide, COULEURS, couleur, direCouleurs, ecartEnCents, echanger, estParDefaut, frequence, midiDe, nom, nomComplet, noteLaPlusProche, octave, PALETTE, signe, SIGNES, utiliserReperes } from '../../src/core/notes'
import { MORCEAUX, notesDe } from '../../src/core/morceaux'
import { ecrireCouleurs, lireCouleurs } from '../../src/core/reglages'
import { SEANCES } from '../../src/core/seances'
import { CORDES } from '../../src/core/guitare'
import { accord, RONDE } from '../../src/core/accords'

// Ces tests portent sur les sept gommettes ; le piano de la famille est dans reperes.test.ts.
beforeAll(() => utiliserReperes('gommettes'))

describe('couleurs abîmées dans le stockage (relecture adverse du lot 11)', () => {
  it('un nom de couleur hérité (« constructor ») ou une clé en trop ne passent pas', async () => {
    const { attributionValide, attribuer, ATTRIBUTION_PAR_DEFAUT, couleur, attributionCourante } = await import('../../src/core/notes')
    expect(attributionValide({ ...ATTRIBUTION_PAR_DEFAUT, Do: 'constructor' })).toBe(false)
    expect(attributionValide({ ...ATTRIBUTION_PAR_DEFAUT, Do: 'toString' })).toBe(false)
    // Une clé en trop ne colore pas une touche noire.
    attribuer({ ...ATTRIBUTION_PAR_DEFAUT, 'Do♯': 'gris' } as never)
    expect(couleur(61).nom).toBe('touche noire')
    expect(Object.keys(attributionCourante())).toHaveLength(7)
    attribuer(ATTRIBUTION_PAR_DEFAUT)
  })
})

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
    expect(couleur(61).nom).toBe('touche noire')
  })
})

describe('les couleurs du piano de la famille (lot 11)', () => {
  afterEach(() => attribuer(ATTRIBUTION_PAR_DEFAUT))
  const JOUET = { Do: 'rouge', Ré: 'orange', Mi: 'jaune', Fa: 'vert', Sol: 'bleu-clair', La: 'rose', Si: 'violet' } as const

  it('toute la palette reste lisible (contraste AA ≥ 4,5) et chaque couleur a son nom et son fond à elle', () => {
    const toutes = Object.values(PALETTE)
    for (const c of toutes) expect(contraste(c.fond, c.texte), c.nom).toBeGreaterThanOrEqual(4.5)
    expect(new Set(toutes.map((c) => c.nom)).size).toBe(toutes.length)
    expect(new Set(toutes.map((c) => c.fond)).size).toBe(toutes.length)
  })

  it('une fois attribuées, les couleurs du piano sont celles de tout l’écran et de toutes les phrases', () => {
    attribuer(JOUET)
    expect(couleur(67).nom).toBe('bleu clair')
    expect(couleur(69).nom).toBe('rose')
    expect(couleur(83).nom).toBe('violet')
    expect(direCouleurs('Deux touches : {Sol}, {Mi}. Puis {La} et {Si}.')).toBe('Deux touches : bleu clair, jaune. Puis rose et violet.')
  })

  it('par défaut, les phrases disent les couleurs des gommettes', () => {
    expect(direCouleurs('{Do}, {Ré}, {Mi}, {Fa}, {Sol}, {La}, {Si}')).toBe('rouge, orange, jaune, vert, bleu, violet, rose')
  })

  it('donner à une note une couleur déjà prise échange les deux : jamais deux notes de la même couleur', () => {
    const a = echanger(ATTRIBUTION_PAR_DEFAUT, 'La', 'rose')
    expect(a.La).toBe('rose')
    expect(a.Si).toBe('violet')
    expect(attributionValide(a)).toBe(true)
    const b = echanger(a, 'Sol', 'bleu-clair')
    expect(b.Sol).toBe('bleu-clair')
    expect(attributionValide(b)).toBe(true)
    expect(b).toEqual(JOUET)
  })

  it('une attribution abîmée (couleur inconnue, doublon, note manquante) ramène les couleurs par défaut', () => {
    for (const abimee of [null, 'rouge', {}, { ...JOUET, Si: 'fuchsia' }, { ...JOUET, Si: 'rose' }, { ...JOUET, Si: undefined }]) {
      attribuer(JOUET)
      expect(attributionValide(abimee), JSON.stringify(abimee)).toBe(false)
      expect(estParDefaut(attribuer(abimee))).toBe(true)
      expect(couleur(67).nom).toBe('bleu')
    }
  })

  it('les couleurs choisies se relisent ; celles par défaut ne laissent rien sur l’appareil', () => {
    const boite = new Map<string, string>()
    const stockage = { getItem: (c: string) => boite.get(c) ?? null, setItem: (c: string, v: string) => void boite.set(c, v), removeItem: (c: string) => void boite.delete(c) }
    ecrireCouleurs(JOUET, stockage)
    expect(lireCouleurs(stockage)).toEqual(JOUET)
    ecrireCouleurs(ATTRIBUTION_PAR_DEFAUT, stockage)
    expect(boite.size).toBe(0)
    boite.set('doremi.couleurs', '{"Do":"rouge"')
    expect(lireCouleurs(stockage)).toEqual(ATTRIBUTION_PAR_DEFAUT)
  })

  it('les couleurs dites au parent sont celles des notes qu’il va voir, dans l’ordre (vérification des tests du lot 11)', () => {
    const dites = (t: string) => [...t.matchAll(/\{(\p{L}+)\}/gu)].map((m) => m[1])
    const dansLOrdre = (id: string) => [...new Set(notesDe(MORCEAUX.find((m) => m.id === id)!).map((n) => nom(n.midi)))]
    const pour = (id: string) => MORCEAUX.find((m) => m.id === id)!.pourLeParent
    for (const id of ['coucou', 'mi-re-do']) expect(dites(pour(id)), id).toEqual(dansLOrdre(id))
    // Les trois cordes, de la plus grosse à la plus fine.
    expect(dites(pour('escalier-trois-cordes'))).toEqual(CORDES.filter((c) => c.numero <= 3).sort((a, b) => b.numero - a.numero).map((c) => nom(c.midi)))
    const saut = MORCEAUX.find((m) => /grand saut/.test(m.pourLeParent))!
    expect(dites(saut.pourLeParent)).toEqual(dansLOrdre(saut.id).slice(0, 2))
    const etapes = SEANCES.flatMap((s) => s.etapes)
    for (const id of ['coucou', 'mi-re-do']) {
      const avec = etapes.filter((e) => e.route === `morceaux/${id}` && dites(e.texte).length > 0)
      expect(avec.length, id).toBeGreaterThan(0)
      for (const e of avec) expect(dites(e.texte), e.texte).toEqual(dansLOrdre(id))
    }
    // La ronde : ses quatre accords, dans l'ordre où elle tourne.
    expect(dites(etapes.find((e) => e.texte.startsWith('Écoutez la ronde'))!.texte)).toEqual(RONDE.map((id) => nom(accord(id).fondamentale)))
    // Ce qu'on colle est ce que le matériel annonce.
    const s5 = SEANCES.find((s) => s.numero === 5)!
    expect(dites(s5.etapes[0]!.texte)).toEqual(['Sol', 'Si'])
    expect(s5.materiel.flatMap((c) => c.notes ?? []).map(nom)).toEqual(['Sol', 'Si'])
  })

  it('aucun texte de morceau ni de séance ne nomme une couleur en dur', () => {
    const noms = Object.values(PALETTE).map((c) => c.nom).join('|')
    const enDur = new RegExp(`(^|[^a-zéèêàç])(${noms})s?([^a-zéèêàç]|$)`, 'i')
    const textes = [
      ...MORCEAUX.map((m) => m.pourLeParent),
      ...SEANCES.flatMap((s) => [s.titre, ...s.materiel.map((c) => c.texte), ...s.etapes.map((e) => e.texte)]),
    ]
    expect(textes.length).toBeGreaterThan(30)
    for (const t of textes) expect(t, t).not.toMatch(enDur)
    // … et aucune accolade ne reste à l'écran.
    for (const t of textes) expect(direCouleurs(t), t).not.toMatch(/[{}]/)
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

  it('chaque note a bien son signe à elle, celui que le coin des parents fait dessiner', () => {
    expect([60, 62, 64, 65, 67, 69, 71].map((m) => signe(m)?.nom)).toEqual(['rond', 'triangle', 'carré', 'étoile', 'cœur', 'lune', 'croix'])
  })
})
