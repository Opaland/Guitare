import { describe, expect, it } from 'vitest'
import { frequence, rang } from '../../src/core/notes'
import { bilan, justesse, lire, motAuMicro, SEUIL_APPRENDRE, signeDe, TOUCHES_BLANCHES, type Mesure } from '../../src/core/piano'
import { ecrireLa, laDecale, lireLa } from '../../src/core/reglages'
import { Suivi } from '../../src/core/suivi'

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

describe('les morceaux marcheront-ils au micro ? (#138)', () => {
  /** Vrai si « Do Ré Mi Fa Sol La Si » se joue en entier, sans clavier appris. */
  const seJoue = (centiemes: number) => {
    const s = new Suivi([...TOUCHES_BLANCHES])
    return TOUCHES_BLANCHES.every((m) => s.entendre(frequence(m + centiemes / 100), 0.3))
  }

  it('le seuil : 34 centièmes, le demi-chemin moins la dérive observée et la marge du micro', () => {
    expect(SEUIL_APPRENDRE).toBe(34)
    for (const sens of [1, -1]) {
      expect(bilan(clavier(() => 0.33 * sens))!.auMicro, `${sens}`).toBe(true)
      expect(bilan(clavier(() => 0.35 * sens))!.auMicro, `${sens}`).toBe(false)
      expect(bilan(clavier(() => 0.47 * sens))!).toMatchObject({ auMicro: false, diagnostic: 'decale' })
    }
  })

  it('la vraie tolérance des morceaux : au seuil, le piano peut dériver de 6 et le micro se tromper de 9 ; à 47, dériver de 6 suffit à tout bloquer', () => {
    for (const sens of [1, -1]) {
      expect(seJoue(sens * (SEUIL_APPRENDRE + 6 + 9))).toBe(true)
      expect(seJoue(sens * 47)).toBe(true)
      expect(seJoue(sens * 53)).toBe(false)
    }
  })

  it('c’est la touche la plus décalée qui compte, pas la moyenne', () => {
    const b = bilan(clavier((i) => (i === 2 ? 0.45 : 0.2)))!
    expect(b).toMatchObject({ diagnostic: 'decale', auMicro: false })
    expect(b.moyenne).toBeLessThan(SEUIL_APPRENDRE)
  })

  it('juste ou à peine décalé : rien à apprendre ; transposé : si', () => {
    for (const e of [0, 0.08, -0.12, 0.2]) expect(bilan(clavier(() => e))!.auMicro, `${e}`).toBe(true)
    expect(bilan(clavier(() => 1))!.auMicro).toBe(false)
  })

  it('juste sauf une ou deux touches : elles sont nommées, avec leur sens, et rien ne dit « convient très bien »', () => {
    for (const e of [0.4, 0.45]) expect(bilan(clavier((i) => (i === 0 ? e : 0)))!).toMatchObject({ diagnostic: 'juste', auMicro: false, titre: 'Votre clavier est assez juste, sauf le Do' })
    const b = bilan(clavier((i) => (i === 1 || i === 6 ? -0.36 : 0.1)))!
    expect(b.titre).toBe('Votre clavier est assez juste, sauf le Ré et le Si')
    expect(b.explication).toMatch(/^Le Ré et le Si sonnent trop bas\./)
    expect(b.explication).not.toMatch(/convient/)
  })

  it('ce que le micro fera : un risque pour un clavier décalé, une certitude pour un clavier transposé', () => {
    expect(motAuMicro(bilan(clavier(() => 0.2))!)).toMatch(/reconnaîtra ses touches/)
    expect(motAuMicro(bilan(clavier(() => 0.47))!)).toMatch(/risque/)
    expect(motAuMicro(bilan(clavier(() => 1))!)).toMatch(/prendra chaque touche pour une autre note/)
    const s = new Suivi([...TOUCHES_BLANCHES])
    expect(TOUCHES_BLANCHES.some((m, i) => i === s.position && s.entendre(frequence(m + 1), 0.3))).toBe(false)
  })

  it('mesuré au La du clavier décalé, il est de nouveau suivi', () => {
    expect(bilan(clavier(() => 0.47), laDecale(47))!.auMicro).toBe(true)
  })
})

describe('sous les ronds du contrôle (#136)', () => {
  it('trois mots, les mêmes que le bilan, un signe pour chacun, jamais un nombre', () => {
    expect([0, 10, -10, 14, 47, -14, -47].map((c) => signeDe(c).mot)).toEqual(['juste', 'juste', 'juste', 'un peu haut', 'un peu haut', 'un peu bas', 'un peu bas'])
    expect(new Set([0, 14, -14].map((c) => signeDe(c).signe)).size).toBe(3)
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
