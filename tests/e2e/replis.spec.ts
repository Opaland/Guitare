import { expect, test, vraieGuitare } from './banc'
import { microRefuse } from './faux-micro'
import { choisirLesGommettes } from './gommettes'

// Ces parcours portent sur les sept gommettes ; le piano de la famille est dans reperes.spec.ts.
test.beforeEach(choisirLesGommettes)

test.beforeEach(({ page }) => vraieGuitare(page))

test('coin des parents : la séance d’abord, ce qui ne sert qu’une fois est plié, et tout s’ouvre d’un geste (lot 23)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./#/parents')
  await expect(page.getByTestId('seance-du-jour')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThan(4 * 844)
  for (const [titre, dedans] of [
    ['Les gommettes', /Collez une gommette sur chaque touche blanche/],
    ['À 4 ans, ce qui marche', /Une fausse note n'est pas une faute/],
    ["Sur l'écran d'accueil du téléphone", /Ouverte seulement dans Safari, l'iPhone peut les effacer/],
  ] as const) {
    const pli = page.locator('summary', { has: page.getByRole('heading', { name: titre, exact: true }) })
    await expect(page.getByText(dedans), titre).toBeHidden()
    expect((await pli.boundingBox())!.height, titre).toBeGreaterThanOrEqual(48)
    await pli.click()
    await expect(page.getByText(dedans), titre).toBeVisible()
  }
  // Plié, l'essentiel de l'installation se lit quand même : sans elle, l'iPhone peut tout effacer.
  await page.reload()
  await expect(page.getByText("Installez-la avant de commencer : l'application garde alors ses étoiles.", { exact: true })).toBeVisible()
  await expect(page.getByText(/^Une fois ouverte, l'application marche sans réseau.*rien n'est enregistré/)).toBeVisible()
})

test('un lien vers les gommettes les trouve dépliées, même refermées entre-temps (lot 23)', async ({ page }) => {
  await page.goto('./#/parents')
  await page.evaluate(() => localStorage.setItem('doremi.seances', '[1]'))
  await page.reload()
  const texte = page.getByText(/Collez une gommette sur chaque touche blanche/)
  const voir = page.getByTestId('seance-du-jour').getByRole('link', { name: 'Voir où coller' })
  for (let fois = 0; fois < 2; fois++) {
    await expect(texte).toBeHidden()
    await voir.click()
    await expect(texte).toBeVisible()
    await expect(page.locator('#t-gommettes')).toBeInViewport()
    await page.locator('summary', { has: page.locator('#t-gommettes') }).click()
  }
})

test.describe('application installée', () => {
  test('l’installation n’est plus proposée (lot 23)', async ({ page }) => {
    await page.addInitScript(() => {
      const vrai = window.matchMedia.bind(window)
      window.matchMedia = (q) => (q.includes('standalone') ? ({ ...vrai(q), matches: true } as MediaQueryList) : vrai(q))
    })
    await page.goto('./#/parents')
    await expect(page.getByRole('heading', { name: 'À 4 ans, ce qui marche' })).toBeVisible()
    await expect(page.getByRole('heading', { name: "Sur l'écran d'accueil du téléphone" })).toHaveCount(0)
    // Le micro refusé : les gestes de l'application installée, pas ceux du navigateur.
    await microRefuse(page)
    await page.goto('./#/guitare')
    await page.reload()
    await page.getByRole('button', { name: 'Écouter la guitare' }).click()
    const alerte = page.getByRole('alert')
    await expect(alerte.locator('ol li')).toHaveCount(3)
    await expect(alerte).toContainText('Réglages de l’appareil')
    await expect(alerte).not.toContainText('cadenas')
    await expect(alerte).not.toContainText('Toujours refusé')
  })
})

test('iPhone, application installée : les étoiles gagnées dans Safari ne suivent pas, cela se lit encore (revue du lot 23, Cédric)', async ({ browser, baseURL }) => {
  const contexte = await browser.newContext({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', baseURL })
  const page = await contexte.newPage()
  await page.goto('./#/parents')
  const phrase = page.getByText(/étoiles gagnées dans Safari avant l'installation/)
  await expect(page.getByRole('heading', { name: 'Repartir de zéro' })).toBeVisible()
  await expect(phrase).toHaveCount(0)
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
  await page.reload()
  await expect(phrase).toBeVisible()
  await contexte.close()
})

test('micro refusé dans le navigateur : des gestes numérotés, sur l’accordeur comme sur un morceau (lot 23)', async ({ page }) => {
  await microRefuse(page)
  for (const [route, bouton] of [['guitare', 'Écouter la guitare'], ['morceaux/coucou', 'Jouer sur le vrai clavier']] as const) {
    await page.goto(`./#/${route}`)
    await page.getByRole('button', { name: bouton }).click()
    const alerte = page.getByRole('alert')
    await expect(alerte, route).toContainText('Le micro est refusé')
    await expect(alerte, route).toContainText('il faut autoriser le micro')
    await expect(alerte.locator('ol li'), route).toHaveCount(3)
    await expect(alerte, route).toContainText('cadenas')
    // Si le téléphone lui-même refuse le micro au navigateur, c'est ailleurs : dit après, à part.
    await expect(alerte, route).toContainText('Toujours refusé ? Ouvrez les Réglages de l’appareil')
  }
})

test('« Quelles gommettes coller ? », sous les morceaux, ouvre la carte des gommettes (revue du lot 23)', async ({ page }) => {
  await page.goto('./#/morceaux')
  await page.getByRole('link', { name: /Quelles gommettes coller/ }).click()
  await expect(page.getByText(/Collez une gommette sur chaque touche blanche/)).toBeVisible()
  await expect(page.locator('#t-gommettes')).toBeInViewport()
})

test('micro refusé, texte à 200 % : l’alerte se lit par son début (revue du lot 23)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await microRefuse(page)
  for (const [route, bouton] of [['guitare', 'Écouter la guitare'], ['morceaux/coucou', 'Jouer sur le vrai clavier']] as const) {
    await page.goto(`./#/${route}`)
    await page.addStyleTag({ content: 'html { font-size: 32px !important; }' })
    await page.getByRole('button', { name: bouton }).click()
    await expect(page.getByRole('heading', { name: 'Le micro est refusé' }), route).toBeInViewport()
  }
})

test('la flèche d’une carte dit si elle est ouverte, et ne déborde pas sur le pli du dedans (relecture du lot 23)', async ({ page }) => {
  await page.goto('./#/parents')
  const fleche = () => page.locator('summary', { has: page.locator('#t-gommettes') }).evaluate((e) => getComputedStyle(e, '::after').transform)
  const fermee = await fleche()
  await page.locator('#t-gommettes').click()
  expect(await fleche()).not.toBe(fermee)
  // Le pli du dedans garde le triangle du navigateur, qui tourne tout seul.
  const dedans = page.locator('.mes-couleurs > summary')
  expect(await dedans.evaluate((e) => getComputedStyle(e, '::after').content)).toBe('none')
  expect(await dedans.evaluate((e) => getComputedStyle(e).display)).toBe('list-item')
})
