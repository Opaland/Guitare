import { expect, test } from './banc'
import { fauxMicro } from './faux-micro'

test('accords à la guitare : un doigt et une corde à vide ne se dessinent pas pareil (revue globale, C5)', async ({ page }) => {
  await page.goto('./#/accords/mim/guitare')
  const dessin = page.locator('.diagramme')
  await expect(dessin.locator('.doigt')).toHaveCount(0)
  await expect(dessin.locator('.a-vide')).toHaveCount(3)
  await expect(dessin.locator('.a-vide').first()).toHaveAttribute('fill', 'none')
  await expect(page.getByText(/petit cercle vide, en haut = corde grattée sans doigt/)).toBeVisible()
  await page.getByRole('button', { name: 'Version parent' }).click()
  await expect(dessin.locator('.doigt')).toHaveCount(2)
  await expect(dessin.locator('.a-vide')).toHaveCount(4)
})

test('accords : le choix de l’instrument et de qui joue se voit à l’ouverture, à 360 × 640 (revue globale, S5)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  for (const route of ['accords', 'accords/mim/guitare']) {
    await page.goto(`./#/${route}`)
    for (const nom of ['Au clavier', 'À la guitare', 'Version enfant', 'Version parent']) {
      await expect(page.getByRole('button', { name: nom }), `${route} : ${nom}`).toBeInViewport({ ratio: 1 })
    }
  }
})

test('« Stop ! » vibre à l’entrée dans le danger, une seule fois (revue globale, G1)', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { secousses: unknown[] }
    w.secousses = []
    Object.defineProperty(navigator, 'vibrate', { value: (m: unknown) => (w.secousses.push(m), true), configurable: true })
  })
  await fauxMicro(page, [{ midi: 70 }])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await page.getByRole('button', { name: /^Corde 1, Mi/ }).click()
  const verdict = page.getByTestId('verdict')
  await expect(verdict).toContainText('Stop !')
  await page.waitForTimeout(1500)
  expect(await page.evaluate(() => (window as unknown as { secousses: unknown[] }).secousses)).toEqual([[200, 100, 200, 100, 200]])
  expect(await verdict.evaluate((e) => getComputedStyle(e).animationName)).toBe('alerte')
})

test('contrôle du clavier : deux touches enchaînées sans silence comptent toutes les deux (issue 36)', async ({ page }) => {
  // Do puis Ré, le second commençant avant que le premier se taise.
  await fauxMicro(page, [{ midi: 60, duree: 2.5 }, { midi: 62, debut: 2.45 }])
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await expect(page.getByRole('listitem', { name: /^Ré : (?!à contrôler)/ })).toBeVisible()
})
