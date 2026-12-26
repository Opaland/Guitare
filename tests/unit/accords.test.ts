import { describe, expect, it } from 'vitest'
import { accord, ACCORDS, barre, doigts, notesDuDoigte, notesTheoriques, RONDE } from '../../src/core/accords'
import { estTouchNoire, nom, rang } from '../../src/core/notes'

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
})
