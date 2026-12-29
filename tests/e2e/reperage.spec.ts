import { expect, test } from './banc'

// Lot 39 : se repérer (ticket 118) et les restes de la nouvelle allure (ticket 119).

const barre = (page: import('@playwright/test').Page) => page.getByRole('navigation', { name: 'Se repérer' })

for (const [route, ici] of [['', 'Jouer'], ['instruments', 'Instruments'], ['parents', 'Parents']] as const) {
  test(`#/${route} : la barre du bas mène partout et dit où l’on est`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await page.goto(`./#/${route}`)
    await expect(barre(page).getByRole('link')).toHaveText(['Jouer', 'Instruments', 'Parents'])
    await expect(barre(page).locator('[aria-current="page"]')).toHaveText(ici)
    await expect(barre(page)).toBeInViewport({ ratio: 1 })
    for (const lien of await barre(page).getByRole('link').all()) expect((await lien.boundingBox())!.height).toBeGreaterThanOrEqual(48)
  })
}

test('les écrans où l’on joue ou accorde n’ont pas de barre', async ({ page }) => {
  for (const route of ['morceaux', 'morceaux/coucou', 'jouer', 'oreille', 'accords', 'guitare', 'piano']) {
    await page.goto(`./#/${route}`)
    await page.locator('main').waitFor()
    await expect(barre(page), route).toHaveCount(0)
  }
})

test('l’accueil de l’enfant n’a plus de bouton de parent au milieu des jeux', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('.tuile')).toHaveCount(4)
  await expect(page.locator('.outil, .lien-parents')).toHaveCount(0)
})

test('« Instruments » mène à la guitare et au piano, et « Retour » y revient', async ({ page }) => {
  await page.goto('./')
  await barre(page).getByRole('link', { name: 'Instruments' }).click()
  for (const nom of [/La guitare-jouet/, /Vérifier le piano/]) {
    await page.getByRole('link', { name: nom }).click()
    await page.getByRole('link', { name: 'Retour' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Instruments')
  }
})

test('en texte à 200 %, à 360 px, la barre garde ses trois mots entiers', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./')
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  for (const lien of await barre(page).getByRole('link').all()) {
    expect(await lien.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true)
    await expect(lien).toBeInViewport({ ratio: 1 })
  }
})

test('en texte à 200 %, à 320 px, aucun titre de page n’est coupé au milieu d’un mot', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  for (const route of ['morceaux/mi-re-do', 'morceaux/dodo-lenfant-do', 'morceaux', 'accords', 'guitare', 'piano', 'parents', 'instruments', 'oreille', 'jouer']) {
    await page.goto(`./#/${route}`)
    await page.locator('h1').waitFor()
    await page.addStyleTag({ content: 'html { font-size: 200% }' })
    const coupes = await page.locator('h1').evaluate((h1) => {
      const texte = h1.firstChild as Text
      return [...texte.data.matchAll(/[^\s-]+/g)].filter((m) => {
        const r = document.createRange()
        r.setStart(texte, m.index)
        r.setEnd(texte, m.index + m[0].length)
        return new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size > 1
      }).map((m) => m[0])
    })
    expect(coupes, route).toEqual([])
  }
})

/** La couleur d’un point d’une image PNG, lue par le navigateur. */
async function couleur(page: import('@playwright/test').Page, png: Buffer, x: number, y: number): Promise<number[]> {
  return page.evaluate(async ([donnees, x, y]) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${donnees}`)).blob())
    const toile = new OffscreenCanvas(image.width, image.height).getContext('2d')!
    toile.drawImage(image, 0, 0)
    return [...toile.getImageData(x as number, y as number, 1, 1).data].slice(0, 3)
  }, [png.toString('base64'), x, y] as const)
}

test('sur un grand écran, le bandeau et son liseré vont d’un bord à l’autre, sans défilement de côté', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('./#/morceaux')
  const b = (await page.locator('.entete').boundingBox())!
  const png = await page.screenshot({ scale: 'css' })
  for (const x of [4, 1260]) {
    expect(await couleur(page, png, x, 20), `bleu à ${x}`).toEqual([0x2f, 0x62, 0x94])
    expect(await couleur(page, png, x, Math.floor(b.y + b.height) - 3), `bois à ${x}`).toEqual([0xf2, 0xd9, 0xb0])
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
})

test('l’onglet choisi ne ressemble pas au bouton d’action', async ({ page }) => {
  await page.goto('./#/piano')
  const fond = (s: string) => page.locator(s).first().evaluate((e) => getComputedStyle(e).backgroundColor)
  expect(await fond('.onglet[aria-current="page"]')).not.toBe(await fond('.bouton'))
})

test('les icônes installées ont le fond de l’application', async ({ page, request }) => {
  await page.goto('./')
  for (const nom of ['icone-180', 'icone-192', 'icone-512', 'icone-masque-512']) {
    const png = await (await request.get(`./icones/${nom}.png`)).body()
    expect(await couleur(page, png, 2, 100), nom).toEqual([0xee, 0xf4, 0xfb])
  }
})
