import type { Page } from '@playwright/test'
import { expect, test, vraieGuitare } from './banc'
import { fauxMicro, jouer } from './faux-micro'
import { morceau } from '../../src/core/morceaux'

/** Lot 26 : texte agrandi (Mamie Odile) et petit écran, ce que l'enfant doit toucher reste là. */

async function ouvrir(page: Page, route: string, grossissement: number, largeur = 360, hauteur = 640): Promise<void> {
  await page.setViewportSize({ width: largeur, height: hauteur })
  await page.goto(`./#/${route}`)
  await page.locator('h1').waitFor()
  await page.addStyleTag({ content: `html { font-size: ${grossissement}% !important; }` })
}

const JEUX = [
  ['oreille', '.animal'],
  ['oreille/echo', '.clavier button'],
  ['oreille/tambour', '.tambour'],
] as const

for (const taille of [150, 200]) {
  for (const [route, cible] of JEUX) {
    test(`${route} à ${taille} % : après « Commencer », le bouton d’écoute et la cible sont ensemble à l’écran (#90)`, async ({ page }) => {
      await ouvrir(page, route, taille)
      await page.getByRole('button', { name: 'Commencer : écouter' }).click()
      await expect(page.getByRole('button', { name: 'Réécouter' })).toBeInViewport({ ratio: 1 })
      for (const l of await page.locator(cible).all()) await expect(l).toBeInViewport({ ratio: 0.98 })
    })
  }

  test(`ronde magique à ${taille} % : la touche à jouer et l’accord en cours sont ensemble à l’écran (#91)`, async ({ page }) => {
    await ouvrir(page, 'accords', taille)
    await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
    await expect(page.locator('.clavier .touche.en-avant')).toBeInViewport({ ratio: 0.98 })
    await expect(page.locator('.accord.choisi')).toBeInViewport({ ratio: 0.98 })
    await expect(page.getByRole('button', { name: 'Stop' })).toBeInViewport({ ratio: 0.98 })
  })
}

test('à 100 %, lancer un jeu ou la ronde ne fait pas glisser la page quand tout tient déjà', async ({ page }) => {
  await ouvrir(page, 'oreille', 100)
  await page.getByRole('button', { name: 'Commencer : écouter' }).click()
  await expect(page.getByRole('button', { name: 'Réécouter' })).toBeVisible()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

test('accords à 320 px : les touches vont d’un bord à l’autre, sans défilement de côté (#92)', async ({ page }) => {
  await ouvrir(page, 'accords', 100, 320, 568)
  const boite = (await page.locator('.clavier .touche.blanche').first().boundingBox())!
  // Sept touches ne peuvent pas faire 48 px sur 320 px : 45 px est le mieux (limite écrite dans docs/LOTS.md).
  expect(boite.width).toBeGreaterThanOrEqual(45)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})


test('morceau de guitare au micro : si rien n’avance, le parent a une issue vers l’accordeur (#89)', async ({ page }) => {
  await vraieGuitare(page)
  await fauxMicro(page, [{ midi: 64.4, debut: 0.5, duree: 3 }])
  await page.goto('./#/morceaux/petit-train')
  await expect(page.getByTestId('rien-n-avance')).toHaveCount(0)
  await page.getByRole('button', { name: 'Jouer sur la vraie guitare' }).click()
  const aide = page.getByTestId('rien-n-avance')
  // Pas tout de suite : la note à jouer garde sa place tant que rien ne bloque.
  await expect(page.getByTestId('entendu')).toBeVisible()
  await expect(aide).toHaveCount(0)
  await expect(aide).toBeVisible({ timeout: 12_000 })
  await expect(aide.getByRole('button', { name: 'Jouer à l’écran' })).toBeVisible()
  // Visible sans chercher : avant tout clic, qui ferait défiler tout seul (revue du lot 26).
  await expect(aide).toBeInViewport({ ratio: 1 })
  await aide.getByRole('link', { name: 'Vérifier la guitare' }).click()
  await expect(page).toHaveURL(/#\/guitare\?de=morceaux%2Fpetit-train$/)
})

// Relecture du lot 26 : à la guitare ou téléphone couché, la page glissait jusqu'à cacher « Stop ».
for (const [largeur, hauteur, taille, instrument] of [
  [360, 640, 150, 'À la guitare'],
  [360, 640, 200, 'À la guitare'],
  [640, 360, 100, 'Au clavier'],
  [640, 360, 100, 'À la guitare'],
  [844, 390, 100, 'Au clavier'],
] as const) {
  test(`ronde ${instrument.toLowerCase()}, ${largeur} × ${hauteur} à ${taille} % : « Stop » et l’accord en cours restent à l’écran`, async ({ page }) => {
    await ouvrir(page, 'accords', taille, largeur, hauteur)
    await page.getByRole('button', { name: instrument }).click()
    await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
    await expect(page.locator('.accord.choisi')).toBeInViewport({ ratio: 0.98 })
    await expect(page.getByRole('button', { name: 'Stop' })).toBeInViewport({ ratio: 0.98 })
    if (instrument === 'Au clavier') await expect(page.locator('.clavier .touche.en-avant')).toBeInViewport({ ratio: 0.9 })
    // À 200 %, les accords et « Stop » remplissent l'écran : le diagramme suit dessous.
    else if (taille < 200) await expect(page.locator('.diagramme')).toBeInViewport({ ratio: 0.1 })
  })
}

test('changer d’instrument pendant la ronde : le bouton touché reste sous le doigt', async ({ page }) => {
  await ouvrir(page, 'accords', 150)
  await page.addStyleTag({ content: '* { overflow-anchor: none !important; }' })
  await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
  const guitare = page.getByRole('button', { name: 'À la guitare' })
  await guitare.scrollIntoViewIfNeeded()
  const avant = (await guitare.boundingBox())!.y
  await guitare.click()
  await expect(guitare).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(async () => Math.abs((await guitare.boundingBox())!.y - avant)).toBeLessThanOrEqual(2)
})

test('un morceau de guitare fini au micro ne dit plus que rien n’avance', async ({ page }) => {
  await vraieGuitare(page)
  const notes = morceau('grosse-voix-petite-voix')!.lignes.flat()
  await fauxMicro(page, [])
  await page.goto('./#/morceaux/grosse-voix-petite-voix')
  await page.getByRole('button', { name: 'Jouer sur la vraie guitare' }).click()
  // Rien n'est joué : l'aide apparaît, puis le morceau se joue.
  await expect(page.getByTestId('rien-n-avance')).toBeVisible({ timeout: 20_000 })
  for (const [i, n] of notes.entries()) {
    await jouer(page, { midi: n.midi })
    if (i < notes.length - 1) await expect(page.locator('.ronde-faite')).toHaveCount(i + 1)
  }
  await expect(page.getByTestId('bravo')).toBeVisible()
  await expect(page.getByTestId('rien-n-avance')).toHaveCount(0)
})

// Vérification des tests du lot 26 : ce que rien ne tenait encore.
test('le conseil d’accorder ne s’affiche pas sur un morceau de piano', async ({ page }) => {
  await fauxMicro(page, [])
  await page.goto('./#/morceaux/coucou')
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect(page.getByTestId('rien-n-avance')).toBeVisible({ timeout: 12_000 })
  await expect(page.getByTestId('rien-n-avance').getByRole('link')).toHaveText('Vérifier le clavier')
})

test('texte agrandi : après « Stop », le dessin reste devant les choix, rien ne saute', async ({ page }) => {
  // À la guitare, à 360 × 612 : depuis les lots 53 et 58, à 360 × 640, le dessin et les accords tiennent ensemble sans changer l'ordre.
  await ouvrir(page, 'accords/do/guitare', 200, 360, 612)
  const ordre = () => page.locator('.page .choix, .page .centre-diagramme').evaluateAll((l) => l.map((e) => e.className.split(' ').pop()))
  expect(await ordre()).toEqual(['choix', 'centre-diagramme'])
  await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
  await page.getByRole('button', { name: 'Stop' }).click()
  expect(await ordre()).toEqual(['centre-diagramme', 'choix'])
})

test('téléphone couché à la guitare, ronde lancée : le diagramme est à côté des accords', async ({ page }) => {
  await ouvrir(page, 'accords', 100, 844, 390)
  await page.getByRole('button', { name: 'À la guitare' }).click()
  await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
  const accords = (await page.locator('section[aria-labelledby="t-ronde"]').boundingBox())!
  const diagramme = (await page.locator('.centre-diagramme').boundingBox())!
  expect(diagramme.x).toBeGreaterThanOrEqual(accords.x + accords.width)
})

test('à 100 %, la ronde lancée ne fait pas glisser la page quand tout tient déjà', async ({ page }) => {
  await ouvrir(page, 'accords', 100, 390, 844)
  await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

test('au-dessus de 340 px, les touches des accords gardent leur marge', async ({ page }) => {
  await ouvrir(page, 'accords', 100)
  expect((await page.locator('.clavier-large').boundingBox())!.x).toBeGreaterThanOrEqual(5)
})

test('à 100 %, après une ronde, les choix restent à leur place (revue du lot 26)', async ({ page }) => {
  await ouvrir(page, 'accords', 100)
  const choix = page.getByRole('button', { name: 'À la guitare' })
  await page.getByRole('button', { name: 'À la guitare' }).click()
  await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(choix).toBeInViewport({ ratio: 1 })
})

test('téléphone couché : lancer la ronde ne fait pas sauter « Stop », les cinq accords sur une ligne', async ({ page }) => {
  await ouvrir(page, 'accords', 100, 640, 360)
  const avant = (await page.getByRole('button', { name: 'Faire tourner la ronde' }).boundingBox())!
  await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
  const stop = (await page.getByRole('button', { name: 'Stop' }).boundingBox())!
  expect(Math.abs(stop.y - avant.y)).toBeLessThanOrEqual(2)
  const hauts = await page.locator('.ronde-magique .accord:not(.choisi)').evaluateAll((l) => new Set(l.map((e) => Math.round(e.getBoundingClientRect().top))).size)
  expect(hauts).toBe(1)
  expect((await page.locator('.ronde-magique .accord').first().boundingBox())!.width).toBeGreaterThanOrEqual(48)
})

for (const taille of [100, 150]) {
  test(`morceau de piano au micro, texte à ${taille} % : l’aide se voit et « Écouter » reste à l’écran (#97)`, async ({ page }) => {
    await fauxMicro(page, [])
    await ouvrir(page, 'morceaux/coucou', taille, 360, 640)
    // La police large de la CI : sous WebKit, « Écouter » sortait de 11 px à 150 % (lot 64).
    await page.addStyleTag({ content: "body { font-family: 'DejaVu Sans' !important; }" })
    await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
    const aide = page.getByTestId('rien-n-avance')
    await expect(page.getByTestId('entendu')).toBeVisible()
    await expect(aide).toHaveCount(0)
    await expect(aide).toBeVisible({ timeout: 12_000 })
    // Avant tout clic, qui ferait défiler tout seul.
    await expect(aide).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('button', { name: 'Écouter' })).toBeInViewport({ ratio: 0.98 })
    expect((await aide.getByRole('link').boundingBox())!.height).toBeGreaterThanOrEqual(48)
    await aide.getByRole('link', { name: 'Vérifier le clavier' }).click()
    await expect(page).toHaveURL(/#\/piano\/controle\?de=morceaux%2Fcoucou$/)
  })
}

test('l’aide s’efface dès que l’enfant avance', async ({ page }) => {
  await vraieGuitare(page)
  const premiere = morceau('petit-train')!.lignes[0]![0]!
  await fauxMicro(page, [{ midi: premiere.midi, debut: 11, duree: 0.8 }])
  await page.goto('./#/morceaux/petit-train')
  await page.getByRole('button', { name: 'Jouer sur la vraie guitare' }).click()
  await expect(page.getByTestId('rien-n-avance')).toBeVisible({ timeout: 10_500 })
  await expect(page.getByTestId('rien-n-avance')).toHaveCount(0, { timeout: 8_000 })
})

test('pendant « Écouter », le temps ne compte pas : pas d’aide', async ({ page }) => {
  await fauxMicro(page, [])
  await page.goto('./#/morceaux/a-la-claire-fontaine')
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await page.getByRole('button', { name: 'Écouter' }).click()
  await page.waitForTimeout(10_000)
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible()
  await expect(page.getByTestId('rien-n-avance')).toHaveCount(0)
})

test('un clavier déjà appris : quand rien n’avance, on propose de refaire le contrôle, plus de l’apprendre (#137)', async ({ page }) => {
  await fauxMicro(page, [])
  await page.goto('./#/morceaux/coucou')
  await page.evaluate(() => localStorage.setItem('doremi.clavier', '{"hz":[277.2,307.6,343.2,370,420.1,468.9,520.3]}'))
  await page.reload()
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect(page.getByTestId('rien-n-avance')).toBeVisible({ timeout: 12_000 })
  await expect(page.getByTestId('rien-n-avance').getByRole('link')).toHaveText('Refaire le contrôle')
})

for (const [route, onglets] of [['piano', 2], ['piano/controle', 2], ['oreille', 3], ['accords', 4], ['parents/essai', 15], ['instruments', 3], ['parents', 3], ['', 3]] as const) for (const police of ['celle du poste', 'DejaVu Sans']) {
  test(`${route || 'accueil'} à 360 px, police ${police} : aucun mot d’onglet n’est coupé, jusqu’à 200 % (#154)`, async ({ page }) => {
    await ouvrir(page, route, 100)
    if (police !== 'celle du poste') await page.addStyleTag({ content: `body { font-family: '${police}', sans-serif !important; }` })
    await expect(page.locator('.onglet, .barre a').nth(onglets - 1)).toBeAttached()
    for (const taille of [100, 130, 150, 175, 200]) {
      await page.addStyleTag({ content: `html { font-size: ${taille}% !important; }` })
      const coupes = await page.locator('.onglet, .barre a').evaluateAll((l) =>
        l.flatMap((e) => {
          const mots: string[] = []
          const boite = e.getBoundingClientRect()
          const visite = document.createTreeWalker(e, NodeFilter.SHOW_TEXT)
          for (let n = visite.nextNode(); n; n = visite.nextNode()) {
            for (const m of n.textContent!.matchAll(/[\p{L}\p{N}'’]+/gu)) {
              const r = document.createRange()
              r.setStart(n, m.index)
              r.setEnd(n, m.index + m[0].length)
              const mot = r.getBoundingClientRect()
              // Coupé en deux lignes, ou qui sort de son onglet.
              if (new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size > 1 || mot.left < boite.left || mot.right > boite.right) mots.push(m[0])
            }
          }
          return mots
        }),
      )
      expect.soft(coupes, `texte à ${taille} %`).toEqual([])
      expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `texte à ${taille} %`).toBeLessThanOrEqual(0)
    }
  })
}

test('vérifier le piano à 100 % : les deux onglets restent côte à côte (#154)', async ({ page }) => {
  await ouvrir(page, 'piano', 100)
  const hauts = await page.locator('.onglet').evaluateAll((l) => l.map((e) => e.getBoundingClientRect().top))
  expect(new Set(hauts).size).toBe(1)
})
