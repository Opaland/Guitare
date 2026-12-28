import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ALLURE } from '../../src/core/allure'

/** Contraste WCAG entre deux couleurs #rrggbb. */
function contraste(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!
  }
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x! + 0.05) / (y! + 0.05)
}

describe('les dessins de guitare : les couleurs de celle de la famille, lisibles', () => {
  it('sur le manche bleu : les cordes, l’anneau blanc des gommettes et le rappel se voient (3 : 1)', () => {
    for (const c of [ALLURE.corde, ALLURE.anneau, ALLURE.rappel]) expect(contraste(c, ALLURE.manche), c).toBeGreaterThanOrEqual(3)
  })

  it('sur la tête verte et le bois clair : les repères à l’encre se lisent (4,5 : 1)', () => {
    for (const fond of [ALLURE.tete, ALLURE.bois]) expect(contraste(ALLURE.encre, fond), fond).toBeGreaterThanOrEqual(4.5)
  })

  it('la feuille de style reprend exactement ces couleurs', () => {
    const css = readFileSync('src/styles.css', 'utf8')
    for (const nom of ['manche', 'frette', 'corde', 'rappel', 'anneau'] as const) expect(css, nom).toContain(`--jouet-${nom}: ${ALLURE[nom]};`)
  })
})
