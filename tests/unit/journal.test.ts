import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { dateEnFrancais, lireJournal } from '../../src/core/journal'

const journal = lireJournal(readFileSync('CHANGELOG.md', 'utf8'))
const paquet = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }

describe('journal des changements', () => {
  it('chaque version a une date, un titre et au moins une ligne', () => {
    expect(journal.length).toBeGreaterThan(0)
    for (const v of journal) {
      expect(v.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(v.titre.length, v.version).toBeGreaterThan(0)
      expect(v.lignes.length, v.version).toBeGreaterThan(0)
    }
  })

  it('la version la plus récente est en tête, et c’est celle de package.json', () => {
    expect(journal[0]!.version).toBe(paquet.version)
    const dates = journal.map((v) => v.date)
    expect([...dates].sort().reverse()).toEqual(dates)
  })

  it('la dernière version a exactement trois points : ceux de l’étiquette de version', () => {
    expect(journal[0]!.lignes).toHaveLength(3)
  })

  // Le coin des parents tient en quatre écrans de téléphone (replis.spec) : une entrée longue le fait déborder, sur iPhone d'abord.
  it('la dernière version tient en trois lignes courtes', () => {
    for (const l of journal[0]!.lignes) expect(l.length, l).toBeLessThanOrEqual(90)
  })

  it('ne parle pas de code aux parents', () => {
    for (const v of journal) for (const l of v.lignes) expect(l).not.toMatch(/\b(PR|commit|refactor|TypeScript|React|CI)\b/)
  })

  it('écrit les dates en français', () => {
    expect(dateEnFrancais('2026-12-26')).toBe('26 décembre 2026')
    expect(dateEnFrancais('2027-01-01')).toBe('1er janvier 2027')
  })
})
