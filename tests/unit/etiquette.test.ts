import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { lireJournal } from '../../src/core/journal'

const ci = readFileSync('.github/workflows/ci.yml', 'utf8')
const job = ci.slice(ci.indexOf('\n  etiquette:'))

describe('l’étiquette de version posée par la CI', () => {
  it('publie la version et les points que l’application montre', () => {
    const [version, ...points] = execFileSync('node', ['scripts/notes-de-version.mjs'], { encoding: 'utf8' }).trim().split('\n')
    const derniere = lireJournal(readFileSync('CHANGELOG.md', 'utf8'))[0]!
    expect(version).toBe(derniere.version)
    expect(points).toEqual(derniere.lignes.map((l) => `- ${l}`))
  })

  it('seulement depuis main, après la page publiée et Safari', () => {
    expect(job).toContain('needs: [page-publiee, webkit]')
    expect(job).toContain("github.ref == 'refs/heads/main'")
    expect(job).toContain('scripts/notes-de-version.mjs')
  })
})
