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

// —— Revue du lot 40 ——

const enCours = (page: Page) => page.evaluate(() => sessionStorage.getItem('doremi.seance-en-cours'))

async function auConcert(page: Page) {
  await page.goto('./#/parents')
  await page.evaluate(() => localStorage.setItem('doremi.seances', '[1,2,3,4,5,6,7]'))
  await page.reload()
  await page.getByTestId('seance-du-jour').locator('a[href^="#/morceaux"]').first().click()
  await expect(titre(page)).toHaveText('Jouer un morceau')
}

test('au concert : un morceau, la liste, puis la séance, « Retour » après « Retour »', async ({ page }) => {
  await auConcert(page)
  await page.getByRole('link', { name: /^Coucou !/ }).click()
  await expect(titre(page)).toHaveText('Coucou !')
  await retour(page)
  await expect(titre(page)).toHaveText('Jouer un morceau')
  await retour(page)
  await expect(page.getByTestId('seance-du-jour')).toBeInViewport()
})

test('au concert, les repères rechargés ne finissent pas la séance', async ({ page }) => {
  await auConcert(page)
  await page.getByRole('link', { name: /^Les dessins du piano/ }).click()
  await expect(page.locator('#t-gommettes')).toBeInViewport()
  await page.reload()
  await expect(page.locator('#t-gommettes')).toBeInViewport()
  await retour(page)
  await expect(titre(page)).toHaveText('Jouer un morceau')
  await expect(versLaSeance(page)).toHaveCount(1)
})

test('essai, contrôle du clavier, repères rechargés : « Retour » remonte jusqu’à l’essai', async ({ page }) => {
  await page.goto('./#/parents/essai')
  await page.getByRole('link', { name: 'Contrôler le clavier' }).click()
  await page.getByRole('link', { name: 'Changez de repères' }).click()
  await expect(page.locator('#t-gommettes')).toBeInViewport()
  await page.reload()
  await expect(page.locator('#t-gommettes')).toBeInViewport()
  await retour(page)
  await expect(titre(page)).toHaveText('Vérifier le piano')
  await expect(page.getByRole('link', { name: 'Revenir à l\'essai' })).toBeVisible()
  await retour(page)
  await expect(titre(page)).toHaveText('L\'essai en famille')
})

test('séance, morceau, contrôle du clavier : « Retour » remonte jusqu’à la séance', async ({ page }) => {
  await page.goto('./#/parents')
  await page.evaluate(() => localStorage.setItem('doremi.clavier', '{"hz":[277.2,307.6,343.2,370,420.1,468.9,520.3]}'))
  await page.getByTestId('seance-du-jour').getByRole('link', { name: 'Ouvrir « Coucou ! »' }).click()
  await page.getByRole('link', { name: 'Refaire le contrôle' }).click()
  await expect(titre(page)).toHaveText('Vérifier le piano')
  await retour(page)
  await expect(titre(page)).toHaveText('Coucou !')
  await retour(page)
  await expect(page.getByTestId('seance-du-jour')).toBeInViewport()
})

test('revenu au coin des parents, la séance est finie : ailleurs, plus de lien pour y revenir', async ({ page }) => {
  await page.goto('./#/parents')
  await page.getByTestId('seance-du-jour').getByRole('link', { name: 'Ouvrir « Coucou ! »' }).click()
  await expect(versLaSeance(page)).toHaveCount(1)
  await retour(page)
  await page.getByRole('navigation', { name: 'Se repérer' }).getByRole('link', { name: 'Instruments' }).click()
  await page.getByRole('link', { name: /Vérifier le piano/ }).click()
  await expect(titre(page)).toHaveText('Vérifier le piano')
  await expect(versLaSeance(page)).toHaveCount(0)
  expect(await enCours(page)).toBeNull()
})

test('aux repères, venu d’un autre écran, un bouton y ramène sans remonter la page', async ({ page }) => {
  await page.goto('./#/instruments')
  await page.getByRole('link', { name: 'Les dessins du piano' }).click()
  const bouton = page.getByRole('link', { name: 'Revenir à l\'écran d\'avant' })
  expect((await bouton.boundingBox())!.height).toBeGreaterThanOrEqual(48)
  await bouton.click()
  await expect(titre(page)).toHaveText('Instruments')
})

test('changer de jeu d’oreille, ou n’ouvrir qu’une ligne : le chemin du retour tient', async ({ page }) => {
  await page.goto('./#/oreille?de=parents')
  await page.getByRole('link', { name: 'L\'écho' }).click()
  await page.getByRole('link', { name: 'Le tambour' }).click()
  await page.getByRole('link', { name: 'L\'ours et l\'oiseau' }).click()
  await retour(page)
  await expect(titre(page)).toHaveText('Coin des parents')
  await page.goto('./#/morceaux/petit-train/ligne/1?de=parents')
  await page.getByTestId('guitare-jouet').getByRole('link').click()
  await expect(titre(page)).toHaveText('La guitare-jouet')
  await retour(page)
  await expect(page).toHaveURL(/#\/morceaux\/petit-train\/ligne\/1\?de=parents$/)
})

test('les liens de l’essai disent tous d’où l’on vient', async ({ page }) => {
  await page.goto('./#/parents/essai')
  const liens = await page.locator('main a:not(.retour)').evaluateAll((l) => l.map((a) => a.getAttribute('href')))
  expect(liens.length).toBeGreaterThan(2)
  for (const href of liens) expect(href).toMatch(/\?de=parents%2Fessai$/)
})

test('à tourner en rond, l’adresse ne grandit pas sans fin', async ({ page }) => {
  await page.goto('./#/guitare')
  for (let i = 0; i < 8; i++) {
    await page.getByRole('link', { name: 'Les morceaux' }).click()
    await page.getByRole('link', { name: /^Le petit train/ }).click()
    await page.getByTestId('guitare-jouet').getByRole('link').click()
    await expect(titre(page)).toHaveText('La guitare-jouet')
  }
  expect((await page.evaluate(() => location.hash)).length).toBeLessThan(400)
})

test('une adresse tronquée n’éteint pas l’écran', async ({ page }) => {
  await page.goto('./#/guitare?de=morceaux%2')
  await expect(titre(page)).toHaveText('La guitare-jouet')
  await retour(page)
  await expect(titre(page)).toHaveText('Instruments')
})
