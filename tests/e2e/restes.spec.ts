import { expect, test, vraieGuitare } from './banc'
import { fauxMicro } from './faux-micro'

test.beforeEach(({ page }) => vraieGuitare(page))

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
  // La note attend que la corde 1 soit choisie : elle est aussi un danger pour la 6, et une machine lente vibrait deux fois.
  await fauxMicro(page, [{ midi: 70, debut: 2 }])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await page.getByRole('button', { name: /^Corde 1, Mi/ }).click()
  const verdict = page.getByTestId('verdict')
  await expect(verdict).toContainText('Stop !')
  await page.waitForTimeout(1500)
  expect(await page.evaluate(() => (window as unknown as { secousses: unknown[] }).secousses)).toEqual([[200, 100, 200, 100, 200]])
  expect(await verdict.evaluate((e) => getComputedStyle(e).animationName)).toBe('alerte')
})

test('« Stop ! » ne revibre pas quand l’appareil s’arrête quelques secondes sur la même note (lot 32)', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { secousses: unknown[] }
    w.secousses = []
    Object.defineProperty(navigator, 'vibrate', { value: (m: unknown) => (w.secousses.push(m), true), configurable: true })
  })
  await fauxMicro(page, [{ midi: 70 }])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await expect(page.getByTestId('verdict')).toContainText('Stop !')
  // Un téléphone chargé : plus rien ne s'exécute pendant plus longtemps que le répit, la corde toujours trop tendue.
  await page.evaluate(() => {
    const fin = performance.now() + 4000
    while (performance.now() < fin) {
      /* occupé */
    }
  })
  await page.waitForTimeout(1500)
  expect(await page.evaluate(() => (window as unknown as { secousses: unknown[] }).secousses)).toHaveLength(1)
})

test('contrôle du clavier : deux touches enchaînées sans silence comptent toutes les deux (issue 36)', async ({ page }) => {
  // Do puis Ré, le second commençant avant que le premier se taise.
  await fauxMicro(page, [{ midi: 60, duree: 2.5 }, { midi: 62, debut: 2.45 }])
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await expect(page.getByRole('listitem', { name: /^Ré : (?!à contrôler)/ })).toBeVisible()
})

test('accords à la guitare, 360 × 640 : les doigts du dessin sont à l’écran (revue du lot 9c)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  for (const id of ['do', 'sol', 'lam', 'fa']) {
    for (const version of ['Version enfant', 'Version parent']) {
      await page.goto(`./#/accords/${id}/guitare`)
      await page.getByRole('button', { name: version }).click()
      for (const doigt of await page.locator('.diagramme .doigt').all()) {
        await expect(doigt, `${id}, ${version}`).toBeInViewport({ ratio: 0.99 })
      }
    }
  }
})

test('contrôle : après « Oui, c’est bien cette touche », la note qui sonne encore ne compte pas une seconde fois', async ({ page }) => {
  await fauxMicro(page, [{ midi: 62 }])
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await page.getByRole('button', { name: 'Oui, c\'est bien cette touche' }).click()
  // On demande maintenant le Ré, et c'est le Ré qui sonne toujours : il faut d'abord qu'il se taise.
  await page.waitForTimeout(1500)
  await expect(page.getByRole('listitem', { name: 'Ré : à contrôler' })).toBeVisible()
})

test('contrôle : « Recommencer » pendant que la dernière touche sonne encore n’en tire pas un reproche', async ({ page }) => {
  test.slow()
  const blanches = [60, 62, 64, 65, 67, 69, 71]
  await fauxMicro(page, blanches.map((midi, i) => ({ midi, debut: i * 1.6, ...(i < 6 ? { duree: 1.3 } : {}) })))
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await page.getByRole('button', { name: 'Recommencer' }).click({ timeout: 20_000 })
  await page.waitForTimeout(1500)
  await expect(page.getByText(/J'entends un/)).toHaveCount(0)
})

test('« Stop ! » vibre de nouveau quand on choisit une autre corde elle aussi en danger', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { secousses: unknown[] }
    w.secousses = []
    Object.defineProperty(navigator, 'vibrate', { value: (m: unknown) => (w.secousses.push(m), true), configurable: true })
  })
  await fauxMicro(page, [{ midi: 70 }])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  const secousses = () => page.evaluate(() => (window as unknown as { secousses: unknown[] }).secousses.length)
  await expect.poll(secousses).toBe(1)
  await page.getByRole('button', { name: /^Corde 1, Mi/ }).click()
  await expect.poll(secousses).toBe(2)
})

test('« Stop ! » ne revibre pas quand le micro hésite entre danger et note juste (revue du lot 9c)', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { secousses: unknown[] }
    w.secousses = []
    Object.defineProperty(navigator, 'vibrate', { value: (m: unknown) => (w.secousses.push(m), true), configurable: true })
  })
  await fauxMicro(page, [{ midi: 70, duree: 1.5 }, { midi: 40, debut: 1.6, duree: 0.8 }, { midi: 70, debut: 2.5 }])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  const verdict = page.getByTestId('verdict')
  await expect(verdict).toContainText('Stop !')
  await expect(verdict).toContainText('Juste')
  await expect(verdict).toContainText('Stop !')
  // Seules les salves de danger : la note juste tenue peut vibrer brièvement de son côté.
  const salves = await page.evaluate(() => (window as unknown as { secousses: unknown[] }).secousses.filter(Array.isArray))
  expect(salves).toHaveLength(1)
})
