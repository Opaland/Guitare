import { deplier, expect, test, vraieGuitare } from './banc'
import { fauxMicro } from './faux-micro'
import { ecouterLesAnnonces } from './lecteur'

/** Lot 55 : les restes des lots 50, 52 et 53 (docs/LOTS.md, « Reporté »). */

test('« Ouvrir la séance 3 » : le focus va au titre de la séance ouverte (Inès)', async ({ page }) => {
  await page.goto('./#/parents')
  await deplier(page, 'seances')
  const bouton = page.getByRole('button', { name: /^Ouvrir la séance 3,/ })
  await bouton.click()
  await expect(page.locator('#t-seance')).toBeFocused()
  // La même séance demandée deux fois : le focus y retourne.
  await bouton.click()
  await expect(page.locator('#t-seance')).toBeFocused()
})

test('les étoiles d’un morceau se disent avec « Bravo ! » (Inès)', async ({ page }) => {
  await vraieGuitare(page)
  await page.goto('./#/morceaux/coucou')
  const toucher = page.getByRole('group', { name: "Le clavier à l'écran" })
  const bravo = page.getByRole('heading', { name: 'Bravo !' })
  while (!(await bravo.isVisible())) {
    const etiquette = await page.getByTestId('partition').locator('[aria-current="step"]').getAttribute('aria-label')
    await toucher.getByRole('button', { name: new RegExp(`^${etiquette!.split(',')[0]},`) }).first().click()
  }
  await expect(bravo).toHaveAccessibleDescription('1 étoile pour ce morceau')
})

for (const [route, jeu] of [['oreille', "L'ours et l'oiseau"], ['oreille/echo', "L'écho"], ['oreille/tambour', 'Le tambour']] as const) {
  test(`#/${route} : le titre « Jeux d’oreille » dit de quel jeu il s’agit (Inès)`, async ({ page }) => {
    await page.goto(`./#/${route}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleDescription(jeu)
  })
}

for (const [largeur, hauteur, tailles] of [[568, 320, [150, 200]], [640, 360, [150, 200]], [844, 390, [200]], [360, 640, [200]], [320, 568, [150, 200]]] as const) for (const taille of tailles) {
  test(`accordeur, ${largeur} × ${hauteur} à ${taille} % : « Pincez la corde 6 » est à l’écran dès que le micro écoute`, async ({ page }) => {
    await vraieGuitare(page)
    await page.setViewportSize({ width: largeur, height: hauteur })
    await fauxMicro(page, [])
    await page.goto('./#/guitare')
    await page.addStyleTag({ content: `html { font-size: ${taille}% !important }` })
    await page.getByRole('button', { name: 'Écouter la guitare' }).click()
    await expect(page.locator('.verdict-titre')).toHaveText('Pincez la corde 6')
    // Au demi-pixel près : le titre est amené tout en haut (comme au lot 52). Sans le défilement, rien n'en est à l'écran.
    await expect(page.locator('.verdict-titre')).toBeInViewport({ ratio: 0.99 })
  })
}

for (const [largeur, hauteur] of [[568, 320], [640, 360], [844, 390]] as const) {
  test(`contrôle du clavier à ${largeur} × ${hauteur} : chaque signe d’une touche fait au moins 12 px (Noé)`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await fauxMicro(page, [])
    await page.goto('./#/piano/controle')
    await page.getByRole('button', { name: 'Écouter le clavier' }).click()
    const signes = page.locator('.clavier .gommette .signe')
    await expect(signes.first()).toBeVisible()
    const tailles = await signes.evaluateAll((s) => s.map((e) => Math.round(e.getBoundingClientRect().width * 10) / 10))
    expect(Math.min(...tailles), tailles.join(' ')).toBeGreaterThanOrEqual(12)
  })
}

for (const taille of [150, 200]) {
  test(`contrôle à 568 × 320, texte à ${taille} % : après la première touche, aucun bouton ne déborde`, async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 })
    await fauxMicro(page, [{ midi: 60, debut: 1, duree: 2 }])
    await page.goto('./#/piano/controle')
    await page.addStyleTag({ content: `html { font-size: ${taille}% !important } body { font-family: 'DejaVu Sans' !important }` })
    await page.getByRole('button', { name: 'Écouter le clavier' }).click()
    const recommencer = page.getByRole('button', { name: /Recommencer/ })
    await expect(recommencer).toBeVisible({ timeout: 10_000 })
    for (const bouton of await page.locator('.consigne-controle .bouton').all()) {
      expect(await bouton.evaluate((b) => b.scrollWidth - b.clientWidth)).toBeLessThanOrEqual(0)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  })
}

test('au vrai instrument aussi, les étoiles se disent avec « Bravo ! » (Inès)', async ({ page }) => {
  await vraieGuitare(page)
  const { dites } = await ecouterLesAnnonces(page)
  await fauxMicro(page, [67, 64, 67, 64, 67, 67, 64].map((midi, i) => ({ midi, debut: 1 + i * 1.2, duree: 0.7 })))
  await page.goto('./#/morceaux/coucou')
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect.poll(dites, { timeout: 30_000 }).toContain('Bravo ! 1 étoile pour ce morceau')
})
