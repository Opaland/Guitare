import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { MORCEAUX } from '../../src/core/morceaux'

const readme = readFileSync('README.md', 'utf8').replace(/\s+/g, ' ')
const EN_LETTRES: Record<number, string> = { 11: 'onze', 12: 'douze', 13: 'treize', 14: 'quatorze', 15: 'quinze', 16: 'seize', 17: 'dix-sept', 18: 'dix-huit', 19: 'dix-neuf', 20: 'vingt', 21: 'vingt et un', 26: 'vingt-six', 27: 'vingt-sept', 28: 'vingt-huit' }

describe('ce que le README compte', () => {
  it('le nombre de morceaux annoncé est le vrai', () => {
    expect(readme).toContain(`${EN_LETTRES[MORCEAUX.length]} morceaux`)
  })

  it('les endroits où une nouvelle version s’annonce, et ceux où un refus de garder se dit (lot 54)', () => {
    // Tenus par tests/e2e/nouveaute.spec.ts, stockage.spec.ts et lot-54.spec.ts.
    expect(readme).toContain('à l\'accueil, dans « Instruments » et au coin des parents')
    expect(readme).toContain('l\'écran « Bravo ! », la liste des morceaux')
  })

  it('le nombre de chansons avec paroles annoncé est le vrai', () => {
    expect(readme).toContain(`Pour ${EN_LETTRES[MORCEAUX.filter((m) => m.paroles).length]} chansons`)
  })
})
