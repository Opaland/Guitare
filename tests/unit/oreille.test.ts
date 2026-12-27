import { describe, expect, it } from 'vitest'
import { estTouchNoire, frequence } from '../../src/core/notes'
import { apresReponse, DEBUT, longueurEcho, NIVEAUX, question, SERIE_POUR_MONTER, raccourcir, suiteEcho, toucherEcho, TOUCHES_ECHO, type Voix } from '../../src/core/oreille'

/** Un hasard qui se rejoue (suite de Lehmer). */
function hasardFixe(graine: number) {
  let x = graine
  return () => (x = (x * 48271) % 2147483647) / 2147483647
}

describe('grave ou aigu : l’ours et l’oiseau', () => {
  it('à chaque niveau, l’ours est bien en dessous de l’oiseau — et de moins en moins loin', () => {
    const ecarts = NIVEAUX.map((n) => Math.min(...n.aigus) - Math.max(...n.graves))
    // Jamais moins d'une octave entre la plus haute note grave et la plus basse note aiguë.
    for (const e of ecarts) expect(e).toBeGreaterThanOrEqual(12)
    expect(ecarts).toEqual([34, 24, 13])
    expect([...ecarts].sort((a, b) => b - a)).toEqual(ecarts)
  })

  it('que des touches blanches, qu’un téléphone sait faire entendre (110 Hz à 1400 Hz)', () => {
    for (const n of NIVEAUX) {
      for (const m of [...n.graves, ...n.aigus]) {
        expect(estTouchNoire(m), `${m}`).toBe(false)
        expect(frequence(m), `${m}`).toBeGreaterThanOrEqual(109.9)
        expect(frequence(m), `${m}`).toBeLessThanOrEqual(1400)
      }
    }
  })

  it('la question tirée appartient au niveau, et sa réponse dit vrai', () => {
    for (let niveau = 0; niveau < NIVEAUX.length; niveau++) {
      const h = hasardFixe(7 + niveau)
      for (let i = 0; i < 200; i++) {
        const q = question(niveau, h)
        expect(NIVEAUX[niveau]![q.reponse === 'grave' ? 'graves' : 'aigus']).toContain(q.midi)
      }
    }
  })

  it('les deux animaux sortent, et jamais trois fois de suite le même', () => {
    const h = hasardFixe(42)
    const tirees: Voix[] = []
    for (let i = 0; i < 300; i++) tirees.push(question(0, h, tirees).reponse)
    expect(tirees.filter((v) => v === 'grave').length).toBeGreaterThan(100)
    expect(tirees.filter((v) => v === 'aigu').length).toBeGreaterThan(100)
    for (let i = 2; i < tirees.length; i++) expect(tirees[i] === tirees[i - 1] && tirees[i] === tirees[i - 2], `tirage ${i}`).toBe(false)
    // Même avec un hasard qui s'entête.
    expect(question(0, () => 0, ['grave', 'grave']).reponse).toBe('aigu')
    expect(question(0, () => 0.99, ['aigu', 'aigu']).reponse).toBe('grave')
  })

  it('un niveau hors bornes retombe sur le premier ou le dernier', () => {
    expect(NIVEAUX[0]!.graves).toContain(question(-3, () => 0).midi)
    expect(NIVEAUX[2]!.aigus).toContain(question(99, () => 0.99).midi)
  })

  it('trois bonnes réponses de suite rapprochent les voix ; une erreur ne retire rien', () => {
    expect(SERIE_POUR_MONTER).toBe(3)
    let p = DEBUT
    p = apresReponse(p, true)
    p = apresReponse(p, true)
    expect(p).toEqual({ niveau: 0, serie: 2, etoiles: 2 })
    // Une erreur : la série repart, les étoiles et le niveau restent.
    p = apresReponse(p, false)
    expect(p).toEqual({ niveau: 0, serie: 0, etoiles: 2 })
    for (let i = 0; i < 3; i++) p = apresReponse(p, true)
    expect(p).toEqual({ niveau: 1, serie: 0, etoiles: 5 })
    for (let i = 0; i < 3; i++) p = apresReponse(p, true)
    expect(p.niveau).toBe(2)
    // Une erreur, même plus haut, ne fait pas redescendre.
    expect(apresReponse(p, false)).toEqual({ ...p, serie: 0 })
    // Au dernier niveau, on y reste — et les étoiles continuent.
    for (let i = 0; i < 7; i++) p = apresReponse(p, true)
    expect(p.niveau).toBe(2)
    expect(p.etoiles).toBe(15)
  })
})

describe('l’écho', () => {
  it('trois touches : Do, Mi, Sol, l’accord de Do (tierce majeure puis tierce mineure)', () => {
    expect(TOUCHES_ECHO).toEqual([60, 64, 67])
    expect(TOUCHES_ECHO[1] - TOUCHES_ECHO[0]).toBe(4)
    expect(TOUCHES_ECHO[2] - TOUCHES_ECHO[1]).toBe(3)
  })

  it('la suite s’allonge doucement : 1, 2, 2, 3, 3, puis 4 notes au plus', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 20].map(longueurEcho)).toEqual([1, 2, 2, 3, 3, 4, 4, 4])
    expect(longueurEcho(0)).toBe(1)
  })

  it('la suite tirée a la bonne longueur et ne sort pas des trois touches', () => {
    const h = hasardFixe(3)
    const vues = new Set<number>()
    for (let manche = 1; manche <= 40; manche++) {
      const s = suiteEcho(manche, h)
      expect(s).toHaveLength(longueurEcho(manche))
      for (const m of s) {
        expect(TOUCHES_ECHO).toContain(m)
        vues.add(m)
      }
    }
    expect(vues.size).toBe(3)
  })

  it('rejouer : bonne, bonne, finie ; une autre touche est fausse ; le Do d’en haut vaut le Do', () => {
    const suite = [67, 64, 60]
    expect(toucherEcho(suite, 0, 67)).toBe('bonne')
    expect(toucherEcho(suite, 1, 64)).toBe('bonne')
    expect(toucherEcho(suite, 2, 60)).toBe('finie')
    expect(toucherEcho(suite, 2, 72)).toBe('finie')
    expect(toucherEcho(suite, 0, 64)).toBe('fausse')
    expect(toucherEcho(suite, 1, 65)).toBe('fausse')
    expect(toucherEcho(suite, 3, 60)).toBe('fausse')
    expect(toucherEcho([64], 0, 64)).toBe('finie')
  })
})

describe('un enfant qui cale (revue du lot 12, Claire)', () => {
  it('la suite perd sa dernière note, jamais la première', () => {
    expect(raccourcir([60, 64, 67])).toEqual([60, 64])
    expect(raccourcir([60])).toEqual([60])
  })
})
