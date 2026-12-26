import { expect, test } from '@playwright/test'

test('les quatre accords magiques, à l’enfant puis au parent, au clavier puis à la guitare', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: /Accords magiques/ }).click()
  const chef = page.getByTestId('chef')
  await expect(chef).toContainText('Do majeur')
  await expect(chef).toContainText('touche rouge')

  await page.getByRole('button', { name: 'Sol majeur, bleu' }).click()
  await expect(chef).toContainText('Sol majeur')
  await expect(chef.getByRole('img', { name: 'Sol, bleu' })).toBeVisible()

  await page.getByRole('button', { name: 'Version parent' }).click()
  await expect(chef).toContainText('Trois touches ensemble : Ré, Sol, Si')

  await page.getByRole('button', { name: 'À la guitare' }).click()
  await expect(page.getByRole('img', { name: /^Sol majeur, version parent — corde 6 : case 3, corde 5 : case 2, corde 4 : à vide/ })).toBeVisible()

  await page.getByRole('button', { name: 'Version enfant' }).click()
  await expect(page.getByRole('img', { name: /version enfant — corde 6 : ne pas gratter.*corde 1 : case 3$/ })).toBeVisible()
  await expect(chef).toContainText('un doigt')

  await page.getByRole('button', { name: 'Mi mineur, jaune' }).click()
  await expect(chef).toContainText('aucun doigt')
  await expect(page.getByText('L’accord sans aucun doigt')).toBeVisible()
})

test('la ronde tourne Do → Sol → La mineur, et « Stop » l’arrête', async ({ page }) => {
  await page.goto('./#/accords')
  await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
  const chef = page.getByTestId('chef')
  await expect(chef).toContainText('Do majeur')
  await expect(chef).toContainText('Sol majeur', { timeout: 6000 })
  await expect(chef).toContainText('La mineur', { timeout: 6000 })
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(page.getByRole('button', { name: 'Faire tourner la ronde' })).toBeVisible()
  await page.waitForTimeout(4500)
  await expect(chef).toContainText('La mineur')
})

test('accords : tout tient et tout se touche sur un téléphone de 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('./#/accords')
  const boutons = page.getByRole('group', { name: /quatre accords magiques/ }).getByRole('button')
  await expect(boutons).toHaveCount(5)
  for (let i = 0; i < 5; i++) {
    const b = (await boutons.nth(i).boundingBox())!
    expect(b.width).toBeGreaterThanOrEqual(48)
    expect(b.height).toBeGreaterThanOrEqual(64)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})
