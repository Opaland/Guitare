import { describe, expect, it } from 'vitest'
import { estTouchNoire, frequence } from '../../src/core/notes'
import { apresEcho, apresErreur, apresReponse, DEBUT, DEBUT_ECHO, LONGUEUR_MAX, NIVEAUX, question, SERIE_POUR_MONTER, raccourcir, suiteEcho, toucherEcho, TOUCHES_ECHO, type PartieEcho, type Voix } from '../../src/core/oreille'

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
    // Une erreur ici ou là, sans caler, ne ralentit pas.
    for (const erreurs of [0, 1]) {
      let p = DEBUT_ECHO
      const longueurs = Array.from({ length: 10 }, () => {
        const { longueur } = p
        p = apresEcho(p, longueur, erreurs)
        return longueur
      })
      expect(longueurs).toEqual([1, 2, 2, 3, 3, 4, 4, 4, 4, 4])
    }
  })

  it('la suite tirée a la bonne longueur et ne sort pas des trois touches', () => {
    const h = hasardFixe(3)
    const vues = new Set<number>()
    for (let i = 0; i < 40; i++) {
      const longueur = 1 + (i % LONGUEUR_MAX)
      const s = suiteEcho(longueur, h)
      expect(s).toHaveLength(longueur)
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

  it('après une suite raccourcie, la suivante n’est pas plus longue que celle réussie (#142)', () => {
    for (const cale of [true, false]) {
      for (let longueur = 1; longueur <= LONGUEUR_MAX; longueur++) {
        // Deux, quatre, six erreurs : une, deux, trois notes de moins. À une note, on ne descend plus.
        for (const erreurs of [2, 3, 4, 6]) {
          const reussie = Math.max(1, longueur - Math.floor(erreurs / 2))
          const p = apresEcho({ longueur, reussites: 1, cale }, reussie, erreurs)
          expect(p, `${longueur} notes, ${erreurs} erreurs`).toEqual({ longueur: reussie, reussites: 0, cale: true })
        }
      }
    }
  })

  it('l’erreur se retient dès qu’elle arrive, sans attendre la réussite (#142)', () => {
    expect(apresErreur({ longueur: 4, reussites: 1, cale: false }, 3, 2)).toEqual({ longueur: 3, reussites: 0, cale: true })
    // Déjà calé : une seule erreur fait repartir le compte. Sinon, elle ne coûte rien.
    expect(apresErreur({ longueur: 3, reussites: 2, cale: true }, 3, 1)).toEqual({ longueur: 3, reussites: 0, cale: true })
    expect(apresErreur({ longueur: 3, reussites: 1, cale: false }, 3, 1)).toEqual({ longueur: 3, reussites: 1, cale: false })
  })

  it('elle rallonge après trois réussites de suite du premier coup, pas avant (#142)', () => {
    const jouer = (p: PartieEcho, ...erreurs: number[]) => erreurs.reduce((q, e) => apresEcho(q, q.longueur, e), p)
    const cale = apresEcho({ longueur: 4, reussites: 0, cale: false }, 3, 2)
    expect(jouer(cale, 0, 0).longueur).toBe(3)
    expect(jouer(cale, 0, 0, 0).longueur).toBe(4)
    // Une erreur : le compte repart, sans raccourcir.
    expect(jouer(cale, 0, 0, 1).longueur).toBe(3)
    expect(jouer(cale, 0, 0, 1, 0, 0).longueur).toBe(3)
    expect(jouer(cale, 0, 0, 1, 0, 0, 0).longueur).toBe(4)
    // Une fois rallongée, il ne cale plus : deux réussites, même avec une erreur, et la suite d'après rallonge.
    const remonte = jouer(apresEcho({ longueur: 3, reussites: 0, cale: false }, 2, 2), 0, 0, 0)
    expect(remonte).toEqual({ longueur: 3, reussites: 0, cale: false })
    expect(jouer(remonte, 1, 0).longueur).toBe(4)
    // Même à une seule note.
    const plusBas = apresEcho(DEBUT_ECHO, 1, 2)
    expect(jouer(plusBas, 0, 0).longueur).toBe(1)
    expect(jouer(plusBas, 0, 0, 0).longueur).toBe(2)
  })
})
