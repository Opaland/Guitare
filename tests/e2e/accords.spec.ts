import { expect, test } from './banc'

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
  await expect(chef).toContainText('avec un doigt de l’autre main')

  await page.getByRole('button', { name: 'Mi mineur, jaune' }).click()
  await expect(chef).toContainText('sans l’autre main')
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

// —— Revue de personas du lot 4 ——

test('sur un petit téléphone (360 × 640), les touches de l’accord sont à l’écran sans faire défiler, et font 48 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/accords')
  const touches = page.getByRole('group', { name: 'Les touches de l\'accord' }).locator('button.blanche')
  await expect(touches).toHaveCount(7)
  // Le doigt posé sur une noire joue la blanche du dessous.
  const noire = (await page.locator('.clavier .touche.noire').first().boundingBox())!
  const dessous = await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.getAttribute('aria-label'), [noire.x + 3, noire.y + 20])
  expect(dessous).toBe('Do, rouge')
  for (let i = 0; i < 7; i++) {
    const b = (await touches.nth(i).boundingBox())!
    expect(b.width).toBeGreaterThanOrEqual(48)
    expect(b.y + b.height).toBeLessThanOrEqual(640)
  }
  // Même pendant que la ronde tourne (une ligne de battements en plus).
  await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
  const derniere = (await touches.nth(6).boundingBox())!
  expect(derniere.y + derniere.height).toBeLessThanOrEqual(640)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('le Fa est dessiné avec son barré : un seul doigt couché sur deux cordes', async ({ page }) => {
  await page.goto('./#/accords/fa/guitare')
  await expect(page.getByTestId('chef')).toContainText('avec deux doigts de l’autre main')
  await expect(page.getByRole('img', { name: /^Fa majeur, version enfant — .*un seul doigt couché sur les deux cordes de la case 1$/ })).toBeVisible()
  await expect(page.getByText(/reliés par une barre sombre/)).toBeVisible()
})

test('la ronde sonne au diapason du clavier quand la guitare a été accordée dessus', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('doremi.la', '447.7')
    const w = window as unknown as { frequences: number[] }
    w.frequences = []
    const reglage = Object.getOwnPropertyDescriptor(AudioParam.prototype, 'value')!
    Object.defineProperty(AudioParam.prototype, 'value', {
      ...reglage,
      set(v: number) {
        if (v > 100) w.frequences.push(v)
        reglage.set!.call(this, v)
      },
    })
  })
  await page.goto('./#/accords')
  await page.getByRole('button', { name: 'La mineur, violet' }).click()
  const frequences = await page.evaluate(() => (window as unknown as { frequences: number[] }).frequences)
  // Le La de l'accord sonne à 447,7 Hz, pas à 440.
  expect(frequences.some((f) => Math.abs(f - 447.7) < 0.1)).toBe(true)
  expect(frequences.some((f) => Math.abs(f - 440) < 0.1)).toBe(false)
})

test('accords au clavier : toute cible touchable fait au moins 48 px sur 64, les noires ne se touchent pas', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('./#/accords')
  const touches = page.getByRole('group', { name: 'Les touches de l\'accord' }).getByRole('button')
  await expect(touches).toHaveCount(7)
  for (const touche of await touches.all()) {
    const b = (await touche.boundingBox())!
    expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(48)
    expect(Math.max(b.width, b.height)).toBeGreaterThanOrEqual(64)
  }
})
