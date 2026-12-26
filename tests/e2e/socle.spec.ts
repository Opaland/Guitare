import { expect, test } from '@playwright/test'

test('l’accueil mène au coin des parents, et le retour ramène à l’accueil', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { level: 1, name: 'Do Ré Mi Couleurs' })).toBeVisible()
  await page.getByRole('link', { name: /Coin des parents/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Coin des parents' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Do, rouge' }).first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Quoi de neuf ?' })).toBeVisible()
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Do Ré Mi Couleurs' })).toBeVisible()
})

test('tout ce qui se touche fait au moins 48 px de haut', async ({ page }) => {
  for (const route of ['', '#/parents', '#/morceaux', '#/piano', '#/guitare', '#/accords']) {
    await page.goto(`./${route}`)
    await page.locator('h1').waitFor()
    const cibles = page.locator('a, button')
    for (let i = 0; i < (await cibles.count()); i++) {
      const boite = await cibles.nth(i).boundingBox()
      if (!boite) continue
      expect(boite.height, `${route} · ${await cibles.nth(i).innerText()}`).toBeGreaterThanOrEqual(48)
    }
  }
})

test('rien ne dépasse en largeur sur l’écran', async ({ page }) => {
  for (const route of ['', '#/parents', '#/morceaux', '#/piano', '#/guitare', '#/accords']) {
    await page.goto(`./${route}`)
    await page.locator('h1').waitFor()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  }
})

test('l’application s’installe : manifeste, icônes et service worker', async ({ page, request }) => {
  await page.goto('./')
  const manifeste = await (await request.get('./manifest.webmanifest')).json()
  expect(manifeste.display).toBe('standalone')
  for (const icone of manifeste.icons) expect((await request.get(`./${icone.src}`)).ok(), icone.src).toBe(true)
  await page.evaluate(() => navigator.serviceWorker.ready)
})

test('une fois ouverte, elle marche sans réseau', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    // Le premier chargement n'est pas encore servi par le service worker.
    while (!navigator.serviceWorker.controller) await new Promise((r) => setTimeout(r, 50))
  })
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Do Ré Mi Couleurs' })).toBeVisible()
  await page.getByRole('link', { name: /Coin des parents/ }).click()
  await expect(page.getByRole('heading', { name: 'Les gommettes' })).toBeVisible()
})
