import { expect, test } from './banc'
import type { Page } from '@playwright/test'

async function prete(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    while (!navigator.serviceWorker.controller) await new Promise((r) => setTimeout(r, 50))
  })
}

/** Une nouvelle version prend la main : un travailleur d'adresse différente, sur la même portée. */
const publier = (page: Page) => page.evaluate(() => navigator.serviceWorker.register('./sw.js?suivante'))

/**
 * En vrai, l'adresse du travailleur ne change pas : une fois publié, c'est le neuf
 * qui est servi. La page rechargée doit donc retrouver « sw.js?suivante » ; sinon
 * elle réinscrit l'ancien, qui est à son tour une nouveauté (vu sur WebKit).
 */
const resterPublie = (page: Page) =>
  page.addInitScript(() => {
    const inscrire = ServiceWorkerContainer.prototype.register
    ServiceWorkerContainer.prototype.register = function (adresse, options) {
      return inscrire.call(this, sessionStorage.getItem('publie') ? './sw.js?suivante' : adresse, options)
    }
  })

const bandeau = (page: Page) => page.getByRole('status').filter({ hasText: 'Il y a du nouveau' })

test('une nouvelle version s’annonce à l’accueil, et « Recharger » recharge la page', async ({ page }) => {
  await resterPublie(page)
  await page.goto('./')
  await prete(page)
  await expect(bandeau(page)).toHaveCount(0)
  await page.evaluate(() => ((window as unknown as { avant: boolean }).avant = true))
  await publier(page)
  await page.evaluate(() => sessionStorage.setItem('publie', 'oui'))
  await expect(bandeau(page)).toBeVisible()
  const bouton = page.getByRole('button', { name: 'Recharger' })
  expect((await bouton.boundingBox())!.height).toBeGreaterThanOrEqual(48)
  // Collé au bas de l'écran : il se voit sans faire défiler.
  await expect(page.locator('.nouveaute')).toHaveCSS('position', 'sticky')
  await bouton.click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { avant?: boolean }).avant ?? false).catch(() => true)).toBe(false)
  await expect(page.getByRole('heading', { level: 1, name: 'Do Ré Mi Couleurs' })).toBeVisible()
  await prete(page)
  expect(await page.evaluate(() => navigator.serviceWorker.controller!.scriptURL)).toContain('suivante')
  await page.waitForTimeout(2000) // le temps qu'une fausse nouveauté s'annoncerait
  await expect(bandeau(page)).toHaveCount(0)
})

test('l’écran de l’enfant n’est pas interrompu : l’annonce attend le retour à l’accueil', async ({ page }) => {
  await page.goto('./')
  await prete(page)
  await page.goto('./#/jouer')
  await publier(page)
  await page.evaluate(async () => {
    while (!navigator.serviceWorker.controller?.scriptURL.endsWith('suivante')) await new Promise((r) => setTimeout(r, 50))
  })
  await expect(bandeau(page)).toHaveCount(0)
  await page.evaluate(() => (location.hash = '#/'))
  await expect(bandeau(page)).toBeVisible()
})

test('l’annonce se voit aussi dans « Instruments » et au coin des parents, gommettes de la guitare comprises, pas pendant l’essai', async ({ page }) => {
  await page.goto('./')
  await prete(page)
  await publier(page)
  await expect(bandeau(page)).toBeVisible()
  for (const route of ['instruments', 'parents', 'parents/gommettes', 'parents/gommettes?de=morceaux', 'parents/gommettes-guitare']) {
    await page.evaluate((r) => (location.hash = `#/${r}`), route)
    await expect(bandeau(page), route).toBeVisible()
  }
  await page.evaluate(() => (location.hash = '#/parents/essai'))
  await expect(bandeau(page)).toHaveCount(0)
})

test('la liste de la version, ouverte à l’accueil, ne passe pas sous le bandeau (revue du lot 33)', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 })
  await page.goto('./')
  await prete(page)
  await publier(page)
  await expect(bandeau(page)).toBeVisible()
  await page.locator('.version-appli summary').click()
  const dernier = page.locator('.version-appli li').last()
  await expect
    .poll(async () => {
      const point = (await dernier.boundingBox())!
      const haut = (await bandeau(page).boundingBox())!.y
      return point.y + point.height - haut
    })
    .toBeLessThanOrEqual(0.5)
})

test('Chromium ne voit rien qui empêche l’installation', async ({ page, context, browserName }) => {
  await page.goto('./')
  await prete(page)
  if (browserName !== 'chromium') return
  const cdp = await context.newCDPSession(page)
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors')
  // Un contexte de test est une navigation privée : c'est le seul obstacle admis.
  expect(installabilityErrors.map((e) => e.errorId).filter((e) => e !== 'in-incognito')).toEqual([])
  const manifest = await (await page.request.get('./manifest.webmanifest')).json()
  expect(manifest.id).toBe('/Guitare/')
})

test('la barre du bas ne recouvre pas « Recharger » (revue du lot 39)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./')
  await prete(page)
  await publier(page)
  for (const route of ['', 'instruments', 'parents']) {
    await page.evaluate((r) => (location.hash = `#/${r}`), route)
    await expect(bandeau(page), route).toBeVisible()
    await page.evaluate(() => window.scrollTo(0, 0))
    const devant = await page.getByRole('button', { name: 'Recharger' }).evaluate((b) => {
      const r = b.getBoundingClientRect()
      return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
    })
    expect(devant, `#/${route}`).toBe(true)
  }
})
