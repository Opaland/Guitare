import type { Page } from '@playwright/test'
import { expect, test, vraieGuitare } from './banc'

/** Lot 58 : les accords en deux colonnes quand l'écran est couché (#177). */

/** Taille du texte et police posées avant le premier dessin, comme le réglage du téléphone. */
async function ouvrir(page: Page, instrument: 'clavier' | 'guitare', largeur: number, hauteur: number, taille = 100, police = '') {
  await vraieGuitare(page)
  await page.setViewportSize({ width: largeur, height: hauteur })
  await page.addInitScript(([t, p]) => {
    const style = document.createElement('style')
    style.textContent = `html { font-size: ${t}% !important } ${p ? `body { font-family: '${p}' !important }` : ''}`
    new MutationObserver((_, o) => {
      if (!document.head) return
      o.disconnect()
      document.head.append(style)
    }).observe(document, { childList: true, subtree: true })
  }, [taille, police] as const)
  await page.goto(`./#/accords${instrument === 'guitare' ? '/do/guitare' : ''}`)
  await expect(page.locator('.accord')).toHaveCount(5)
}

const DEJAVU = 'DejaVu Sans'
const dessin = (page: Page, instrument: string) => page.locator(instrument === 'guitare' ? '.diagramme' : '.clavier')
const boite = async (page: Page, choix: string) => (await page.locator(choix).boundingBox())!

/** Rien n'a glissé, et ce qu'il faut pour jouer est entier à l'écran, avec un peu d'air sous la consigne. */
async function toutSeVoit(page: Page, instrument: string, commande: string, quand: string) {
  await expect(page.locator('.accord.choisi'), quand).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: commande }), quand).toBeInViewport({ ratio: 1 })
  await expect(dessin(page, instrument), quand).toBeInViewport({ ratio: 1 })
  await expect(page.getByTestId('chef'), quand).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => [window.scrollY, document.documentElement.scrollWidth - document.documentElement.clientWidth]), quand).toEqual([0, 0])
}

/** Chaque accord, dans les deux versions, puis la ronde lancée, puis arrêtée. */
async function toutLeTour(page: Page, instrument: string) {
  for (const version of ['Version parent', 'Version enfant']) {
    // Le geste du test, pas celui du parent : cliquer ferait défiler jusqu'aux choix.
    await page.getByRole('button', { name: version }).evaluate((b: HTMLElement) => b.click())
    for (const accord of await page.locator('.accord').all()) {
      await accord.click()
      await toutSeVoit(page, instrument, 'Faire tourner la ronde', `${version}, ${await accord.textContent()}`)
    }
  }
  const avant = (await dessin(page, instrument).boundingBox())!
  await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
  await toutSeVoit(page, instrument, 'Stop', 'ronde')
  await page.getByRole('button', { name: 'Stop' }).click()
  await toutSeVoit(page, instrument, 'Faire tourner la ronde', 'ronde arrêtée')
  const apres = (await dessin(page, instrument).boundingBox())!
  expect(Math.abs(apres.y - avant.y)).toBeLessThanOrEqual(1)
}

// 960 × 600 est la plus serrée ; 1024 × 600 et 1180 × 820 n'y ajoutaient rien (revue du lot 58).
for (const [largeur, hauteur, taille, instrument, police] of [
  [960, 600, 150, 'clavier', ''],
  [960, 600, 150, 'guitare', DEJAVU],
  [960, 600, 130, 'guitare', DEJAVU],
  [1024, 768, 130, 'clavier', DEJAVU],
  [1280, 800, 100, 'guitare', ''],
] as const) {
  test(`tablette couchée, ${largeur} × ${hauteur} à ${taille} %${police && `, ${police}`}, ${instrument} : deux colonnes, le dessin, la consigne et « Stop » ensemble sans glisser (#177)`, async ({ page }) => {
    await ouvrir(page, instrument, largeur, hauteur, taille, police)
    await toutLeTour(page, instrument)
    // Le dessin et sa consigne d'un côté, les accords et les choix de l'autre.
    const [accords, choix, chef] = [await boite(page, 'section[aria-labelledby="t-ronde"]'), await boite(page, '.choix'), await boite(page, '.chef')]
    const d = (await dessin(page, instrument).boundingBox())!
    expect(d.x).toBeGreaterThanOrEqual(accords.x + accords.width)
    expect(chef.x).toBeGreaterThanOrEqual(choix.x + choix.width)
    expect(chef.y).toBeGreaterThanOrEqual(d.y + d.height)
    // Les choix suivent les accords, sans trou : la hauteur du dessin ne les écarte pas.
    expect(choix.y - accords.y - accords.height).toBeLessThanOrEqual(20)
    await expect(page.locator('.choix')).toBeInViewport({ ratio: 1 })
    // Un nom d'accord sur une ligne, dans son bouton ; des touches larges.
    for (const bouton of await page.locator('.accord').all()) {
      const { lignes, deborde } = await bouton.evaluate((b) => {
        const texte = [...b.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE)
        const r = document.createRange()
        r.setStartBefore(texte[0]!)
        r.setEndAfter(texte.at(-1)!)
        const [t, c] = [r.getBoundingClientRect(), b.getBoundingClientRect()]
        return { lignes: new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size, deborde: Math.max(c.left + b.clientLeft - t.left, t.right - (c.right - b.clientLeft)) }
      })
      expect.soft(lignes, (await bouton.textContent())!).toBe(1)
      expect.soft(deborde, (await bouton.textContent())!).toBeLessThanOrEqual(0)
    }
    for (const touche of await page.locator('.clavier button.blanche').all()) expect((await touche.boundingBox())!.width).toBeGreaterThanOrEqual(56)
  })
}

// Le petit téléphone tenu droit, guitare à 130 %, est au lot 53.
for (const [largeur, hauteur, taille, instrument, police] of [
  [640, 360, 100, 'clavier', DEJAVU],
  [640, 360, 100, 'guitare', DEJAVU],
  [640, 360, 130, 'guitare', ''],
  [568, 320, 100, 'guitare', ''],
  [844, 390, 130, 'clavier', DEJAVU],
  [844, 390, 130, 'guitare', ''],
  // Couché, bas, gros texte : les choix peuvent passer dessous, pas la consigne.
  [960, 540, 150, 'guitare', ''],
] as const) test(`écran couché et bas, ${largeur} × ${hauteur} à ${taille} %${police && `, ${police}`}, ${instrument} : la consigne tient avec le dessin et « Stop » (#177)`, async ({ page }) => {
  await ouvrir(page, instrument, largeur, hauteur, taille, police)
  await toutLeTour(page, instrument)
})

for (const [largeur, hauteur, instrument] of [[568, 320, 'clavier'], [568, 320, 'guitare'], [640, 360, 'clavier'], [640, 360, 'guitare']] as const) test(`téléphone couché, ${largeur} × ${hauteur} à 150 %, ${instrument} : le nom de l’accord et le début de la consigne se voient (#177)`, async ({ page }) => {
  await ouvrir(page, instrument, largeur, hauteur, 150)
  await expect(page.locator('.chef .consigne')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.chef .consigne + p')).toBeInViewport({ ratio: 0.2 })
})

for (const [largeur, hauteur] of [[640, 360], [1024, 768]] as const) test(`${largeur} × ${hauteur} : passer du clavier à la guitare ne déplace ni les accords ni les choix (#177)`, async ({ page }) => {
  await ouvrir(page, 'clavier', largeur, hauteur)
  const places = async () => [await boite(page, '.accord.bonus'), await boite(page, '.choix')].flatMap((b) => [b.x, b.y]).map(Math.round)
  const avant = await places()
  await page.getByRole('button', { name: 'À la guitare' }).evaluate((b: HTMLElement) => b.click())
  await expect(page.locator('.diagramme')).toBeVisible()
  for (const [i, p] of (await places()).entries()) expect(Math.abs(p - avant[i]!)).toBeLessThanOrEqual(1)
})

for (const [largeur, hauteur] of [[640, 360], [1280, 800]] as const) test(`${largeur} × ${hauteur} : l’ordre de lecture est celui de l’écran, une colonne puis l’autre (#177)`, async ({ page }) => {
  await ouvrir(page, 'clavier', largeur, hauteur)
  const blocs = await page.locator('section[aria-labelledby="t-ronde"], .choix, .clavier, .chef, section[aria-labelledby="t-conseil"]').evaluateAll((l) => l.map((e) => {
    const b = e.getBoundingClientRect()
    return { nom: e.className, gauche: b.left, haut: b.top, bas: b.bottom, droite: b.right }
  }))
  expect(blocs).toHaveLength(5)
  // Chacun est sous le précédent, ou dans la colonne d'à côté.
  for (const [i, b] of blocs.entries()) {
    const p = blocs[i - 1]
    if (p) expect(b.haut >= p.bas - 1 || b.gauche >= p.droite - 1, `${b.nom} après ${p.nom}`).toBe(true)
  }
})

for (const [largeur, hauteur, instrument] of [[844, 390, 'clavier'], [640, 360, 'guitare']] as const) test(`téléphone couché, ${largeur} × ${hauteur}, ${instrument} : la ronde s’arrête seule, le mot et la consigne se voient, le dessin ne bouge pas (#177)`, async ({ page }) => {
  await page.clock.install({ time: 0 })
  await ouvrir(page, instrument, largeur, hauteur)
  await page.clock.pauseAt(600_000)
  await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
  const avant = (await dessin(page, instrument).boundingBox())!
  await page.clock.runFor(5 * 60_000 + 4 * 4 * 850)
  await expect(page.getByTestId('arretee-seule')).toBeInViewport({ ratio: 1 })
  await expect(page.getByTestId('chef')).toBeInViewport({ ratio: 1 })
  const apres = (await dessin(page, instrument).boundingBox())!
  for (const cote of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(apres[cote] - avant[cote]), cote).toBeLessThanOrEqual(1)
})

test('533 × 320 : « Stop » et la consigne de la guitare sont entiers, et rien ne bouge en changeant d’instrument (#184)', async ({ page }) => {
  await ouvrir(page, 'clavier', 533, 320)
  const place = async () => JSON.stringify([await boite(page, '.ronde-magique'), await boite(page, '.commande .bouton')])
  const auClavier = await place()
  await page.getByRole('button', { name: 'À la guitare' }).evaluate((b: HTMLElement) => b.click())
  await expect(page.locator('.diagramme')).toBeVisible()
  expect(await place()).toBe(auClavier)
  await expect(page.getByRole('button', { name: 'Faire tourner la ronde' })).toBeInViewport({ ratio: 1 })
  await expect(page.getByTestId('chef')).toBeInViewport({ ratio: 1 })
  // Règle 7 : 48 px dans un sens, 64 dans l'autre.
  for (const bouton of await page.locator('.accord').all()) {
    const r = (await bouton.boundingBox())!
    expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(48)
    expect(Math.max(r.width, r.height)).toBeGreaterThanOrEqual(64)
  }
  await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
  await expect(page.getByRole('button', { name: 'Stop' })).toBeInViewport({ ratio: 1 })
})

for (const police of ['', DEJAVU]) {
  test(`640 × 360, clavier${police && `, ${police}`} : la ronde arrêtée seule, le mot et la consigne sont entiers, le clavier ne bouge pas (#184)`, async ({ page }) => {
    await page.clock.install()
    await ouvrir(page, 'clavier', 640, 360, 100, police)
    await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
    const avant = await boite(page, '.clavier')
    await page.clock.runFor(6 * 60_000)
    await expect(page.locator('.arretee-seule')).toBeInViewport({ ratio: 1 })
    await expect(page.getByTestId('chef')).toBeInViewport({ ratio: 1 })
    expect(await boite(page, '.clavier')).toEqual(avant)
  })
}

for (const [largeur, hauteur, instrument] of [[390, 844, 'clavier'], [1024, 768, 'clavier'], [640, 360, 'guitare']] as const) {
  test(`${largeur} × ${hauteur}, ${instrument} : le mot de l’arrêt reste un seul paragraphe, ses deux phrases à la suite (#184)`, async ({ page }) => {
    await page.clock.install()
    await ouvrir(page, instrument, largeur, hauteur)
    await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
    await page.clock.runFor(6 * 60_000)
    // La seconde phrase suit la première dans le texte : elle n'ouvre pas un bloc à part.
    await expect(page.locator('.arretee-seule .encore')).toHaveCSS('display', 'inline')
    await expect(page.locator('.arretee-seule .encore')).toHaveText('Pour jouer encore, faites-la repartir.')
  })
}

test('640 × 360, clavier : la phrase masquée à l’œil reste dans le mot, pour le lecteur d’écran (#184)', async ({ page }) => {
  await page.clock.install()
  await ouvrir(page, 'clavier', 640, 360)
  await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
  await page.clock.runFor(6 * 60_000)
  expect(await page.locator('.arretee-seule').ariaSnapshot()).toContain('faites-la repartir')
  expect((await boite(page, '.arretee-seule .encore')).width).toBeLessThanOrEqual(1)
})
