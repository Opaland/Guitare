import { describe, expect, it } from 'vitest'
import { accord, ACCORDS, barre, clavierDecale, consigneEnfant, DEBUT_DE_RONDE, doigts, notesDuDoigte, notesTheoriques, RETARD_TOLERE, RONDE, TEMPS, toucherLaRonde, type Accord, type PartieDeRonde } from '../../src/core/accords'
import { estTouchNoire, frequence, nom, rang } from '../../src/core/notes'

const rangs = (midis: readonly number[]) => [...new Set(midis.map(rang))].sort((a, b) => a - b)

describe('les accords magiques', () => {
  it('la ronde est Do, Sol, La mineur, Fa : degrés I, V, vi, IV de Do majeur', () => {
    expect(RONDE.map((id) => accord(id).nomComplet)).toEqual(['Do majeur', 'Sol majeur', 'La mineur', 'Fa majeur'])
    expect(RONDE.map((id) => rang(accord(id).fondamentale))).toEqual([0, 7, 9, 5])
    expect(RONDE.map((id) => accord(id).mineur)).toEqual([false, false, true, false])
  })

  it('chaque accord a bien ses trois notes : Do-Mi-Sol, Sol-Si-Ré, La-Do-Mi, Fa-La-Do, Mi-Sol-Si', () => {
    const attendu = { do: 'Do Mi Sol', sol: 'Sol Si Ré', lam: 'La Do Mi', fa: 'Fa La Do', mim: 'Mi Sol Si' }
    for (const a of ACCORDS) {
      expect(notesTheoriques(a).map((r) => nom(r)).join(' '), a.id).toBe(attendu[a.id])
    }
  })

  it('au clavier : exactement les trois notes de l’accord, touches blanches entre le Do du milieu et le Si', () => {
    for (const a of ACCORDS) {
      expect(rangs(a.clavier), a.id).toEqual(rangs(notesTheoriques(a)))
      for (const m of a.clavier) {
        expect(estTouchNoire(m), a.id).toBe(false)
        expect(m).toBeGreaterThanOrEqual(60)
        expect(m).toBeLessThanOrEqual(71)
      }
    }
  })

  it('à la guitare, version complète : les trois notes de l’accord et aucune autre', () => {
    for (const a of ACCORDS) expect(rangs(notesDuDoigte(a.guitare.complet)), a.id).toEqual(rangs(notesTheoriques(a)))
  })

  it('à la guitare, version complète : la note la plus grave est la fondamentale', () => {
    for (const a of ACCORDS) expect(rang(notesDuDoigte(a.guitare.complet)[0]!), a.id).toBe(rang(a.fondamentale))
  })

  it('version enfant : seulement les trois cordes fines, que des notes de l’accord, dont la fondamentale', () => {
    for (const a of ACCORDS) {
      const d = a.guitare.facile
      expect(d.slice(0, 3), a.id).toEqual([-1, -1, -1])
      const notes = notesDuDoigte(d)
      expect(notes).toHaveLength(3)
      for (const n of notes) expect(notesTheoriques(a), a.id).toContain(rang(n))
      expect(notes.map(rang), a.id).toContain(rang(a.fondamentale))
    }
  })

  it('version enfant : aucune case au-delà de la troisième, et la difficulté est dite', () => {
    for (const a of ACCORDS) expect(Math.max(...a.guitare.facile), a.id).toBeLessThanOrEqual(3)
    expect(doigts(accord('mim').guitare.facile)).toBe(0)
    expect(doigts(accord('do').guitare.facile)).toBe(1)
    expect(doigts(accord('sol').guitare.facile)).toBe(1)
    expect(doigts(accord('lam').guitare.facile)).toBe(2)
    expect(accord('mim').conseil).toMatch(/sans aucun doigt/)
    expect(accord('lam').conseil).toMatch(/trop tôt/)
    expect(accord('fa').conseil).toMatch(/plus tard/)
  })

  it('seul le Fa a un barré : deux cordes voisines à la première case', () => {
    expect(barre(accord('fa').guitare.complet)).toEqual([4, 5])
    expect(barre(accord('fa').guitare.facile)).toEqual([4, 5])
    for (const id of ['do', 'sol', 'lam', 'mim'] as const) {
      expect(barre(accord(id).guitare.complet), id).toEqual([])
      expect(barre(accord(id).guitare.facile), id).toEqual([])
    }
  })

  it('compte un barré pour un seul doigt', () => {
    expect(doigts(accord('fa').guitare.complet)).toBe(3)
    expect(doigts(accord('do').guitare.complet)).toBe(3)
    expect(doigts(accord('mim').guitare.complet)).toBe(2)
  })

  it('version enfant à la guitare : un doigt se tente, deux doigts sont pour la main du parent (revue globale, Cl1)', () => {
    for (const a of ACCORDS) {
      const n = doigts(a.guitare.facile)
      const texte = consigneEnfant(a)
      expect(texte, a.id).toMatch(/^Il gratte seulement les trois cordes fines/)
      expect(texte, a.id).not.toMatch(/avec (un|deux|trois) doigts?/)
      if (n === 0) expect(texte, a.id).toMatch(/sans l’autre main/)
      else if (n === 1) expect(texte, a.id).toMatch(/il essaie, sinon vous le posez/)
      else {
        expect(texte, a.id).toMatch(/c’est vous qui les posez/)
        expect(a.conseil, a.id).toMatch(/[Cc]’est vous qui les posez/)
        expect(a.conseil, a.id).not.toMatch(/Version enfant/)
      }
    }
    expect(ACCORDS.filter((a) => doigts(a.guitare.facile) >= 2).map((a) => a.id).sort()).toEqual(['fa', 'lam'])
  })
})

describe('« Pourquoi magiques ? » (lot 53)', () => {
  it('la touche de l’enfant fait partie de l’accord que joue l’écran', () => {
    for (const a of ACCORDS) expect(a.clavier, a.nomComplet).toContain(a.fondamentale)
  })
})

describe('toucher la ronde (#141)', () => {
  const pile = (id: Accord['id'], passage = RONDE.indexOf(id)) => ({ id, precedent: null, depuis: 2000, passage })
  const jouer = (touches: [Accord['id'], number][], depart: PartieDeRonde = DEBUT_DE_RONDE) =>
    touches.reduce(
      ({ partie, passage }, [id, midi]) => {
        // La ronde avance jusqu'au prochain passage de cet accord ; le même accord deux fois de suite : on n'a pas bougé.
        passage += (RONDE.indexOf(id) - (passage % RONDE.length) + RONDE.length) % RONDE.length
        return { partie: toucherLaRonde(partie, midi, pile(id, passage)).partie, passage }
      },
      { partie: depart, passage: Math.max(depart.dernier, 0) },
    ).partie

  it('la bonne touche est la note du chef de l’accord en cours, et elle seule', () => {
    for (const id of RONDE) {
      for (const midi of [60, 62, 64, 65, 67, 69, 71]) expect(toucherLaRonde(DEBUT_DE_RONDE, midi, pile(id)).bonne, `${id}, ${nom(midi)}`).toBe(midi === accord(id).fondamentale)
    }
  })

  it('une autre touche ne retire rien', () => {
    const enCours = jouer([['do', 60], ['sol', 67]])
    expect(toucherLaRonde(enCours, 62, pile('lam')).partie).toBe(enCours)
  })

  it('un tour : les quatre touches du chef trouvées, chacune sous son accord, donnent une étoile, puis on recommence', () => {
    const presque = jouer([['do', 60], ['sol', 67], ['lam', 69]])
    expect(presque.etoiles).toBe(0)
    const tour = jouer([['fa', 65]], presque)
    expect(tour).toMatchObject({ trouves: [], etoiles: 1 })
    expect(jouer([['do', 60], ['sol', 67], ['lam', 69], ['fa', 65]], tour).etoiles).toBe(2)
  })

  it('la même touche dix fois ne vaut pas un tour ; un accord manqué se rattrape au tour suivant', () => {
    expect(jouer(Array.from({ length: 10 }, () => ['do', 60])).etoiles).toBe(0)
    expect(jouer([['do', 60], ['lam', 69], ['fa', 65], ['do', 60], ['sol', 67]]).etoiles).toBe(1)
  })

  it('un temps de retard est pardonné, pas davantage ; et l’accord en cours compte dès sa première seconde', () => {
    expect(RETARD_TOLERE).toBe(TEMPS * 1000)
    const retard = (depuis: number) => toucherLaRonde(DEBUT_DE_RONDE, 60, { id: 'sol', precedent: 'do', depuis, passage: 1 })
    expect(retard(RETARD_TOLERE)).toMatchObject({ bonne: true, partie: { trouves: ['do'], etoiles: 0 } })
    expect(retard(RETARD_TOLERE + 1).bonne).toBe(false)
    expect(toucherLaRonde(DEBUT_DE_RONDE, 67, { id: 'sol', precedent: 'do', depuis: 0, passage: 1 }).partie.trouves).toEqual(['sol'])
    // Au premier accord, il n'y a pas d'accord d'avant.
    expect(toucherLaRonde(DEBUT_DE_RONDE, 65, { id: 'do', precedent: null, depuis: 0, passage: 0 }).bonne).toBe(false)
  })
})

describe('une étoile par tour, jamais plus (#141, revue)', () => {
  /** Joue des tours entiers, `fois` touchers par accord ; `retard` : après le passage à l'accord suivant. */
  const tours = (combien: number, fois: number, retard = false) => {
    let p = DEBUT_DE_RONDE
    for (let n = 0; n < combien * RONDE.length; n++) {
      const id = RONDE[n % RONDE.length]!
      for (let f = 0; f < fois; f++) {
        const moment = retard ? { id: RONDE[(n + 1) % RONDE.length]!, precedent: id, depuis: 300, passage: n + 1 } : { id, precedent: null, depuis: 1000, passage: n }
        const suite = toucherLaRonde(p, accord(id).fondamentale, moment)
        expect(suite.bonne, 'retouchée, elle se fête toujours').toBe(true)
        p = suite.partie
      }
    }
    return p.etoiles
  }

  it('deux ou trois touchers sous chaque accord, à l’heure ou en retard : quatre tours, quatre étoiles', () => {
    for (const fois of [1, 2, 3]) for (const retard of [false, true]) expect(tours(4, fois, retard), `${fois} touchers, retard : ${retard}`).toBe(4)
  })

  it('l’accord d’avant l’étoile, retouché en retard, ne compte pas non plus pour le tour suivant', () => {
    let p = DEBUT_DE_RONDE
    const sous = (n: number, midi: number, depuis = 1000) => { p = toucherLaRonde(p, midi, { id: RONDE[n % 4]!, precedent: n === 0 ? null : RONDE[(n - 1) % 4]!, depuis, passage: n }).partie }
    // Le premier Do est manqué ; il se rattrape au passage 4, où l'étoile arrive.
    sous(1, 67); sous(2, 69); sous(3, 65); sous(4, 60, 200)
    expect(p.etoiles).toBe(1)
    sous(4, 65, 400)
    expect(p.trouves).toEqual([])
    // L'étoile donnée par un Fa en retard, après le Do du même passage : ce Do-là a déjà servi.
    p = DEBUT_DE_RONDE
    sous(1, 67); sous(2, 69); sous(4, 60, 200); sous(4, 65, 400)
    expect(p.etoiles).toBe(1)
    sous(4, 60)
    expect(p.trouves).toEqual([])
  })

  it('un accord manqué juste après l’étoile se rattrape au tour suivant', () => {
    let p = DEBUT_DE_RONDE
    for (const n of [0, 1, 2, 3, 7, 8, 9, 10]) p = toucherLaRonde(p, accord(RONDE[n % 4]!).fondamentale, { id: RONDE[n % 4]!, precedent: null, depuis: 1000, passage: n }).partie
    expect(p.etoiles).toBe(2)
  })
})

describe('un clavier appris à côté de la ronde (#139)', () => {
  const clavier = (cents: number | number[], la?: number) => ({ hz: [60, 62, 64, 65, 67, 69, 71].map((m, i) => frequence(m, la) * 2 ** ((typeof cents === 'number' ? cents : cents[i]!) / 1200)) })

  it('juste, il s’accorde à l’écran ; à une autre octave aussi', () => {
    expect(clavierDecale(null)).toBe(false)
    expect(clavierDecale(clavier(0))).toBe(false)
    expect(clavierDecale(clavier(1200))).toBe(false)
    expect(clavierDecale(clavier(25))).toBe(false)
  })

  it('décalé en entier, ou d’une seule touche, il ne s’accorde plus', () => {
    expect(clavierDecale(clavier(200))).toBe(true)
    expect(clavierDecale(clavier(-100))).toBe(true)
    expect(clavierDecale(clavier([0, 0, 0, 0, 0, 0, -40]))).toBe(true)
  })

  it('comparé à ce que l’écran joue : le diapason réglé compte', () => {
    expect(clavierDecale(clavier(0, 450), 450)).toBe(false)
    expect(clavierDecale(clavier(0, 450))).toBe(true)
  })
})
