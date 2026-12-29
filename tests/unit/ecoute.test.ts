import { describe, expect, it } from 'vitest'
import { aReprendre, contexteFige, DELAI_DE_MISE_EN_ROUTE, dureeMuette, MUET_TROP_LONGTEMPS } from '../../src/core/ecoute'

describe('surveillance du contexte audio', () => {
  it('un contexte qui avance n’est jamais dit figé', () => {
    expect(contexteFige({ ecoule: 10_000, tempsAuDepart: 3, temps: 3.01 })).toBe(false)
  })

  it('on laisse au contexte le temps de se mettre en route', () => {
    expect(contexteFige({ ecoule: DELAI_DE_MISE_EN_ROUTE - 1, tempsAuDepart: 0, temps: 0 })).toBe(false)
  })

  it('passé le délai, un contexte qui n’a pas avancé est figé', () => {
    expect(contexteFige({ ecoule: DELAI_DE_MISE_EN_ROUTE, tempsAuDepart: 12.5, temps: 12.5 })).toBe(true)
    expect(contexteFige({ ecoule: DELAI_DE_MISE_EN_ROUTE + 500, tempsAuDepart: 0, temps: 0 })).toBe(true)
  })

  it('en cours d’écoute aussi : mesuré depuis le dernier progrès, un contexte qui s’arrête est figé', () => {
    expect(contexteFige({ ecoule: 300, tempsAuDepart: 42, temps: 42 })).toBe(false)
    expect(contexteFige({ ecoule: DELAI_DE_MISE_EN_ROUTE, tempsAuDepart: 42, temps: 42 })).toBe(true)
  })

  it('une horloge qui recule (contexte recréé par le téléphone) ne vaut pas un progrès', () => {
    expect(contexteFige({ ecoule: DELAI_DE_MISE_EN_ROUTE, tempsAuDepart: 42, temps: 0 })).toBe(true)
  })

  it('le délai laisse le temps de pincer une corde, sans faire attendre plus de cinq secondes', () => {
    expect(DELAI_DE_MISE_EN_ROUTE).toBeGreaterThanOrEqual(2000)
    expect(DELAI_DE_MISE_EN_ROUTE).toBeLessThanOrEqual(5000)
  })

  it('on reprend un contexte en pause ou interrompu (iPhone), pas un contexte qui tourne ni un contexte fermé', () => {
    expect(aReprendre('suspended')).toBe(true)
    expect(aReprendre('interrupted')).toBe(true)
    expect(aReprendre('running')).toBe(false)
    expect(aReprendre('closed')).toBe(false)
    // Un état que le navigateur inventerait demain : tout ce qui ne tourne pas se reprend.
    expect(aReprendre('autre' as AudioContextState)).toBe(true)
  })
})

describe('piste rendue muette par l’appareil (#150)', () => {
  /** Des trames toutes les 50 ms pendant cette durée. */
  const muette = (ms: number, depart: number | null = null) => {
    let duree = depart
    for (let t = 0; t <= ms; t += 50) duree = dureeMuette(duree, 50)
    return duree!
  }

  it('un à-coup de moins de deux secondes ne dit rien ; deux secondes, si', () => {
    expect(muette(1900)).toBeLessThan(MUET_TROP_LONGTEMPS)
    expect(muette(2000)).toBeGreaterThanOrEqual(MUET_TROP_LONGTEMPS)
  })

  it('l’écran gelé dix secondes ne compte pas pour dix secondes de silence', () => {
    expect(dureeMuette(null, 10_000)).toBe(0)
    expect(dureeMuette(muette(500), 10_000)).toBeLessThan(1000)
  })
})
