import { describe, expect, it } from 'vitest'
import { frequence, rang } from '../../src/core/notes'
import { bilan, justesse, lire, TOUCHES_BLANCHES, type Mesure } from '../../src/core/piano'
import { ecrireLa, laDecale, lireLa } from '../../src/core/reglages'

/** Un clavier dont chaque touche blanche est décalée de `ecart(i)` demi-tons. */
function clavier(ecart: (i: number) => number): Mesure[] {
  return TOUCHES_BLANCHES.map((m, i) => ({ demandee: rang(m), hz: frequence(m + ecart(i)) }))
}

describe('justesse d’une note de clavier', () => {
  it('juste à ± 10 centièmes, « un peu » jusqu’à 25, « trop » au-delà', () => {
    expect(justesse(0)).toBe('juste')
    expect(justesse(-10)).toBe('juste')
    expect(justesse(14)).toBe('un-peu-haut')
    expect(justesse(-20)).toBe('un-peu-bas')
    expect(justesse(40)).toBe('trop-haut')
    expect(justesse(-40)).toBe('trop-bas')
  })
})

describe('lecture d’une touche', () => {
  it('reconnaît la bonne touche à n’importe quelle octave', () => {
    expect(lire({ demandee: 0, hz: frequence(72) })).toMatchObject({ entendue: 0, demiTons: 0, nomEntendu: 'Do' })
    expect(lire({ demandee: 0, hz: frequence(48) }).demiTons).toBe(0)
  })

  it('compte les demi-tons d’écart par le plus court chemin', () => {
    expect(lire({ demandee: 0, hz: frequence(62) }).demiTons).toBe(2)
    expect(lire({ demandee: 0, hz: frequence(59) }).demiTons).toBe(-1)
    expect(lire({ demandee: 11, hz: frequence(60) }).demiTons).toBe(1)
  })
})

describe('bilan du clavier', () => {
  it('pas de bilan avec moins de trois touches', () => {
    expect(bilan(clavier(() => 0).slice(0, 2))).toBeNull()
  })

  it('clavier numérique normal : juste', () => {
    expect(bilan(clavier((i) => (i % 2 ? 0.03 : -0.02)))).toMatchObject({ diagnostic: 'juste', titre: 'Votre clavier est juste' })
  })

  it('touches à ± 24 centièmes en alternance : « assez juste », pas « juste »', () => {
    const b = bilan(clavier((i) => (i % 2 ? 0.24 : -0.24)))!
    expect(b.titre).toBe('Votre clavier est assez juste')
    expect(b.explication).toMatch(/un peu trop hautes.*un peu trop basses/)
  })

  it('tout le clavier 30 centièmes trop haut : décalé, on accorde la guitare dessus', () => {
    const b = bilan(clavier(() => 0.3))!
    expect(b.diagnostic).toBe('decale')
    expect(b.moyenne).toBeCloseTo(30, 5)
    expect(b.titre).toMatch(/trop haut partout/)
    expect(b.explication).toMatch(/accordez la guitare sur le clavier/)
  })

  it('toutes les touches un ton plus haut : « Transpose » est resté activé', () => {
    const b = bilan(clavier(() => 2))!
    expect(b).toMatchObject({ diagnostic: 'transpose', demiTons: 2 })
    expect(b.titre).toBe('Le clavier est décalé de 2 demi-tons')
    expect(b.explication).toMatch(/Transpose/)
  })

  it('une seule touche fausse d’un demi-ton : on a sans doute appuyé à côté', () => {
    expect(bilan(clavier((i) => (i === 3 ? 1 : 0)))!.diagnostic).toBe('inegal')
  })

  it('clavier-jouet aux touches inégales : dit qu’il ne se règle pas', () => {
    const b = bilan(clavier((i) => [0.3, -0.3, 0.1, -0.35, 0.25, 0, -0.2][i]!))!
    expect(b.diagnostic).toBe('inegal')
    expect(b.explication).toMatch(/ne se règle pas/)
  })
})

describe('avec une guitare-jouet (revue du lot 11 bis)', () => {
  it('aucun bilan ne parle d’accorder la guitare ; avec une vraie guitare, si', () => {
    for (const decalage of [0, 0.3]) {
      const mesures = clavier(() => decalage)
      expect(bilan(mesures, undefined, true)!.explication, `${decalage}`).not.toMatch(/guitare/)
      expect(bilan(mesures)!.explication, `${decalage}`).toMatch(/guitare/)
    }
  })
})

describe('accorder la guitare sur le clavier', () => {
  const faux = () => {
    const m = new Map<string, string>()
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
  }

  it('440 Hz par défaut, et on retient le La du clavier', () => {
    const s = faux()
    expect(lireLa(s)).toBe(440)
    ecrireLa(laDecale(30), s)
    expect(lireLa(s)).toBeCloseTo(447.7, 1)
    ecrireLa(440, s)
    expect(lireLa(s)).toBe(440)
  })

  it('refuse un diapason absurde', () => {
    const s = faux()
    ecrireLa(500, s)
    expect(lireLa(s)).toBe(440)
    s.setItem('doremi.la', 'n’importe quoi')
    expect(lireLa(s)).toBe(440)
  })

  it('avec le La du clavier, le clavier décalé redevient juste', () => {
    expect(bilan(clavier(() => 0.3), laDecale(30))!.diagnostic).toBe('juste')
  })
})
