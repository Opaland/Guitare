import type { Page } from '@playwright/test'
import { expect, test } from './banc'
import { choisirLesGommettes } from './gommettes'

/** Lot 32 : ce que fait un vrai doigt, que `click()` ne montre pas. */

async function centre(page: Page, nom: string): Promise<{ x: number; y: number }> {
  const boite = (await page.getByRole('group', { name: 'Le clavier à l\'écran' }).getByRole('button', { name: nom }).boundingBox())!
  return { x: boite.x + boite.width / 2, y: boite.y + boite.height / 2 }
}

test.describe('au doigt', () => {
  test.use({ hasTouch: true })
  test.beforeEach(choisirLesGommettes)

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

test.describe('glisser le doigt', () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 640 } })
  // Le glissé d'un vrai doigt passe par le protocole de Chrome.
  test.skip(({ browserName }) => browserName !== 'chromium', 'glissé tactile : Chrome seulement')

  async function glisser(page: Page, x: number, y: number): Promise<number> {
    await page.evaluate(() => window.scrollTo(0, 0))
    const cdp = await page.context().newCDPSession(page)
    const point = (dy: number) => ({ touchPoints: [{ x, y: y - dy }] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', ...point(0) })
    for (let dy = 10; dy <= 100; dy += 10) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', ...point(dy) })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await cdp.detach()
    await page.waitForTimeout(500)
    return page.evaluate(() => window.scrollY)
  }

  for (const [route, instrument] of [['morceaux/coucou', '.clavier button'], ['morceaux/petit-train', '.manche button'], ['oreille/echo', '.clavier button'], ['accords', '.clavier button']] as const) {
    test(`${route} : glisser depuis l’instrument ne fait pas défiler, le reste de la page si (#105)`, async ({ page }) => {
      await page.goto(`./#/${route}`)
      const touche = page.locator(instrument).first()
      await expect(touche).toBeInViewport()
      const boite = (await touche.boundingBox())!
      expect(await glisser(page, boite.x + boite.width / 2, boite.y + boite.height / 2), 'depuis l’instrument').toBe(0)
      const titre = (await page.getByRole('heading', { level: 1 }).boundingBox())!
      expect(await glisser(page, titre.x + titre.width / 2, titre.y + titre.height / 2 + 110), 'ailleurs').toBeGreaterThan(0)
    })
  }
})

test('essai en famille : un double toucher sur « Recommencer l’essai » n’efface rien (#107)', async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() => localStorage.setItem('doremi.essai', JSON.stringify({ cordes: [{ hz: null }], champs: { longueur: '48' }, reponses: {} })))
  await page.goto('./#/parents/essai')
  const rendu = page.getByTestId('compte-rendu')
  await expect(rendu).toContainText('48 cm')
  const bouton = page.getByRole('button', { name: 'Recommencer l\'essai' })
  await bouton.scrollIntoViewIfNeeded()
  const boite = (await bouton.boundingBox())!
  const x = boite.x + boite.width / 2
  const y = boite.y + boite.height / 2
  await page.mouse.click(x, y)
  await page.waitForTimeout(150)
  await page.mouse.click(x, y)
  await expect(rendu).toContainText('48 cm')
  // La question reste posée, et le parent qui le veut efface.
  await page.getByRole('button', { name: 'Oui, tout effacer' }).click()
  await expect(rendu).not.toContainText('48 cm')
})
