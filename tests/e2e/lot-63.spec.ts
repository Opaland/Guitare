import type { Page } from '@playwright/test'
import { expect, test, vraieGuitare } from './banc'
import { fauxMicro, microRefuse } from './faux-micro'

/** Lot 63 : micro refusé sur un morceau, la partie continue (maquette validée par Cédric). */

const alerte = (page: Page) => page.getByRole('alert')
const active = (page: Page) => page.getByTestId('partition').locator('[aria-current="step"]')
const vrai = (page: Page) => page.getByRole('button', { name: /^Jouer sur (le vrai clavier|la vraie guitare)$/ })
const reessayer = (page: Page) => alerte(page).getByRole('button', { name: 'Réessayer' })

async function ouvrir(page: Page, id: string, largeur = 390, hauteur = 844, taille = 100) {
  await page.setViewportSize({ width: largeur, height: hauteur })
  await page.goto(`./#/morceaux/${id}`)
  await page.addStyleTag({ content: `html { font-size: ${taille}% !important } body { font-family: 'DejaVu Sans' !important }` })
}

for (const [id, notes] of [['coucou', '.touche.en-avant'], ['grosse-voix-petite-voix', '.fil.en-avant']] as const) {
  for (const [largeur, hauteur] of [[360, 640], [390, 844], [768, 1024]] as const) {
    test(`${id}, ${largeur} × ${hauteur} : le refus tient en deux phrases, la note à jouer reste à l’écran`, async ({ page }) => {
      await microRefuse(page)
      await vraieGuitare(page)
      await ouvrir(page, id, largeur, hauteur)
      await vrai(page).click()
      await expect(alerte(page).getByRole('heading', { name: 'Le micro est refusé' })).toBeVisible()
      await expect(alerte(page)).toContainText('La partie continue à l’écran.')
      // Au pixel près : la page glisse par pixels entiers.
      await expect(alerte(page)).toBeInViewport({ ratio: 0.98 })
      await expect(active(page)).toBeInViewport({ ratio: 1 })
      await expect(page.locator(notes).first()).toBeInViewport({ ratio: 1 })
      await expect(alerte(page).getByRole('listitem')).toHaveCount(0)
      await expect(reessayer(page)).toHaveCount(0)
      // Et la partie continue vraiment.
      await page.locator(notes).first().click()
      await expect(page.locator('.ronde-faite')).toHaveCount(1)
      await expect(page.getByRole('button', { name: 'Au début' })).toBeVisible()
    })
  }
}

// Là où l'alerte entière ne tient pas avec la note : elle dépasse en bas, son titre et la note restent (relecture du lot 63).
for (const id of ['coucou', 'grosse-voix-petite-voix', 'il-etait-une-bergere', 'frere-jacques']) for (const taille of [100, 150, 200]) {
  test(`${id}, petits écrans, couché, texte à ${taille} % : après le refus, la note, sa touche et le titre de l’alerte sont à l’écran`, async ({ page }) => {
    await microRefuse(page)
    await vraieGuitare(page)
    for (const [l, h] of taille === 100 ? [[320, 568], [360, 640], [390, 844], [568, 320], [640, 360], [844, 390]] as const : [[360, 640], [390, 844]] as const) {
      await page.goto('./#/')
      await ouvrir(page, id, l, h, taille)
      await expect(vrai(page)).toBeVisible()
      await vrai(page).evaluate((e: HTMLElement) => e.click())
      await expect(alerte(page)).toBeVisible()
      for (const vu of [active(page), page.locator('.touche.en-avant, .fil.en-avant').first()]) await expect(vu, `${l} × ${h}`).toBeInViewport({ ratio: taille === 100 ? 0.98 : 0.9 })
      const titre = (await alerte(page).getByRole('heading').boundingBox())!
      expect(titre.y + Math.min(titre.height, 24), `${l} × ${h}`).toBeLessThanOrEqual(h)
    }
  })
}

test('refus après la fête : la phrase parle du morceau à rejouer ; refus avant : elle ne change pas sous « Bravo ! »', async ({ page }) => {
  await microRefuse(page)
  await ouvrir(page, 'coucou')
  const finir = async () => {
    for (let i = 0; i < 7; i++) await page.locator('button.en-avant').click()
    await expect(page.getByTestId('bravo')).toBeVisible()
  }
  await vrai(page).click()
  await finir()
  // Un texte qui change dans une alerte se fait redire, par-dessus « Bravo ! ».
  await expect(alerte(page)).toContainText('La partie continue à l’écran.')
  await page.goto('./#/')
  await page.goto('./#/morceaux/coucou')
  await finir()
  await vrai(page).click()
  await expect(alerte(page)).toContainText('Le morceau se rejoue à l’écran.')
})

test('« Comment l’autoriser ? » déplie les gestes et « Réessayer », à l’écran ; un nouveau refus les laisse ouverts', async ({ page }) => {
  await microRefuse(page)
  await ouvrir(page, 'coucou', 360, 640)
  await vrai(page).click()
  const question = alerte(page).locator('summary')
  await expect(question).toHaveText(/^Comment l’autoriser\s\?$/)
  expect((await question.boundingBox())!.height).toBeGreaterThanOrEqual(48)
  // Au clavier aussi.
  await question.focus()
  await page.keyboard.press('Enter')
  await expect(alerte(page).getByRole('listitem')).toHaveCount(3)
  await expect(alerte(page).getByRole('listitem').first()).toBeInViewport({ ratio: 1 })
  await reessayer(page).click()
  await expect(alerte(page).getByRole('listitem')).toHaveCount(3)
  // Le bouton touché a disparu un instant : le focus va à la partition, il ne retombe pas en haut de page (#158).
  await expect(page.getByTestId('partition')).toBeFocused()
  await question.click()
  await expect(alerte(page).getByRole('listitem')).toHaveCount(0)
})

test('les gestes dépliés, le micro enfin autorisé : « Réessayer » écoute et l’alerte s’en va', async ({ page }) => {
  await fauxMicro(page, [])
  await page.addInitScript(() => {
    const permis = MediaDevices.prototype.getUserMedia
    let refus = true
    MediaDevices.prototype.getUserMedia = function (this: MediaDevices, ...a) {
      if (!refus) return permis.apply(this, a)
      refus = false
      return Promise.reject(new DOMException('refus', 'NotAllowedError'))
    }
  })
  await ouvrir(page, 'coucou')
  await vrai(page).click()
  await alerte(page).locator('summary').click()
  await reessayer(page).click()
  await expect(page.getByText(/^J'écoute/)).toBeVisible()
  await expect(alerte(page)).toHaveCount(0)
})

test('pas de micro du tout : rien à autoriser, rien à déplier, « Réessayer » est là', async ({ page }) => {
  await page.addInitScript(() => {
    MediaDevices.prototype.getUserMedia = () => Promise.reject(new DOMException('absent', 'NotFoundError'))
  })
  await ouvrir(page, 'coucou')
  await vrai(page).click()
  await expect(alerte(page)).toContainText('Pas de micro trouvé')
  await expect(alerte(page).locator('summary')).toHaveCount(0)
  await expect(reessayer(page)).toBeInViewport({ ratio: 1 })
})

test('refus déplié, texte à 200 % : rien ne déborde, « Réessayer » se touche', async ({ page }) => {
  await microRefuse(page)
  await ouvrir(page, 'coucou', 320, 568, 200)
  await vrai(page).click()
  await alerte(page).locator('summary').click()
  await reessayer(page).scrollIntoViewIfNeeded()
  await reessayer(page).click({ trial: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  expect(await alerte(page).locator('summary').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
})

test('sur l’accordeur, rien ne change : les gestes sont déjà dépliés', async ({ page }) => {
  await microRefuse(page)
  await vraieGuitare(page)
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await expect(alerte(page).getByRole('listitem')).toHaveCount(3)
  await expect(alerte(page).locator('summary')).toHaveCount(0)
})
