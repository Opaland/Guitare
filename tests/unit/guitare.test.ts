import { describe, expect, it } from 'vitest'
import { cordeLaPlusProche, CORDES, CORDES_NEUVES, gesteDansLeDoute, jugerCorde, jugerEcoute, parleDeLaCorde, positionAiguille, SEUIL_DANGER } from '../../src/core/guitare'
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

  it('trop aigu : on redescend un peu sous la note, puis on remonte doucement — on arrive à la note par en dessous (étude, E23)', () => {
    for (const ecart of [0.15, 0.4, 0.55]) {
      const g = jugerCorde(frequence(45 + ecart), corde(5)).geste
      expect(g, `+${ecart}`).toMatch(/^Détendez.*sous la note.*remontez .*doucement/)
      expect(g.indexOf('sous la note'), `+${ecart}`).toBeLessThan(g.indexOf('remontez'))
    }
    // Loin au-dessus, on ne parle pas encore de remonter : d'abord redescendre, par petits mouvements.
    const loin = jugerCorde(frequence(45.9), corde(5)).geste
    expect(loin).toMatch(/petits mouvements.*sous la note/)
    expect(loin).not.toMatch(/remontez/)
    // Et en danger, jamais : on détend, c'est tout.
    expect(jugerCorde(frequence(47), corde(5)).geste).not.toMatch(/remontez/)
    // … même quand c'est la corde voisine qu'on entend (l'autre phrase du danger).
    const voisine = jugerCorde(frequence(50), corde(5))
    expect(voisine.geste).toMatch(/j'entends la 4\./)
    expect(voisine.geste).not.toMatch(/remontez/)
  })

  it('ne dit jamais de tendre une corde déjà au-dessus de sa note', () => {
    for (const c of CORDES) {
      for (let ecart = 0.09; ecart < 14; ecart += 0.07) {
        const v = jugerCorde(frequence(c.midi + ecart), c)
        // « Ne tendez plus » est une interdiction ; « remontez » n'est permis qu'après « détendez », près de la note.
        expect(v.geste.replace(/Ne tendez plus/g, ''), `corde ${c.numero} +${ecart}`).not.toMatch(/(?<![Dd]é)[Tt]ende[zs]/)
        if (/remontez/.test(v.geste)) {
          expect(ecart, `corde ${c.numero} +${ecart}`).toBeLessThan(0.61)
          expect(v.geste.indexOf('étendez'), `corde ${c.numero} +${ecart}`).toBeLessThan(v.geste.indexOf('remontez'))
          expect(v.geste, `corde ${c.numero} +${ecart}`).toMatch(/[Dd]étendez/)
        }
      }
    }
  })

  it('au-dessus du seuil, c’est « Stop ! » sur chaque corde, même quand on tombe sur la note de la voisine', () => {
    // Revue du lot 1 (Gaspard) : balayage de +1,25 à +14 demi-tons.
    for (const c of CORDES) {
      for (let cents = SEUIL_DANGER + 5; cents <= 1400; cents += 7) {
        const v = jugerCorde(frequence(c.midi + cents / 100), c)
        expect(v.etat, `corde ${c.numero} +${cents}`).toBe('danger')
        expect(v.titre).toBe('Stop !')
        expect(v.geste).toMatch(/[Dd]étendez-la tout de suite/)
      }
    }
  })

  it('une corde montée jusqu’à la note de la voisine : Stop d’abord, l’autre corde en hypothèse', () => {
    const v = jugerCorde(frequence(50), corde(5))
    expect(v.etat).toBe('danger')
    expect(v.entendue?.numero).toBe(4)
    expect(v.geste).toMatch(/j'entends la 4\./)
  })

  it('corde 6 choisie, La juste pincé : « Stop ! » reste, mais le geste commence par vérifier la corde (revue globale, C1)', () => {
    const v = jugerCorde(frequence(45), corde(6))
    expect(v.titre).toBe('Stop !')
    expect(v.entendue?.numero).toBe(5)
    expect(v.geste).toMatch(/^Vérifiez d'abord que vous pincez bien la corde 6/)
    expect(v.geste.indexOf('Vérifiez')).toBeLessThan(v.geste.indexOf('détendez'))
    // Sans corde voisine à soupçonner, on ne fait pas douter : on détend tout de suite.
    expect(jugerCorde(frequence(42), corde(6)).geste).toMatch(/^Cette corde est beaucoup trop tendue/)
  })

  it('règle 4 : toute consigne « tendez » dit aussi quand s’arrêter (audit du 27/12)', () => {
    let vues = 0
    for (const c of CORDES) {
      for (let ecart = -1500; ecart <= 60; ecart += 5) {
        const v = jugerCorde(frequence(c.midi) * 2 ** (ecart / 1200), c)
        if (!/(?<![Dd]é)[Tt]endez/.test(v.geste.replace(/Ne tendez plus/g, ''))) continue
        vues++
        expect(v.geste, `corde ${c.numero} ${ecart}`).toMatch(/arrêtez/)
      }
    }
    expect(vues).toBeGreaterThan(1000)
  })

  it('en dessous de la note, il y a toujours un geste « tendez », aussi loin qu’on soit', () => {
    // Revue du lot 1 (Cédric) : une corde neuve très détendue ne laisse jamais sans consigne.
    for (const c of CORDES) {
      for (let cents = -9; cents >= -1300; cents -= 7) {
        const v = jugerCorde(frequence(c.midi + cents / 100), c)
        expect(v.geste, `corde ${c.numero} ${cents}`).toMatch(/[Tt]ende[zs]/)
        expect(v.geste, `corde ${c.numero} ${cents}`).not.toMatch(/Détende/)
      }
    }
  })

  it('loin de la note, le geste donne la distance, pour voir qu’on tourne la bonne mécanique', () => {
    expect(jugerCorde(frequence(42), corde(5)).geste).toMatch(/environ 3 demi-tons trop bas.*S'il ne le dit pas, arrêtez/)
    expect(jugerCorde(frequence(44), corde(5)).geste).toMatch(/environ 1 demi-ton trop bas/)
    expect(jugerCorde(frequence(45.9), corde(5)).geste).toMatch(/Environ 1 demi-ton trop haut/)
    expect(jugerCorde(frequence(44.6), corde(5)).geste).not.toMatch(/demi-ton/)
  })

  it('corde grave pile une octave trop haut : « Stop ! » reste, le danger d’abord, puis de quoi vérifier que ce n’est pas le micro (issue 21)', () => {
    for (const c of CORDES.filter((x) => x.numero >= 4)) {
      for (const ecart of [11.05, 11.5, 12, 12.4, 12.95]) {
        const v = jugerCorde(frequence(c.midi + ecart), c)
        const cas = `corde ${c.numero} +${ecart}`
        expect(v.etat, cas).toBe('danger')
        expect(v.titre, cas).toBe('Stop !')
        expect(v.geste, cas).toMatch(/^Ne tendez plus\. Touchez la corde \d : si elle est bien plus dure que celle d'à côté, détendez-la tout de suite/)
        expect(v.geste, cas).toMatch(/Si elle est souple comme les autres, c'est le micro.*une octave trop haut.*Si l'écran le redit, ne tournez plus rien\.$/)
        // Court : il tient sur un petit écran (revue du lot 8, C2).
        expect(v.geste.length, cas).toBeLessThanOrEqual(330)
      }
      // Juste à côté (dix demi-tons, quatorze), c'est le « Stop ! » ordinaire.
      for (const ecart of [10.9, 13.1]) expect(jugerCorde(frequence(c.midi + ecart), c).geste, `corde ${c.numero} +${ecart}`).not.toMatch(/octave/)
    }
  })

  it('cordes fines une octave trop haut : aucun doute sur le micro, on détend (revue du lot 8, Gaspard)', () => {
    for (const c of CORDES.filter((x) => x.numero <= 3)) {
      const v = jugerCorde(frequence(c.midi + 12), c)
      expect(v.titre, `corde ${c.numero}`).toBe('Stop !')
      expect(v.geste, `corde ${c.numero}`).not.toMatch(/micro|octave/)
      expect(v.geste, `corde ${c.numero}`).toMatch(/[Dd]étendez-la tout de suite/)
    }
  })

  it('corde 6 choisie, Ré pincé un peu haut (+11 demi-tons) : l’autre corde passe avant le doute sur le micro', () => {
    const v = jugerCorde(frequence(51), corde(6))
    expect(v.entendue?.numero).toBe(4)
    expect(v.geste).not.toMatch(/octave/)
  })

  it('« Stop ! » avec une autre corde entendue : le geste dit « si c’est bien la corde N », jamais « sinon » (revue du lot 8, C1)', () => {
    const v = jugerCorde(frequence(45), corde(6))
    expect(v.titre).toBe('Stop !')
    expect(v.geste).toMatch(/^Vérifiez d'abord que vous pincez bien la corde 6.*j'entends la 5\. Si c'est bien la 6, détendez-la tout de suite, doucement : elle peut casser\.$/)
    expect(v.geste).not.toMatch(/Sinon/)
  })

  it('une corde montée une octave trop haut est un danger, pas une note juste', () => {
    expect(jugerCorde(frequence(40 + 12), corde(6)).etat).toBe('danger')
    expect(jugerCorde(frequence(45 + 12), corde(5)).etat).toBe('danger')
  })

  it('reconnaît qu’on pince une corde plus grave que celle choisie, sans interdire de tendre', () => {
    const v = jugerCorde(frequence(45), corde(3))
    expect(v.etat).toBe('autre-corde')
    expect(v.entendue?.numero).toBe(5)
    expect(v.geste).toContain('corde 5')
    expect(v.geste).toContain('corde 3')
    expect(v.geste).toMatch(/environ 10 demi-tons trop bas : tendez d.un quart de tour, doucement, et repincez : l'écran dit si ça monte\. S'il ne le dit pas, arrêtez/)
  })

  it('une corde neuve très détendue reste « trop grave », pas « autre corde »', () => {
    // Une tierce sous le La : entre deux cordes, on continue de tendre.
    expect(jugerCorde(frequence(42), corde(5)).etat).toBe('trop-grave')
  })

  it('décocher une corde tombée très bas : seulement si les cinq autres sont justes et que ce n’est la note d’aucune', () => {
    const autres = new Set([6, 5, 4, 3, 2])
    const la = (midi: number) => jugerCorde(frequence(midi), corde(1))
    // −1040 et −620 : aucune des cinq, toutes justes, ne sonne là.
    for (const midi of [53.6, 57.8]) {
      expect(parleDeLaCorde(la(midi), corde(1), autres), String(midi)).toBe(true)
      expect(parleDeLaCorde(la(midi), corde(1), new Set([1, 6, 5, 4, 3])), String(midi)).toBe(false)
    }
    // Pile la note de la 3 : c'est peut-être elle.
    expect(parleDeLaCorde(la(55), corde(1), autres)).toBe(false)
    // Près de sa note, c'est elle ; à deux sons, on ne sait pas.
    expect(parleDeLaCorde(la(63.6), corde(1), new Set())).toBe(true)
    const deux = jugerEcoute(frequence(63.6), Array(3).fill({ hz: frequence(63.6), horsNote: 0.4, commune: false }), corde(1))
    expect(parleDeLaCorde(deux, corde(1), autres)).toBe(false)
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

  it('près de la note aussi, le geste dit quoi faire si l’aiguille ne bouge pas (revue globale, C3)', () => {
    const c = corde(4)
    for (const cents of [-45, -15, 15, 45]) {
      const v = jugerCorde(frequence(c.midi + cents / 100), c)
      expect(['presque-grave', 'presque-aigu', 'trop-grave', 'trop-aigu'], `${cents}`).toContain(v.etat)
      expect(v.geste, `${cents} centièmes`).toMatch(/Si (elle|l’aiguille) ne bouge pas, arrêtez : ce n’est pas la bonne mécanique\.$/)
      // « elle » a toujours son aiguille dans la phrase d'avant.
      if (/Si elle ne bouge/.test(v.geste)) expect(v.geste).toMatch(/Si l’aiguille [^.]*\. Si elle ne bouge/)
      // Court : le geste tient à l'écran d'un petit téléphone.
      expect(v.geste.length, `${cents} centièmes`).toBeLessThanOrEqual(205)
    }
    // Juste : on ne touche plus, rien à ajouter.
    expect(jugerCorde(frequence(c.midi), c).geste).not.toMatch(/mécanique/)
  })

  it('cordes neuves : une à deux semaines, et un tour avant chaque séance (étude, E25)', () => {
    expect(CORDES_NEUVES).toMatch(/une à deux semaines/)
    expect(CORDES_NEUVES).toMatch(/avant chaque séance/)
    expect(CORDES_NEUVES).not.toMatch(/plusieurs jours/)
  })
})

describe('« Stop ! » avec une autre corde entendue tient sur un petit téléphone (issue 58)', () => {
  it('chaque geste fait 190 caractères au plus et finit par le geste qui protège la corde', () => {
    let vus = 0
    for (const corde of CORDES) {
      for (const autre of CORDES) {
        const v = jugerCorde(frequence(autre.midi), corde)
        if (v.etat !== 'danger' || !v.entendue) continue
        vus++
        expect(v.geste.length, v.geste).toBeLessThanOrEqual(190)
        expect(v.geste).toMatch(/détendez-la tout de suite, doucement : elle peut casser\.$/)
      }
    }
    expect(vus).toBeGreaterThan(0)
  })
})

describe('le doute entre deux cordes (lot 19, règle 4)', () => {
  const geste = (midi: number) => gesteDansLeDoute(jugerCorde(frequence(midi), corde(5)), corde(5), corde(6))
  it('jamais « tendez » ni « remontez » tant que la corde quittée n’est pas vérifiée', () => {
    // La 6 montée presque au La, prise pour la 5 : trop grave, presque, un peu trop haut.
    for (const midi of [40, 43, 44.4, 44.8, 45.2, 45.6]) {
      expect(geste(midi), String(midi)).toMatch(/^Ne tendez rien pour l'instant\. Vérifiez d'abord la corde 6, la plus grosse/)
      expect(geste(midi), String(midi)).not.toMatch(/quart de tour|remontez|Tendez/)
    }
  })
  it('juste : on n’y touche plus, et l’autre se vérifie sans tendre', () => {
    expect(geste(45)).toMatch(/n'y touchez plus.*vérifiez maintenant la corde 6, sans rien tendre/)
  })
  it('danger : « détendez » reste tel quel', () => {
    const v = jugerCorde(frequence(46.6), corde(5))
    expect(v.etat).toBe('danger')
    expect(gesteDansLeDoute(v, corde(5), corde(6))).toBe(v.geste)
  })
  it('elle sonne comme une corde déjà vérifiée : détendre seulement si c’est bien elle', () => {
    const g = jugerCorde(frequence(45), corde(6), 440, new Set([5])).geste
    expect(g).toMatch(/Si c'est bien la corde 6, la plus grosse, elle est beaucoup trop tendue : détendez-la tout de suite/)
    expect(g).toMatch(/Sinon, ne tournez rien/)
    expect(jugerCorde(frequence(45), corde(6)).geste).toMatch(/^Vérifiez d'abord/)
  })
})
