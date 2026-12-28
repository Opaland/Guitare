import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { lireJournal } from '../../src/core/journal'

const ci = readFileSync('.github/workflows/ci.yml', 'utf8')
const job = ci.slice(ci.indexOf('\n  etiquette:'))

const lancer = (...args: string[]) => execFileSync('node', ['scripts/notes-de-version.mjs', ...args], { encoding: 'utf8' }).trim().split('\n')
function fichier(contenu: string): string {
  const f = join(mkdtempSync(join(tmpdir(), 'notes-')), 'f')
  writeFileSync(f, contenu)
  return f
}

describe('la page d’une release', () => {
  const derniere = lireJournal(readFileSync('CHANGELOG.md', 'utf8'))[0]!

  it('commence par la version, puis les points que l’application montre', () => {
    const [version, ...page] = lancer()
    expect(version).toBe(derniere.version)
    expect(page).toEqual(["## L'essentiel", '', ...derniere.lignes.map((l) => `- ${l}`)])
  })

  it('range les tickets par type, et le moteur à part', () => {
    const tickets = [
      { number: 1, title: 'Une chanson de plus', labels: ['enhancement'] },
      { number: 2, title: 'Le bravo disparaît', labels: ['bug', 'bloquant'] },
      { number: 3, title: 'Le micro reste ouvert', labels: ['bug', 'moteur'] },
      { number: 4, title: 'Sans étiquette', labels: [] },
    ]
    const page = lancer(fichier(tickets.map((t) => JSON.stringify(t)).join('\n'))).join('\n')
    expect(page.split('\n## ').slice(2)).toEqual([
      'Nouveautés\n\n- Une chanson de plus (#1)\n',
      'Corrections\n\n- Le bravo disparaît (#2)\n',
      'Autres\n\n- Sans étiquette (#4)\n',
      'Moteur (son, micro, tests, publication)\n\n- Le micro reste ouvert (#3)',
    ])
  })

  it('trouve les tickets que la PR ferme, sans doublon', () => {
    expect(lancer('--numeros', fichier('Closes #97, closes #98.\nFerme #99 ; fixes #97. Voir #45.'))).toEqual(['97', '98', '99'])
  })

  it('n’est posée que depuis main, après la page publiée et Safari', () => {
    expect(job).toContain('needs: [page-publiee, webkit]')
    expect(job).toContain("github.ref == 'refs/heads/main'")
    expect(job).toContain('scripts/notes-de-version.mjs --numeros')
  })
})
