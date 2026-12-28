import { expect, test } from './banc'
import { PALETTE } from '../../src/core/notes'

/** Lot 38 : le style de la direction A, et les mots entiers en gros caractères (audit du lot 37). */

const rgb = (hex: string): string => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`

for (const largeur of [360, 390]) {
  test(`morceaux à 200 %, ${largeur} px : aucun titre n’est coupé au milieu d’un mot`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 844 })
    await page.goto('./#/morceaux')
    await page.locator('.carte-morceau').first().waitFor()
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
    const coupes = await page.locator('.carte-morceau strong').evaluateAll((titres) =>
      titres.flatMap((titre) => {
        const texte = titre.firstChild as Text
        // Un trait d’union est une coupure permise ; une espace aussi.
        return [...texte.data.matchAll(/[^\s-]+/g)].flatMap((mot) => {
          const plage = document.createRange()
          plage.setStart(texte, mot.index)
          plage.setEnd(texte, mot.index + mot[0].length)
          return plage.getClientRects().length > 1 ? [mot[0]] : []
        })
      }),
    )
    expect(coupes).toEqual([])
  })
}

test('accueil : aucune tuile ne prend la couleur d’une note', async ({ page }) => {
  await page.goto('./')
  const fonds = await page.locator('.tuile, .outil').evaluateAll((l) => l.map((e) => getComputedStyle(e).backgroundColor))
  expect(fonds).toHaveLength(6)
  const notes = Object.values(PALETTE).map((c) => rgb(c.fond))
  expect(fonds.filter((f) => notes.includes(f))).toEqual([])
})

test('les pages portent le bandeau bleu du jouet, titre et « Retour » lisibles', async ({ page }) => {
  await page.goto('./#/morceaux')
  const entete = page.locator('.entete')
  await expect(entete).toHaveCSS('background-color', rgb('#2f6294'))
  await expect(entete.locator('h1')).toHaveCSS('color', rgb('#ffffff'))
  await expect(entete.locator('.retour')).toHaveCSS('background-color', rgb('#ffffff'))
})
