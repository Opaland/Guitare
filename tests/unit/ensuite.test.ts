import { describe, expect, it } from 'vitest'
import { effacerEnsuite, ENSUITE, seanceEnsuite } from '../../src/core/ensuite'
import { lignesDifferentes, MORCEAUX, morceau, notesDe } from '../../src/core/morceaux'
import { effacerEtoiles, lireLignes, retenirLigne } from '../../src/core/progres'
import { finirPourAujourdhui, lireDerniere, lireSeancesFaites, marquerSeance, programme, SEANCES } from '../../src/core/seances'

const faux = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
}
const JOURS = Array.from({ length: 40 }, (_, i) => new Date(Date.UTC(2026, 11, 20 + i)).toISOString().slice(0, 10))
const morceauDe = (route: string | undefined) => morceau(route!.split('/')[1]!)!
const CONNUS = { coucou: 3, 'mi-re-do': 1, 'au-clair-de-la-lune': 2, 'petit-train': 1 }
const TOUS = Object.fromEntries(MORCEAUX.map((m) => [m.id, 1]))

describe('après les huit séances (lot 21)', () => {
  it('un air connu, puis une ligne du morceau suivant, puis un jeu : trois étapes qui mènent quelque part', () => {
    for (const j of JOURS) {
      const s = seanceEnsuite(j, CONNUS, {}, faux())
      expect(s.numero).toBe(ENSUITE)
      expect(s.etapes).toHaveLength(3)
      const [connu, neuf, jeu] = s.etapes
      expect(Object.keys(CONNUS)).toContain(morceauDe(connu!.route).id)
      expect(connu!.texte).toContain(morceauDe(connu!.route).titre)
      // Le plus facile de ceux qu'il n'a pas encore finis, une ligne seulement.
      expect(neuf!.route).toBe('morceaux/dodo-lenfant-do/ligne/1')
      expect(neuf!.texte).toMatch(/une seule ligne/i)
      expect(jeu!.route).toMatch(/^(oreille(\/echo|\/tambour)?|jouer)$/)
      for (const e of s.etapes) {
        expect(e.bouton).toBeTruthy()
        expect(e.texte.length, e.texte).toBeLessThanOrEqual(220)
      }
      // Ni guitare à accorder, ni gommettes à coller : rien à préparer, même avec une guitare-jouet.
      expect([...s.materiel.map((c) => c.texte), ...s.etapes.map((e) => e.texte)].join(' ')).not.toMatch(/guitare|accorde/i)
      expect(morceauDe(connu!.route).instrument).toBe('clavier')
    }
  })

  it('change d’un jour à l’autre : jamais le même jeu ni le même air deux jours de suite, et tout y passe', () => {
    const suite = JOURS.map((j) => seanceEnsuite(j, CONNUS, {}, faux()).etapes.map((e) => e.route))
    for (let i = 1; i < suite.length; i++) {
      expect(suite[i]![0], JOURS[i]).not.toBe(suite[i - 1]![0])
      expect(suite[i]![2], JOURS[i]).not.toBe(suite[i - 1]![2])
    }
    expect(new Set(suite.map((s) => s[0])).size).toBe(3)
    expect(new Set(suite.map((s) => s[2])).size).toBe(4)
  })

  it('reste la même toute la journée, même si une étoile arrive entre deux étapes', () => {
    const s = faux()
    const matin = seanceEnsuite('2027-01-10', CONNUS, {}, s)
    expect(seanceEnsuite('2027-01-10', { ...CONNUS, 'dodo-lenfant-do': 1 }, {}, s)).toEqual(matin)
    // Le lendemain, le morceau fini a rejoint les airs connus : on passe au suivant.
    expect(seanceEnsuite('2027-01-11', { ...CONNUS, 'dodo-lenfant-do': 1 }, {}, s).etapes[1]!.route).toBe('morceaux/a-paris-petit-cheval-gris/ligne/1')
  })

  it('aucune étoile : on commence par « Coucou ! » ; toutes : il choisit', () => {
    const [connu, neuf] = seanceEnsuite('2027-01-10', {}, {}, faux()).etapes
    expect(connu!.route).toBe('morceaux/coucou')
    expect(neuf!.route).toBe('morceaux/mi-re-do/ligne/1')
    expect(seanceEnsuite('2027-01-10', TOUS, {}, faux()).etapes[1]).toMatchObject({ route: 'morceaux' })
  })

  it('la famille qui suit la consigne avance : une nouvelle ligne à chaque séance, puis le morceau suivant (revue du lot 21, bloquant)', () => {
    const s = faux()
    const vues = JOURS.map((j) => {
      const route = seanceEnsuite(j, CONNUS, lireLignes(s), s).etapes[1]!.route!
      const [, id, , n] = route.split('/')
      if (id) retenirLigne(morceau(id)!, Number(n), s)
      return route
    })
    // Jamais deux fois la même ligne, tant qu'il reste du neuf.
    const neuves = vues.filter((r) => r !== 'morceaux')
    expect(new Set(neuves).size).toBe(neuves.length)
    expect(vues.slice(0, 7)).toEqual([1, 2].map((n) => `morceaux/dodo-lenfant-do/ligne/${n}`).concat([1, 3, 4].map((n) => `morceaux/a-paris-petit-cheval-gris/ligne/${n}`), [1, 2].map((n) => `morceaux/ah-vous-dirai-je-maman/ligne/${n}`)))
    // Frère Jacques : chaque ligne est écrite deux fois, on ne l'apprend qu'une.
    expect(vues.filter((r) => r.includes('frere-jacques'))).toEqual([1, 3, 5, 7].map((n) => `morceaux/frere-jacques/ligne/${n}`))
    // Un morceau appris ligne à ligne rejoint les airs connus, même sans étoile.
    const airs = new Set(JOURS.map((j) => morceauDe(seanceEnsuite(j, CONNUS, lireLignes(s), faux()).etapes[0]!.route).id))
    expect(airs).toContain('ah-vous-dirai-je-maman')
  })

  it('un morceau commencé ligne à ligne se finit, même si un plus simple passe avant lui (#145)', () => {
    // Famille d'avant le nouvel ordre : deux lignes de « Ah ! vous dirai-je, maman », et « Dodo, l'enfant do » jamais vu.
    const route = (lignes: Record<string, number>) => seanceEnsuite('2027-01-10', CONNUS, lignes, faux()).etapes[1]!.route
    expect(route({ 'ah-vous-dirai-je-maman': 2 })).toBe('morceaux/ah-vous-dirai-je-maman/ligne/3')
    expect(route({ 'ah-vous-dirai-je-maman': 4 })).toBe('morceaux/dodo-lenfant-do/ligne/1')
  })

  it('l’air connu reste court : ni « Vive le vent » ni « J’ai du bon tabac » en entier pour commencer', () => {
    for (const j of JOURS) expect(notesDe(morceauDe(seanceEnsuite(j, TOUS, {}, faux()).etapes[0]!.route)).length, j).toBeLessThanOrEqual(32)
    // Frère Jacques, 32 notes, est le plus long qui passe.
    expect(JOURS.map((j) => seanceEnsuite(j, TOUS, {}, faux()).etapes[0]!.route)).toContain('morceaux/frere-jacques')
    expect(seanceEnsuite('2027-01-10', { 'vive-le-vent': 1 }, {}, faux()).etapes[0]!.route).toBe('morceaux/coucou')
  })

  it('les lignes apprises : on ne recule pas, un souvenir abîmé est ignoré, et la remise à zéro les oublie', () => {
    const s = faux()
    const m = morceau('ah-vous-dirai-je-maman')!
    retenirLigne(m, 2, s)
    retenirLigne(m, 1, s)
    expect(lireLignes(s)).toEqual({ [m.id]: 2 })
    effacerEtoiles(s)
    expect(lireLignes(s)).toEqual({})
    s.setItem('doremi.lignes', '{"coucou":-1,"mi-re-do":"x","frere-jacques":2}')
    expect(lireLignes(s)).toEqual({ 'frere-jacques': 2 })
    s.setItem('doremi.lignes', '{')
    expect(lireLignes(s)).toEqual({})
  })

  it('les lignes différentes d’un morceau se comptent au son et au rythme', () => {
    expect(lignesDifferentes(morceau('coucou')!)).toEqual([1, 3])
    // La fin d'« Au clair de la lune » tient en une note : ce n'est pas une ligne à apprendre.
    expect(lignesDifferentes(morceau('au-clair-de-la-lune')!)).toEqual([1, 2, 3])
    expect(lignesDifferentes(morceau('ode-a-la-joie')!)).toEqual([1, 2, 3, 4, 8])
  })

  it('tant que les huit ne sont pas faites, la séance d’après n’est pas composée', () => {
    let composee = 0
    programme([1, 2, 3], null, '2026-12-28', SEANCES, () => (composee++, SEANCES[0]!))
    expect(composee).toBe(0)
  })

  it('un souvenir abîmé est ignoré ; un stockage qui refuse ne casse rien', () => {
    for (const abime of ['{', 'null', '[1]', '{"jour":"2027-01-10","connu":"inconnu","neuf":"coucou"}', '{"jour":"2027-01-10","connu":"petit-train","neuf":null}', '{"jour":"2027-01-10","connu":"coucou","neuf":{"id":"frere-jacques","ligne":99}}']) {
      const s = faux()
      s.setItem('doremi.ensuite', abime)
      expect(seanceEnsuite('2027-01-10', CONNUS, {}, s), abime).toEqual(seanceEnsuite('2027-01-10', CONNUS, {}, faux()))
    }
    const refuse = { getItem: () => { throw new Error('non') }, setItem: () => { throw new Error('non') }, removeItem: () => { throw new Error('non') } }
    expect(seanceEnsuite('2027-01-10', CONNUS, {}, refuse).etapes).toHaveLength(3)
    expect(() => effacerEnsuite(refuse)).not.toThrow()
  })

  it('le programme la propose chaque jour, et dit « à demain » une fois faite', () => {
    const s = faux()
    for (const x of SEANCES) finirPourAujourdhui(x.numero, '2026-12-27', s)
    const voir = (j: string) => programme(lireSeancesFaites(s), lireDerniere(s), j, SEANCES, () => seanceEnsuite(j, CONNUS, {}, s))
    expect(voir('2026-12-27')).toEqual({ quoi: 'a-demain', prochaine: null })
    expect(voir('2026-12-28')).toMatchObject({ quoi: 'tout-fait', seance: { numero: ENSUITE } })
    expect(finirPourAujourdhui(ENSUITE, '2026-12-28', s)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(lireSeancesFaites(s)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(voir('2026-12-28')).toEqual({ quoi: 'a-demain', prochaine: null })
    // Touché trop tôt : annuler rend la séance du jour, et les huit restent faites.
    expect(marquerSeance(ENSUITE, false, s)).toHaveLength(8)
    expect(voir('2026-12-28')).toMatchObject({ quoi: 'tout-fait', seance: { numero: ENSUITE } })
    expect(voir('2026-12-29')).toMatchObject({ quoi: 'tout-fait', seance: { numero: ENSUITE } })
  })
})

describe('« et vous chantez » (audit du lot 25)', () => {
  it('ne se dit que d’un air dont l’application donne les paroles', () => {
    const etoiles = Object.fromEntries(MORCEAUX.map((m) => [m.id, 1]))
    const dits = new Set<boolean>()
    for (let j = 1; j <= 28; j++) {
      const { texte, route } = seanceEnsuite(`2027-01-${String(j).padStart(2, '0')}`, etoiles, {}, faux()).etapes[0]!
      const m = MORCEAUX.find((x) => `morceaux/${x.id}` === route)!
      expect(/vous chantez/.test(texte), m.titre).toBe(m.paroles !== undefined)
      dits.add(m.paroles !== undefined)
    }
    expect([...dits].sort()).toEqual([false, true])
  })
})
