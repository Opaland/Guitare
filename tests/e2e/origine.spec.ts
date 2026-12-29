import { expect, test } from './banc'
import type { Page } from '@playwright/test'

// Ticket 120 : « Retour » ramène d'où l'on vient, « Revenir à la séance » seulement pendant une séance.

const retour = (page: Page) => page.getByRole('link', { name: 'Retour', exact: true }).click()
const titre = (page: Page) => page.getByRole('heading', { level: 1 })
const versLaSeance = (page: Page) => page.getByRole('link', { name: /^Revenir à la séance/ })

for (const [depart, lien, nom] of [
  ['instruments', 'Les dessins du piano', 'Instruments'],
  ['morceaux', /^Les dessins du piano/, 'Jouer un morceau'],
  ['piano', 'Changez de repères', 'Vérifier le piano'],
  ['piano/controle', 'Changez de repères', 'Vérifier le piano'],
] as const) {
  test(`de #/${depart} aux repères : « Retour » y ramène, sans « Revenir à la séance »`, async ({ page }) => {
    await page.goto(`./#/${depart}`)
    await page.getByRole('link', { name: lien }).click()
    await expect(titre(page)).toHaveText('Coin des parents')
    await expect(page.locator('#t-gommettes')).toBeInViewport()
    await expect(versLaSeance(page)).toHaveCount(0)
    // Le chemin survit à un rechargement.
    await page.reload()
    await retour(page)
    await expect(titre(page)).toHaveText(nom)
    await expect(page).toHaveURL(new RegExp(`#/${depart}$`))
  })
}

test('les repères ouverts sans séance ne proposent pas d’y revenir', async ({ page }) => {
  await page.goto('./#/parents/gommettes')
  await expect(page.locator('#t-gommettes')).toBeInViewport()
  await expect(versLaSeance(page)).toHaveCount(0)
  await retour(page)
  await expect(titre(page)).toHaveText('Do Ré Mi Couleurs')
})

test('d’un morceau à la guitare : « Retour » ramène au morceau, puis à la liste', async ({ page }) => {
  await page.goto('./#/morceaux/grosse-voix-petite-voix')
  await page.getByTestId('guitare-jouet').getByRole('link').click()
  await expect(titre(page)).toHaveText('La guitare-jouet')
  await retour(page)
  await expect(page).toHaveURL(/#\/morceaux\/grosse-voix-petite-voix$/)
  await retour(page)
  await expect(titre(page)).toHaveText('Jouer un morceau')
  await retour(page)
  await expect(titre(page)).toHaveText('Do Ré Mi Couleurs')
})

test('d’un morceau au contrôle du clavier : « Retour » y ramène, même après avoir changé d’onglet', async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() => localStorage.setItem('doremi.clavier', '{"hz":[277.2,307.6,343.2,370,420.1,468.9,520.3]}'))
  await page.goto('./#/morceaux/coucou')
  await page.getByTestId('clavier-appris').getByRole('link', { name: 'Refaire le contrôle' }).click()
  await page.getByRole('link', { name: /Quelle note je joue/ }).click()
  await page.getByRole('link', { name: 'Contrôler le clavier' }).click()
  await retour(page)
  await expect(page).toHaveURL(/#\/morceaux\/coucou$/)
})

test('d’une étape de la séance : « Retour » ramène à la séance, puis à l’accueil', async ({ page }) => {
  await page.goto('./#/parents')
  await page.getByTestId('seance-du-jour').getByRole('link', { name: 'Ouvrir « Coucou ! »' }).click()
  await expect(titre(page)).toHaveText('Coucou !')
  await retour(page)
  await expect(page.getByTestId('seance-du-jour')).toBeInViewport()
  await retour(page)
  await expect(titre(page)).toHaveText('Do Ré Mi Couleurs')
})

test('pendant le concert, les repères ouverts depuis la liste ramènent à la liste ou à la séance', async ({ page }) => {
  await page.goto('./#/parents')
  await page.evaluate(() => localStorage.setItem('doremi.seances', '[1,2,3,4,5,6,7]'))
  await page.reload()
  await page.getByTestId('seance-du-jour').locator('a[href^="#/morceaux"]').first().click()
  await expect(titre(page)).toHaveText('Jouer un morceau')
  const reperes = page.getByRole('link', { name: /^Les dessins du piano/ })
  await reperes.click()
  await expect(versLaSeance(page)).toHaveCount(1)
  // La séance n'est pas finie pour avoir regardé les dessins.
  await retour(page)
  await expect(titre(page)).toHaveText('Jouer un morceau')
  await expect(versLaSeance(page)).toHaveCount(1)
  await reperes.click()
  await versLaSeance(page).click()
  await expect(page.getByTestId('seance-du-jour').getByRole('heading')).toBeInViewport()
  await expect(versLaSeance(page)).toHaveCount(0)
})

test('de l’essai en famille au piano : « Retour » ramène à l’essai', async ({ page }) => {
  await page.goto('./#/parents/essai')
  await page.locator('a[href^="#/piano/controle"]').first().click()
  await expect(titre(page)).toHaveText('Vérifier le piano')
  await retour(page)
  await expect(titre(page)).toHaveText('L\'essai en famille')
})
