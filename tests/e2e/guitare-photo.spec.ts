import { expect, test } from './banc'
import { fauxMicro } from './faux-micro'
import { ALLURE } from '../../src/core/allure'

// Lot 30 : la guitare de la famille est un jouet. C'est le défaut, et les dessins lui ressemblent.
const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`

test('au premier lancement, la guitare ne s’accorde pas : quoi faire est dit, et rien ne demande de tendre', async ({ page }) => {
  await fauxMicro(page, [])
  await page.goto('./#/instruments')
  const outil = page.getByRole('navigation', { name: 'Préparer les instruments' }).getByRole('link', { name: /guitare/i })
  await expect(outil).toContainText('On ne l’accorde pas')
  await outil.click()
  const carte = page.getByTestId('guitare-jouet')
  await expect(carte).toContainText('rien à tourner, rien à tendre')
  await expect(carte).toContainText('Ne touchez pas aux mécaniques')
  await expect(carte.locator('.dessin-guitare')).toBeVisible()
  // Aucune consigne « Tendez » (règle 4), ni micro à ouvrir.
  await expect(page.locator('main')).not.toContainText(/Tendez/)
  await expect(page.getByRole('button', { name: 'Écouter la guitare' })).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  // Le choix « vraie guitare » tient après une réouverture.
  await page.getByRole('button', { name: 'C\'est une vraie guitare : je veux l\'accorder' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Écouter la guitare' })).toBeVisible()
})

test('un appareil qui avait déclaré la guitare-jouet la garde', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('doremi.guitare', 'jouet'))
  await page.goto('./#/guitare')
  await expect(page.getByTestId('guitare-jouet')).toBeVisible()
})

test('les cordes à toucher et le diagramme ont le manche bleu de la guitare de la famille', async ({ page }) => {
  await page.goto('./#/morceaux/petit-train')
  const manche = page.locator('.manche')
  expect(await manche.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe(rgb(ALLURE.manche))
  expect(await page.locator('.manche .fil:not(.en-avant) .fil-trait').first().evaluate((e) => getComputedStyle(e).backgroundColor)).toBe(rgb(ALLURE.corde))
  await page.goto('./#/accords/do/guitare')
  await expect(page.locator('.diagramme .touche-manche')).toHaveAttribute('fill', ALLURE.manche)
  await expect(page.locator('.diagramme .tete')).toHaveAttribute('fill', ALLURE.tete)
})

test('la tuile de la guitare, dans « Instruments », porte le dessin de la guitare de la famille', async ({ page }) => {
  await page.goto('./#/instruments')
  await expect(page.locator('.dessin-guitare').first()).toBeVisible()
})
