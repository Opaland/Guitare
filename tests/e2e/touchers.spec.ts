import type { Page } from '@playwright/test'
import { expect, test } from './banc'

/** Lot 32 : ce que fait un vrai doigt, que `click()` ne montre pas. */

async function centre(page: Page, nom: string): Promise<{ x: number; y: number }> {
  const boite = (await page.getByRole('group', { name: 'Le clavier à l\'écran' }).getByRole('button', { name: nom }).boundingBox())!
  return { x: boite.x + boite.width / 2, y: boite.y + boite.height / 2 }
}

test.describe('au doigt', () => {
  test.use({ hasTouch: true })

  test('téléphone couché : le toucher qui finit le morceau ne touche pas « Encore ! » ni « Le suivant » (#102)', async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 360 })
    await page.goto('./#/morceaux/coucou')
    const touches = ['Sol, bleu', 'Mi, jaune', 'Sol, bleu', 'Mi, jaune', 'Sol, bleu', 'Sol, bleu', 'Mi, jaune']
    for (const nom of touches.slice(0, -1)) {
      const { x, y } = await centre(page, nom)
      await page.touchscreen.tap(x, y)
    }
    // Le bas de la touche : sous le doigt, la fête met aussitôt « Encore ! ».
    const boite = (await page.getByRole('group', { name: 'Le clavier à l\'écran' }).getByRole('button', { name: 'Mi, jaune' }).boundingBox())!
    await page.touchscreen.tap(boite.x + boite.width / 2, boite.y + boite.height - 6)
    await page.waitForTimeout(500)
    await expect(page).toHaveURL(/morceaux\/coucou$/)
    await expect(page.getByTestId('bravo')).toBeVisible()
    // Le toucher suivant, lui, compte.
    await page.getByRole('button', { name: 'Encore !' }).tap()
    await expect(page.getByTestId('bravo')).toHaveCount(0)
  })
})
