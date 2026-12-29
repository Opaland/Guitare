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
  const lire = () => page.locator('.tuile, .outil').evaluateAll((l) => l.map((e) => getComputedStyle(e).backgroundColor))
  await page.locator('.tuile').first().waitFor()
  const fonds = await lire()
  await page.goto('./#/instruments')
  await page.locator('.outil').first().waitFor()
  fonds.push(...(await lire()))
  expect(fonds).toHaveLength(6)
  const notes = Object.values(PALETTE).map((c) => rgb(c.fond))
  expect(fonds.filter((f) => notes.includes(f))).toEqual([])
})

for (const route of ['morceaux', 'morceaux/coucou', 'jouer', 'oreille', 'accords', 'guitare', 'piano', 'parents']) {
  test(`${route} : le bandeau bleu bordé de bois, titre et « Retour » lisibles`, async ({ page }) => {
    await page.goto(`./#/${route}`)
    const entete = page.locator('.entete')
    await expect(entete).toHaveCSS('background-color', rgb('#2f6294'))
    await expect(entete).toHaveCSS('border-bottom-color', rgb('#f2d9b0'))
    await expect(entete.locator('h1')).toHaveCSS('color', rgb('#ffffff'))
    await expect(entete.locator('.retour')).toHaveCSS('background-color', rgb('#ffffff'))
    // La flèche suit la couleur du texte : blanche sur blanc, elle disparaîtrait.
    await expect(entete.locator('.retour')).toHaveCSS('color', rgb('#2f6294'))
  })
}

test('au clavier, le contour de « Retour » est sombre et dans le bouton (revue du lot 38)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 })
  await page.goto('./#/morceaux')
  const retour = page.locator('.retour')
  await retour.waitFor()
  await page.keyboard.press('Tab')
  await expect(retour).toBeFocused()
  await expect(retour).toHaveCSS('outline-color', rgb('#2b2140'))
  await expect(retour).toHaveCSS('outline-offset', '-4px')
})

test('le fond de la page, celui de l’application installée et la barre du téléphone sont les mêmes', async ({ page, request }) => {
  await page.goto('./')
  await expect(page.locator('body')).toHaveCSS('background-color', rgb('#eef4fb'))
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#eef4fb')
  const manifeste = await (await request.get('./manifest.webmanifest')).json()
  expect([manifeste.background_color, manifeste.theme_color]).toEqual(['#eef4fb', '#eef4fb'])
})

test('plus aucune trace de l’ancien violet dans la feuille de style (revue du lot 38)', async ({ page }) => {
  await page.goto('./')
  const regles = await page.evaluate(() => [...document.styleSheets].flatMap((f) => [...f.cssRules].map((r) => r.cssText)).join(' '))
  expect(regles).not.toMatch(/91,? 63,? 214|#5b3fd6/i)
})
