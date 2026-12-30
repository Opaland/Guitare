import { describe, expect, it } from 'vitest'
import { CORDES, gesteAvecProgres, jugerCorde, type Verdict } from '../../src/core/guitare'
import { frequence } from '../../src/core/notes'
import { Extinction, malgreLExtinction, Pincements, type Entendu } from '../../src/core/pincements'

const c = CORDES[1]!
const verdict = (cents: number) => jugerCorde(frequence(c.midi + cents / 100), c)
const geste = (avant: number | null, cents: number) => gesteAvecProgres(verdict(cents), c, avant)

describe('d’un pincement à l’autre, le progrès se dit en mots (#132)', () => {
  it('de −120 à −100 : « ça monte » ; deux mesures égales : le geste ordinaire', () => {
    expect(geste(-120, -100)).toMatch(/^Ça monte, vous approchez de la note\. Encore environ 1 demi-ton\. Continuez doucement, un quart de tour au plus/)
    // La borne reste, même quand tout va bien (règle 4).
    expect(geste(-120, -100)).toMatch(/Si l’écran ne dit pas que ça monte, arrêtez\.$/)
    expect(geste(-120, -120)).toBe(verdict(-120).geste)
    expect(geste(-120, -120)).toMatch(/l'écran dit si ça monte\. S'il ne le dit pas, arrêtez/)
    expect(geste(null, -120)).toBe(verdict(-120).geste)
  })

  it('le seuil : 15 centièmes, pas 10', () => {
    expect(geste(-120, -110)).toBe(verdict(-110).geste)
    expect(geste(-120, -104)).toMatch(/^Ça monte/)
  })

  it('la phrase ne clignote pas quand la note glisse autour du seuil pendant que la corde sonne', () => {
    const phrases = [-106, -104, -107, -103].map((cents) => gesteAvecProgres(verdict(cents), c, -120, -104))
    expect(new Set(phrases).size).toBe(1)
    expect(phrases[0]).toMatch(/^Ça monte/)
    // « Vous vous éloignez » non plus : c'est le début du pincement qui compte, pas la note qui glisse.
    for (const cents of [-134, -118]) expect(gesteAvecProgres(verdict(cents), c, -120, -136)).toMatch(/vous vous éloignez/)
    expect(gesteAvecProgres(verdict(-124), c, -120, -104)).toMatch(/vous approchez/)
  })

  it('trop haut et qui descend, on approche ; on s’éloigne, on le dit aussi', () => {
    expect(geste(110, 80)).toMatch(/^Ça descend, vous approchez.*Continuez de détendre/)
    expect(geste(-80, -110)).toMatch(/^Ça descend, vous vous éloignez.*Si vous venez de tourner.*autre sens/)
    expect(geste(60, 100)).toMatch(/^Ça monte, vous vous éloignez de la note\. Détendez/)
    expect(geste(-60, -20)).toMatch(/^Ça monte\. Tendez encore un tout petit peu/)
  })

  it('la corde 2 puis la 1 : un saut plus grand qu’un quart de tour n’est pas un progrès', () => {
    const fine = CORDES[5]!
    const v = jugerCorde(frequence(fine.midi - 3), fine)
    expect(gesteAvecProgres(v, fine, -620)).not.toMatch(/Ça monte/)
    expect(geste(-240, -80)).not.toMatch(/Ça monte/)
    expect(geste(-240, -100)).toMatch(/^Ça monte/)
  })

  it('sous la note, après un grand saut : l’écran le dit, fait repincer, et ne fait jamais tendre sur cette seule mesure (lot 52, règle 4)', () => {
    const cas: [number, number][] = [[-1000, -700], [-600, -1000], [-600, -200], [-240, -80], [-170, -15], [110, -60], [400, -100]]
    for (const [avant, cents] of cas) {
      const g = geste(avant, cents)
      expect(g, `${avant} puis ${cents}`).toMatch(/^La note a beaucoup changé.*Ne tournez rien.*repincez la corde 5, la 2e en partant de la grosse\.$/)
      expect(g, `${avant} puis ${cents}`).not.toMatch(/tende|continuez|approchez/i)
    }
    // Le pincement suivant repart de là : la consigne ordinaire revient, avec sa condition d'arrêt.
    expect(geste(-200, -203)).toBe(verdict(-203).geste)
  })

  it('le repincement qui confirme dit dans quel sens la note est allée, sous condition, et rien de plus encourageant (Cédric)', () => {
    /** La corde 5 pincée trois fois ou plus : la phrase du dernier pincement. */
    const apres = (...ecarts: number[]) => {
      const p = new Pincements()
      let t = 0
      for (const cents of ecarts) {
        for (let i = 0; i < 10; i++, t += 45) p.entendre(p.lire(verdict(cents)), 0.1, t)
        for (let i = 0; i < 10; i++, t += 45) p.entendre(null, 0, t)
      }
      return gesteAvecProgres(verdict(ecarts.at(-1)!), c, p.avant, p.actuel!, p.avantDAvant)
    }
    // Rien ne dit que c'était la même corde les deux fois : la phrase le dit, et la consigne ordinaire suit telle quelle.
    expect(apres(-320, -140, -140)).toBe(`Si vous pincez la corde 5 depuis le début, elle a monté. ${verdict(-140).geste}`)
    expect(apres(-320, -140, -130)).toBe(`Si vous pincez la corde 5 depuis le début, elle a monté. ${verdict(-130).geste}`)
    expect(apres(-140, -320, -320)).toBe(`Si vous pincez la corde 5 depuis le début, elle a baissé. ${verdict(-320).geste}`)
    // Une seule fois : ensuite, rien n'a plus bougé.
    expect(apres(-320, -140, -140, -140)).toBe(verdict(-140).geste)
    // Pas confirmée : un autre saut fait encore repincer ; un petit écart se compare à la dernière mesure.
    expect(apres(-600, -400, -200)).toMatch(/^La note a beaucoup changé/)
    expect(apres(-320, -140, -100)).toMatch(/^Ça monte, vous approchez/)
    // Sans saut, rien de neuf ; « Stop ! », « Juste ! » et « trop aigu » ne changent jamais.
    expect(apres(-200, -140, -140)).toBe(verdict(-140).geste)
    for (const fin of [0, 60, 200]) expect(apres(-320, fin, fin)).toBe(verdict(fin).geste)
  })

  it('après un grand saut, ce qui protège déjà la corde ne change pas : « Stop ! », juste, trop aigu, une autre corde reconnue', () => {
    for (const [avant, cents] of [[-200, 300], [-300, 0], [-200, 60], [300, 60]] as const) expect(geste(avant, cents)).toBe(verdict(cents).geste)
    const autre = jugerCorde(frequence(CORDES[0]!.midi), CORDES[2]!)
    expect(autre.entendue?.numero).toBe(6)
    expect(gesteAvecProgres(autre, CORDES[2]!, -300)).toBe(autre.geste)
  })

  it('très bas, le progrès se dit aussi, et la condition reste : de −1040 à −960, personne n’est invité à arrêter', () => {
    const monte = geste(-1040, -960)
    expect(monte).toBe(`Ça monte. ${verdict(-960).geste}`)
    expect(monte).toMatch(/Si c'est bien elle, seule, .*l'écran dit si ça monte\. S'il ne le dit pas, arrêtez\.$/)
    expect(geste(-960, -1040)).toMatch(/^Ça descend : si vous venez de tourner cette corde, vous vous éloignez de la note\. .*Si c'est bien elle, seule/)
    expect(geste(-960, -955)).toBe(verdict(-955).geste)
  })

  it('une guitare vraiment détendue : d’une octave trop bas jusqu’à la note, chaque quart de tour se voit', () => {
    for (const corde of CORDES) {
      const p = new Pincements()
      let t = 0
      for (let cents = -1200; cents < -10; cents += 40) {
        const v = jugerCorde(frequence(corde.midi + cents / 100), corde)
        for (let i = 0; i < 10; i++, t += 45) p.entendre(p.lire(v), 0.1, t)
        const cas = `corde ${corde.numero} ${cents}`
        expect(v.geste, cas).toMatch(/[Tt]endez/)
        if (cents > -1200) expect(gesteAvecProgres(v, corde, p.avant, p.actuel!, p.avantDAvant), cas).toMatch(/^Ça monte/)
        for (let i = 0; i < 10; i++, t += 45) p.entendre(null, 0, t)
      }
    }
  })

  it('note dépassée, « Stop ! » et « Juste ! » : le geste ne change pas', () => {
    expect(geste(-60, 50)).toBe(verdict(50).geste)
    for (const [avant, cents] of [[100, 130], [200, 150], [-40, 0]] as const) expect(geste(avant, cents)).toBe(verdict(cents).geste)
  })

  it('jamais « tendez » ni « continuez doucement » au-dessus de la note', () => {
    for (let cents = 9; cents < 300; cents += 7) {
      for (let avant = -200; avant < 400; avant += 13) expect(geste(avant, cents).replace(/Ne tendez plus/g, ''), `${avant} → ${cents}`).not.toMatch(/(?<![Dd]é)[Tt]endez|Continuez doucement/)
    }
  })
})

/** Joue des trames de 45 ms : [écart ou null, volume, nombre de trames]. */
function jouer(p: Pincements, suite: [Entendu, number, number][]): (number | null)[] {
  let t = 1000
  const vus: (number | null)[] = []
  for (const [cents, volume, trames] of suite) for (let i = 0; i < trames; i++, t += 45) {
    p.entendre(cents, volume, t)
    vus.push(p.avant)
  }
  return vus
}

describe('distinguer deux pincements', () => {
  it('un vrai silence sépare ; les trames d’un même son, qui glisse, ne se comparent pas', () => {
    const p = new Pincements()
    expect(new Set(jouer(p, [[-120, 0.1, 5], [-100, 0.08, 5], [-80, 0.06, 5]]))).toEqual(new Set([null]))
    expect(jouer(p, [[null, 0, 10], [-60, 0.1, 1]]).at(-1)).toBe(-120)
  })

  it('une hésitation d’une ou deux trames n’est pas un nouveau pincement', () => {
    expect(jouer(new Pincements(), [[-120, 0.1, 5], [null, 0, 2], [-120, 0.1, 5]]).at(-1)).toBeNull()
  })

  it('repincée sans silence : le volume qui remonte compte, une fois la lecture stable', () => {
    const vus = jouer(new Pincements(), [[-120, 0.1, 3], [-120, 0.04, 5], [-120, 0.1, 3], [-90, 0.09, 10]])
    expect(vus.at(-1)).toBe(-120)
    expect(vus.slice(0, 12).every((v) => v === null)).toBe(true)
  })

  it('un doute au milieu d’une note, même long, n’est pas un nouveau pincement', () => {
    expect(jouer(new Pincements(), [[-120, 0.1, 5], ['doute', 0.08, 10], [-120, 0.06, 5]]).at(-1)).toBeNull()
  })

  it('après un vrai silence, ou si on repince, une attaque douteuse est bien un nouveau pincement', () => {
    expect(jouer(new Pincements(), [[-120, 0.1, 5], [null, 0, 10], ['doute', 0.1, 4], [-100, 0.09, 1]]).at(-1)).toBe(-120)
    expect(jouer(new Pincements(), [[-120, 0.1, 3], [-120, 0.04, 5], ['doute', 0.1, 9], [-100, 0.09, 1]]).at(-1)).toBe(-120)
  })

  it('une autre corde reconnue ne remplace pas ce qu’on suivait ; la corde choisie qui passe par cette note, si', () => {
    const p = new Pincements()
    const lu = (cents: number) => p.lire(verdict(cents))
    // Première mesure, pile la note de la 6 : c'est peut-être la 5, très détendue.
    expect(lu(-500)).toBeCloseTo(-500)
    p.entendre(-540, 0.1, 0)
    expect(lu(-500)).toBeCloseTo(-500)
    // La 4, pincée par erreur : on ne la suit pas.
    expect(verdict(500).entendue?.numero).toBe(4)
    expect(lu(500)).toBe('doute')
    expect(p.lire({ ...verdict(-540), etat: 'melange' })).toBe('doute')
    expect(p.lire(null)).toBeNull()
  })
})

describe('le verdict établi tient pendant que la corde s’éteint (#131)', () => {
  const deux: Verdict = { ...verdict(-100), etat: 'melange' }
  /** [verdict, volume, trames] : ce que l'écran montre à la fin. */
  const montrer = (suite: [Verdict | null, number, number][]) => {
    const e = new Extinction()
    let t = 0
    let montre: Verdict | null = null
    for (const [v, volume, trames] of suite) for (let i = 0; i < trames; i++, t += 45) {
      e.entendre(v, volume, t)
      montre = malgreLExtinction(v, e.tenu)
    }
    return montre?.etat
  }

  it('établi puis douteux, le volume baisse : le verdict reste, même après une hésitation', () => {
    expect(montrer([[verdict(-100), 0.1, 12], [deux, 0.05, 10]])).toBe('trop-grave')
    expect(montrer([[verdict(-100), 0.1, 12], [null, 0.04, 3], [deux, 0.03, 10]])).toBe('trop-grave')
  })

  it('presque éteinte, elle bat avec un ronflement et la note lue se perd : le verdict reste', () => {
    expect(montrer([[verdict(-100), 0.3, 12], [verdict(-100), 0.021, 1], [deux, 0.026, 3], [{ ...deux, cents: -1300 }, 0.025, 3]])).toBe('trop-grave')
    // Mais une autre corde, même faible, s'entend.
    expect(montrer([[verdict(-100), 0.3, 12], [verdict(-100), 0.021, 1], [deux, 0.05, 3]])).toBe('melange')
  })

  it('le doute passe s’il vient trop tôt, si le volume remonte, ou si la note n’est plus la même', () => {
    expect(montrer([[deux, 0.1, 10]])).toBe('melange')
    expect(montrer([[verdict(-100), 0.1, 5], [deux, 0.09, 1]])).toBe('melange')
    expect(montrer([[verdict(-100), 0.1, 12], [verdict(-100), 0.05, 5], [deux, 0.075, 1]])).toBe('melange')
    expect(montrer([[verdict(-100), 0.1, 12], [{ ...deux, cents: -900 }, 0.05, 1]])).toBe('melange')
    // Repincée, douteuse dès l'attaque : rien n'est établi par ce pincement-là.
    expect(montrer([[verdict(-100), 0.1, 12], [null, 0.002, 10], [deux, 0.1, 10]])).toBe('melange')
  })
})
