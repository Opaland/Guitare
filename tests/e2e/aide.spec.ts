import { deplier, expect, test, vraieGuitare } from './banc'
import { fauxMicro } from './faux-micro'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'

test.beforeEach(({ page }) => vraieGuitare(page))

test.describe('sur iPhone', () => {
  test.use({ userAgent: IPHONE })

  test('un morceau à l’écran, sans micro : le bouton silencieux est déjà dit au parent (revue du lot 8, Samia)', async ({ page }) => {
    await page.goto('./#/morceaux/coucou')
    await expect(page.getByText(/Vous n’entendez pas l’exemple \? Sur iPhone, vérifiez le bouton silencieux/)).toBeVisible()
  })

  test('avant d’ouvrir le micro, l’écran prévient que le téléphone le redemandera ; pendant l’écoute, il dit quoi vérifier', async ({ page }) => {
    await fauxMicro(page, [])
    await page.goto('./#/guitare')
    await expect(page.getByText(/redemande le micro à chaque ouverture : c’est normal/)).toBeVisible()
    await page.getByRole('button', { name: 'Écouter la guitare' }).click()
    await deplier(page, 'perdu')
    await expect(page.getByText(/bouton silencieux sur le côté/)).toBeVisible()
    await expect(page.getByText(/coque ou un autocollant/)).toBeVisible()
    // Sur un morceau joué au vrai instrument, mêmes deux conseils, chez le parent.
    await page.goto('./#/morceaux/coucou')
    await expect(page.getByText(/coque ou un autocollant/)).toHaveCount(0)
    await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
    await expect(page.getByText(/coque ou un autocollant/)).toBeVisible()
    await expect(page.getByText(/bouton silencieux sur le côté/)).toBeVisible()
  })
})

test.describe('sur Android', () => {
  test.use({ userAgent: ANDROID })

  test('rien de propre à l’iPhone ; le conseil du micro bouché reste', async ({ page }) => {
    await fauxMicro(page, [])
    await page.goto('./#/guitare')
    await expect(page.getByRole('button', { name: 'Écouter la guitare' })).toBeVisible()
    await expect(page.getByText(/iPhone/)).toHaveCount(0)
    await page.getByRole('button', { name: 'Écouter la guitare' }).click()
    await deplier(page, 'perdu')
    await expect(page.getByText(/coque ou un autocollant/)).toBeVisible()
    await expect(page.getByText(/bouton silencieux/)).toHaveCount(0)
    await page.goto('./#/piano')
    await page.getByRole('button', { name: 'Écouter le clavier' }).click()
    await expect(page.getByText(/coque ou un autocollant/)).toBeVisible()
    // Sur un morceau non plus, pas de « bouton silencieux » : un Android n'en a pas.
    await page.goto('./#/morceaux/coucou')
    await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
    await expect(page.getByText(/coque ou un autocollant/)).toBeVisible()
    await expect(page.getByText(/bouton silencieux/)).toHaveCount(0)
  })
})
