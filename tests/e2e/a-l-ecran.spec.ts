import type { Page } from '@playwright/test'
import { expect, test, vraieGuitare } from './banc'
import { fauxMicro } from './faux-micro'

/** Lot 32 (#104) : à son apparition, un résultat ou le bouton attendu est à l'écran. */

const TAILLES = [
  { quand: 'téléphone couché', largeur: 640, hauteur: 360, texte: 100 },
  { quand: 'texte à 200 %', largeur: 360, hauteur: 640, texte: 200 },
]

async function ouvrir(page: Page, route: string, t: (typeof TAILLES)[number]): Promise<void> {
  await page.setViewportSize({ width: t.largeur, height: t.hauteur })
  await page.goto(`./#/${route}`)
  await page.locator('h1').waitFor()
  await page.addStyleTag({ content: `html { font-size: ${t.texte}% !important; }` })
}

const aLEcran = { ratio: 0.98 }

for (const t of TAILLES) {
  // Corde 6 : sa note (Mi, 40), puis très au-dessus.
  for (const [titre, midi] of [['Juste !', 40], ['Stop !', 44]] as const) {
    test(`${t.quand} : « ${titre} » est à l’écran à l’accordeur`, async ({ page }) => {
      await vraieGuitare(page)
      await fauxMicro(page, [{ midi, debut: 0.8 }])
      await ouvrir(page, 'guitare', t)
      await page.getByRole('button', { name: 'Écouter la guitare' }).click()
      await expect(page.locator('.verdict-titre')).toHaveText(titre)
      await expect(page.locator('.verdict-titre')).toBeInViewport(aLEcran)
    })
  }

  test(`${t.quand} : « C’est noté, à demain ! » est à l’écran`, async ({ page }) => {
    await ouvrir(page, 'parents', t)
    await page.getByRole('button', { name: 'C\'est fait pour aujourd\'hui' }).click()
    await expect(page.getByRole('heading', { name: /C'est noté/ })).toBeInViewport(aLEcran)
  })

  test(`${t.quand} : à la fin d’un morceau, les deux boutons sont à l’écran`, async ({ page }) => {
    await ouvrir(page, 'morceaux/coucou', t)
    for (let i = 0; i < 7; i++) await page.locator('.touche.en-avant').click()
    await expect(page.getByRole('heading', { name: 'Bravo !' })).toBeInViewport(aLEcran)
    await expect(page.getByRole('button', { name: 'Encore !' })).toBeInViewport(aLEcran)
    await expect(page.getByRole('link', { name: 'Le suivant' })).toBeInViewport(aLEcran)
  })

  test(`${t.quand} : le bilan du clavier est à l’écran`, async ({ page }) => {
    test.slow()
    await fauxMicro(page, [60, 62, 64, 65, 67, 69, 71].map((midi, i) => ({ midi, debut: 0.3 + i * 1.3, duree: 0.9 })))
    await ouvrir(page, 'piano/controle', t)
    await page.getByRole('button', { name: 'Écouter le clavier' }).click()
    await expect(page.getByTestId('bilan')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('bilan').getByRole('heading')).toBeInViewport(aLEcran)
  })
}
