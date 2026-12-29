import { expect, test } from './banc'

const ALERTE = /ce navigateur refuse de garder/i

test('un navigateur qui ne garde rien : dit à l’accueil et dans le coin des parents, avant de perdre des étoiles (lot 19)', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('plein', 'QuotaExceededError') }
  })
  for (const adresse of ['./', './#/parents']) {
    await page.goto(adresse)
    await expect(page.getByTestId('rien-garde')).toContainText(ALERTE)
    // Ce qui est perdu, et quoi faire.
    await expect(page.getByTestId('rien-garde')).toContainText('étoiles')
    await expect(page.getByTestId('rien-garde')).toContainText('données de site')
    // La navigation privée, elle, accepte d'écrire puis efface : l'écran ne prétend pas la reconnaître.
    await expect(page.getByTestId('rien-garde')).not.toContainText(/privée/)
  }
})

test('un navigateur ordinaire : aucune alerte (lot 19)', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('navigation', { name: 'Se repérer' })).toBeVisible()
  await expect(page.getByTestId('rien-garde')).toHaveCount(0)
  await page.goto('./#/parents')
  await expect(page.getByRole('heading', { name: 'Repartir de zéro' })).toBeVisible()
  await expect(page.getByTestId('rien-garde')).toHaveCount(0)
})
