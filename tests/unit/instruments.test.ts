import { describe, expect, it } from 'vitest'
import { apprendreClavier, MOT_REFUS, ECART_MIN, ecartCirculaire, ficheDeMesures, PART_DU_CHEMIN, profilValide, reconnaitreTouche, TOLERANCE_TOUCHE } from '../../src/core/instruments'
import { frequence, rang } from '../../src/core/notes'
import { TOUCHES_BLANCHES } from '../../src/core/piano'
import { ecrireClavier, lireClavier } from '../../src/core/reglages'
import { Suivi } from '../../src/core/suivi'

/** Un piano-jouet : sept touches qui montent, aucune à sa place (en numéros MIDI fractionnaires). */
const JOUET = [61.0, 62.8, 64.7, 66.0, 68.2, 70.1, 71.9]
const mesures = (midis: number[]) => midis.map((m, i) => ({ demandee: rang(TOUCHES_BLANCHES[i]!), hz: frequence(m) }))
const profil = (midis: number[]) => {
  const r = apprendreClavier(mesures(midis))
  if (!('profil' in r)) throw new Error(`refusé : ${r.refus}`)
  return r.profil
}
const DO = 0, MI = 4, FA = 5, SOL = 7, SI = 11

describe('apprendre un clavier tel qu’il est (lot 11)', () => {
  it('sept touches qui montent et se distinguent font un profil, avec leurs fréquences mesurées', () => {
    const p = profil(JOUET)
    expect(p.hz).toHaveLength(7)
    expect(p.hz[4]).toBeCloseTo(frequence(68.2), 6)
  })

  it('on reconnaît chaque touche du jouet au son qu’elle fait, à n’importe quelle octave', () => {
    const p = profil(JOUET)
    JOUET.forEach((m, i) => {
      const attendu = rang(TOUCHES_BLANCHES[i]!)
      expect(reconnaitreTouche(p, frequence(m)), `touche ${i}`).toBe(attendu)
      expect(reconnaitreTouche(p, frequence(m + 12)), `touche ${i}, octave au-dessus`).toBe(attendu)
      expect(reconnaitreTouche(p, frequence(m - 12)), `touche ${i}, octave en dessous`).toBe(attendu)
    })
  })

  it('la touche Sol du jouet sonne presque Sol♯ : c’est bien « Sol » qu’on reconnaît, et un vrai Sol n’est plus rien', () => {
    const p = profil(JOUET)
    expect(reconnaitreTouche(p, frequence(68.2))).toBe(SOL)
    expect(reconnaitreTouche(p, frequence(67))).toBeNull()
  })

  it('tolérance : à 35 centièmes de la touche apprise on la reconnaît, à 45 non', () => {
    const p = profil(JOUET)
    expect(TOLERANCE_TOUCHE).toBe(40)
    expect(reconnaitreTouche(p, frequence(64.7 + 0.35))).toBe(MI)
    expect(reconnaitreTouche(p, frequence(64.7 - 0.35))).toBe(MI)
    expect(reconnaitreTouche(p, frequence(64.7 + 0.45))).toBeNull()
    expect(reconnaitreTouche(p, frequence(64.7 - 0.45))).toBeNull()
  })

  it('jamais deux touches candidates : entre deux touches serrées, le milieu n’appartient à personne', () => {
    expect(ECART_MIN).toBe(50)
    // Mi et Fa à 55 centièmes l'un de l'autre : chacun n'est reconnu qu'à moins de 45 % du chemin.
    const serre = profil([60, 62, 64, 64.55, 67, 69, 71])
    for (let m = 63.5; m <= 65.2; m += 0.005) {
      const t = reconnaitreTouche(serre, frequence(m))
      if (t === MI) expect(Math.abs(m - 64), `${m}`).toBeLessThanOrEqual(0.55 * 0.45 + 1e-9)
      if (t === FA) expect(Math.abs(m - 64.55), `${m}`).toBeLessThanOrEqual(0.55 * 0.45 + 1e-9)
    }
    expect(reconnaitreTouche(serre, frequence(64.275))).toBeNull()
    expect(reconnaitreTouche(serre, frequence(64.1))).toBe(MI)
    expect(reconnaitreTouche(serre, frequence(64.45))).toBe(FA)
    // Loin de toute voisine serrée, la tolérance ordinaire : 40 centièmes.
    expect(reconnaitreTouche(serre, frequence(67.35))).toBe(SOL)
  })

  it('entre deux touches serrées, la limite est à 45 % du chemin, ni plus ni moins', () => {
    expect(PART_DU_CHEMIN).toBe(0.45)
    // Mi et Fa à 60 centièmes : la limite est à 27, bien en dessous des 40 ordinaires.
    const serre = profil([60, 62, 64, 64.6, 67, 69, 71])
    expect(reconnaitreTouche(serre, frequence(64.269))).toBe(MI)
    expect(reconnaitreTouche(serre, frequence(64.271))).toBeNull()
    expect(reconnaitreTouche(serre, frequence(64.329))).toBeNull()
    expect(reconnaitreTouche(serre, frequence(64.331))).toBe(FA)
  })

  it('d’une touche à la suivante, jusqu’à une quarte (500 centièmes), et pas au-delà', () => {
    expect(apprendreClavier(mesures([60, 64.99, 66, 67, 68, 69, 70]))).toHaveProperty('profil')
    expect(apprendreClavier(mesures([60, 65.01, 66, 67, 68, 69, 70]))).toEqual({ refus: 'desordre' })
  })

  it('les jouets inégaux mais montants s’apprennent (relecture adverse du lot 11)', () => {
    // Mi +15, Fa −10, La +45 : Mi et Fa à 75 centièmes.
    expect(apprendreClavier(mesures([60, 62, 64.15, 64.9, 67, 69.45, 71]))).toHaveProperty('profil')
    // Do −26, Si +25 : du Si au Do d'après il reste 49 centièmes… trop peu, refusé pour la bonne raison.
    expect(apprendreClavier(mesures([59.74, 62, 64, 65, 67, 69, 71.25]))).toEqual({ refus: 'confondues' })
    // Do −20, Si +20 : il en reste 60, appris.
    expect(apprendreClavier(mesures([59.8, 62, 64, 65, 67, 69, 71.2]))).toHaveProperty('profil')
  })

  it('refuse des mesures rangées sous les mauvaises touches, ou une fréquence impossible', () => {
    const decalees = mesures(JOUET).map((m, i, t) => ({ ...m, demandee: t[(i + 1) % 7]!.demandee }))
    expect(apprendreClavier(decalees)).toEqual({ refus: 'incomplet' })
    expect(profilValide({ hz: [262, 294, 330, 349, 392, 440, 494] })).toBe(true)
    for (const faux of [-5, 0]) expect(profilValide({ hz: [262, 294, 330, faux, 392, 440, 494] }), `${faux}`).toBe(false)
  })

  it('un Mi joué 35 centièmes trop haut reste un Mi, même à un demi-ton du Fa', () => {
    expect(reconnaitreTouche(profil([60, 62, 64, 65, 67, 69, 71]), frequence(64.35))).toBe(MI)
  })

  it('refuse d’apprendre ce qui ne ressemble pas à un clavier, et dit pourquoi sans accuser le parent', () => {
    // Pas les sept touches.
    expect(apprendreClavier(mesures(JOUET).slice(0, 6))).toEqual({ refus: 'incomplet' })
    // La même note sept fois (le doigt n'a pas bougé) : des touches qu'on ne distingue pas.
    expect(apprendreClavier(mesures([62, 62, 62, 62, 62, 62, 62]))).toEqual({ refus: 'confondues' })
    // … mesurée à un cheveu près, tantôt dessus, tantôt dessous (vu sous WebKit en CI).
    expect(apprendreClavier(mesures([62, 61.99, 62.01, 62, 61.98, 62.02, 62]))).toEqual({ refus: 'confondues' })
    // Une touche qui redescend (mauvaise touche appuyée, ou jouet dans le désordre).
    expect(apprendreClavier(mesures([60, 62, 64, 62.5, 67, 69, 71]))).toEqual({ refus: 'desordre' })
    // Deux touches à 20 centièmes l'une de l'autre.
    expect(apprendreClavier(mesures([60, 62, 64.4, 64.6, 67, 69, 71]))).toEqual({ refus: 'confondues' })
    // Un saut de plus d'une quarte entre deux touches voisines.
    expect(apprendreClavier(mesures([60, 62, 64, 70, 71, 72, 73]))).toEqual({ refus: 'desordre' })
    // Des pas d'une quarte : au Si on a fait le tour, il retombe sur le Do.
    expect(apprendreClavier(mesures([60, 64, 68, 72, 76, 80, 83.5]))).toEqual({ refus: 'confondues' })
    // Une fréquence qui n'en est pas une.
    expect(apprendreClavier([...mesures(JOUET).slice(0, 6), { demandee: SI, hz: Number.NaN }])).toEqual({ refus: 'incomplet' })
    // Les deux refus disent quoi faire si le piano est fait ainsi : l'écran, les jeux.
    for (const r of ['desordre', 'confondues'] as const) expect(MOT_REFUS[r]).toMatch(/Si ce piano est fait ainsi.*sur l’écran.*jeux d’oreille/)
    expect(MOT_REFUS.confondues).not.toMatch(/recommencez/)
  })

  it('un clavier juste, ou transposé d’un ton, s’apprend aussi', () => {
    expect(reconnaitreTouche(profil([60, 62, 64, 65, 67, 69, 71]), frequence(72))).toBe(DO)
    const transpose = profil([62, 64, 66, 67, 69, 71, 73])
    expect(reconnaitreTouche(transpose, frequence(62))).toBe(DO)
    expect(reconnaitreTouche(transpose, frequence(73))).toBe(SI)
  })

  it('l’écart circulaire se mesure à l’octave près', () => {
    expect(ecartCirculaire(880, 440)).toBeCloseTo(0, 6)
    expect(ecartCirculaire(frequence(60.3), frequence(72))).toBeCloseTo(30, 6)
    expect(ecartCirculaire(frequence(59.7), frequence(72))).toBeCloseTo(-30, 6)
  })

  it('le profil se garde sur l’appareil et se relit ; un profil abîmé est ignoré', () => {
    const boite = new Map<string, string>()
    const stockage = { getItem: (c: string) => boite.get(c) ?? null, setItem: (c: string, v: string) => void boite.set(c, v), removeItem: (c: string) => void boite.delete(c) }
    expect(lireClavier(stockage)).toBeNull()
    ecrireClavier(profil(JOUET), stockage)
    const relu = lireClavier(stockage)!
    expect(reconnaitreTouche(relu, frequence(68.2))).toBe(SOL)
    for (const abime of ['{"hz":[1,2,3]}', '{"hz":"oui"}', 'null', '{', '{"hz":[262,262,262,262,262,262,262]}']) {
      boite.set('doremi.clavier', abime)
      expect(lireClavier(stockage), abime).toBeNull()
    }
    expect(profilValide({ hz: JOUET.map((m) => frequence(m)) })).toBe(true)
    ecrireClavier(null, stockage)
    expect(boite.size).toBe(0)
  })

  it('la fiche de mesures dit chaque touche, sa fréquence et la note la plus proche', () => {
    const fiche = ficheDeMesures(mesures(JOUET)).split('\n')
    expect(fiche).toHaveLength(8)
    expect(fiche[1]).toBe('Do : 277,2 Hz, soit Do♯ 3 +0 centièmes')
    expect(fiche[5]).toBe('Sol : 420,1 Hz, soit Sol♯ 3 +20 centièmes')
    expect(fiche[7]).toBe('Si : 520,2 Hz, soit Do 4 −10 centièmes')
  })
})

describe('suivre un morceau sur un clavier appris', () => {
  it('appris à 47 centièmes, chaque touche est encore la bonne à 53, et jusqu’à 40 de plus que ce qu’on a appris, vers le haut comme vers le bas (#138)', () => {
    const blanches = TOUCHES_BLANCHES as readonly number[]
    for (const sens of [1, -1]) {
      const p = profil(blanches.map((m) => m + 0.47 * sens))
      for (const cents of [53, 86.9]) blanches.forEach((m) => expect(reconnaitreTouche(p, frequence(m + (sens * cents) / 100)), `${m}, ${sens * cents}`).toBe(rang(m)))
      expect(reconnaitreTouche(p, frequence(67 + sens * 0.881))).toBeNull()
    }
  })

  const jouer = (s: Suivi, midi: number) => {
    s.entendre(null, 0)
    return s.entendre(frequence(midi), 0.3)
  }

  it('« Coucou ! » sur le jouet : les touches Sol et Mi font avancer, telles qu’elles sonnent', () => {
    const p = profil(JOUET)
    const s = new Suivi([67, 64, 67], undefined, false, (hz) => reconnaitreTouche(p, hz))
    expect(jouer(s, 68.2)).toBe(true)
    expect(jouer(s, 64.7)).toBe(true)
    expect(jouer(s, 68.2 + 12)).toBe(true)
    expect(s.fini).toBe(true)
  })

  it('sans le profil, ces mêmes sons ne font pas avancer : c’est bien lui qui reconnaît', () => {
    const s = new Suivi([67, 64, 67])
    expect(jouer(s, 68.2)).toBe(false)
    expect(jouer(s, 64.7)).toBe(false)
    expect(s.position).toBe(0)
  })

  it('avec le profil, la note juste que le jouet ne fait pas n’avance pas, ni un son inconnu', () => {
    const p = profil(JOUET)
    const s = new Suivi([67, 64], undefined, false, (hz) => reconnaitreTouche(p, hz))
    expect(jouer(s, 67)).toBe(false)
    expect(jouer(s, 66.0)).toBe(false) // la touche Fa du jouet
    expect(s.position).toBe(0)
  })

  it('note répétée sur le jouet : il faut une nouvelle attaque', () => {
    const p = profil(JOUET)
    const s = new Suivi([60, 60], undefined, false, (hz) => reconnaitreTouche(p, hz))
    expect(s.entendre(frequence(61), 0.3)).toBe(true)
    expect(s.entendre(frequence(61), 0.25)).toBe(false)
    expect(s.entendre(null, 0)).toBe(false)
    expect(s.entendre(frequence(61), 0.3)).toBe(true)
  })
})
