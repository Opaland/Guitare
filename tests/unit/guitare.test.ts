import { describe, expect, it } from 'vitest'
import { cordeLaPlusProche, CORDES, jugerCorde, positionAiguille, SEUIL_DANGER } from '../../src/core/guitare'
import { frequence, nom } from '../../src/core/notes'

const corde = (n: number) => CORDES.find((c) => c.numero === n)!

describe('les six cordes', () => {
  it('sont accordées Mi La Ré Sol Si Mi, de la plus grosse à la plus fine', () => {
    expect(CORDES.map((c) => c.numero)).toEqual([6, 5, 4, 3, 2, 1])
    expect(CORDES.map((c) => nom(c.midi))).toEqual(['Mi', 'La', 'Ré', 'Sol', 'Si', 'Mi'])
    // Quartes partout, sauf une tierce majeure entre Sol et Si.
    expect(CORDES.slice(1).map((c, i) => c.midi - CORDES[i]!.midi)).toEqual([5, 5, 5, 4, 5])
  })
})

describe('verdict sur une corde', () => {
  it('juste à ± 8 centièmes : on ne touche plus', () => {
    for (const ecart of [-0.08, 0, 0.08]) {
      const v = jugerCorde(frequence(45 + ecart), corde(5))
      expect(v.etat).toBe('juste')
      expect(v.geste).toMatch(/Ne touchez plus/)
    }
  })

  it('trop grave : tendre ; presque : tout doucement', () => {
    expect(jugerCorde(frequence(44.5), corde(5))).toMatchObject({ etat: 'trop-grave', titre: 'Trop grave' })
    expect(jugerCorde(frequence(44.5), corde(5)).geste).toMatch(/^Tendez/)
    expect(jugerCorde(frequence(44.85), corde(5))).toMatchObject({ etat: 'presque-grave' })
  })

  it('trop aigu : détendre', () => {
    expect(jugerCorde(frequence(45.5), corde(5)).geste).toMatch(/^Détendez/)
    expect(jugerCorde(frequence(45.15), corde(5)).etat).toBe('presque-aigu')
  })

  it('ne dit jamais de tendre une corde déjà au-dessus de sa note', () => {
    for (const c of CORDES) {
      for (let ecart = 0.09; ecart < 14; ecart += 0.07) {
        const v = jugerCorde(frequence(c.midi + ecart), c)
        expect(v.geste, `corde ${c.numero} +${ecart}`).not.toMatch(/\bTend(s|ez)\b/)
      }
    }
  })

  it('arrête tout bien avant la casse, sur chaque corde', () => {
    for (const c of CORDES) {
      const v = jugerCorde(frequence(c.midi + (SEUIL_DANGER + 5) / 100), c)
      // Au-dessus d'une corde, on peut tomber pile sur la note de la suivante :
      // dans les deux cas, personne ne doit lire « tends ».
      expect(['danger', 'autre-corde'], `corde ${c.numero}`).toContain(v.etat)
    }
    // La plus fine, celle qui casse : aucune corde au-dessus pour s'y tromper.
    expect(jugerCorde(frequence(64 + 3.5), corde(1))).toMatchObject({ etat: 'danger', titre: 'Stop !' })
    expect(jugerCorde(frequence(64 + 12), corde(1)).etat).toBe('danger')
  })

  it('une corde montée une octave trop haut est un danger, pas une note juste', () => {
    expect(jugerCorde(frequence(40 + 12), corde(6)).etat).not.toBe('juste')
    expect(jugerCorde(frequence(45 + 12), corde(5)).etat).not.toBe('juste')
  })

  it('reconnaît qu’on pince une autre corde que celle choisie', () => {
    const v = jugerCorde(frequence(55), corde(5))
    expect(v.etat).toBe('autre-corde')
    expect(v.entendue?.numero).toBe(3)
    expect(v.geste).toContain('corde 3')
    expect(v.geste).toContain('corde 5')
  })

  it('si la « autre corde » entendue est plus aiguë, prévient que la corde est peut-être trop tendue', () => {
    expect(jugerCorde(frequence(50), corde(5)).geste).toMatch(/trop tendue : détendez-la/)
    expect(jugerCorde(frequence(40), corde(5)).geste).not.toMatch(/trop tendue/)
  })

  it('une corde neuve très détendue reste « trop grave », pas « autre corde »', () => {
    // Une tierce sous le La : entre deux cordes, on continue de tendre.
    expect(jugerCorde(frequence(42), corde(5)).etat).toBe('trop-grave')
  })

  it('trouve la corde la plus proche d’une note', () => {
    expect(cordeLaPlusProche(82).numero).toBe(6)
    expect(cordeLaPlusProche(250).numero).toBe(2)
    expect(cordeLaPlusProche(1000).numero).toBe(1)
  })
})

describe('aiguille', () => {
  it('va de −1 à +1 et reste dans le cadran', () => {
    expect(positionAiguille(0)).toBe(0)
    expect(positionAiguille(-30)).toBe(-0.5)
    expect(positionAiguille(400)).toBe(1)
    expect(positionAiguille(-400)).toBe(-1)
  })
})
