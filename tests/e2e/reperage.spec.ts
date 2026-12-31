import { deplier, expect, test } from './banc'

// Lot 39 : se repérer (ticket 118) et les restes de la nouvelle allure (ticket 119).

const barre = (page: import('@playwright/test').Page) => page.getByRole('navigation', { name: 'Se repérer' })

for (const [route, ici] of [['', 'Jouer'], ['instruments', 'Instruments'], ['parents', 'Parents']] as const) {
  test(`#/${route} : la barre du bas mène partout et dit où l’on est`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await page.goto(`./#/${route}`)
    await expect(barre(page).getByRole('link')).toHaveText(['Jouer', 'Instruments', 'Parents'])
    await expect(barre(page).locator('[aria-current="page"]')).toHaveText(ici)
    // À un pixel près : la CI pose une barre collée à 0,47 px sous le bord, ce que personne ne voit.
    const b = (await barre(page).boundingBox())!
    expect(b.y).toBeGreaterThanOrEqual(0)
    expect(b.y + b.height).toBeLessThanOrEqual(641)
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
  await expect(page.locator('.instrument, .lien-parents')).toHaveCount(0)
  // La séance, les quatre jeux et la barre : aucun autre lien.
  const liens = await page.locator('main a').evaluateAll((l) => l.map((a) => a.getAttribute('href')))
  expect(liens).toEqual(['#/parents', '#/morceaux', '#/jouer', '#/oreille', '#/accords', '#/', '#/instruments', '#/parents'])
})

test('« Instruments » mène à la guitare et au piano, et « Retour » y revient', async ({ page }) => {
  await page.goto('./')
  await barre(page).getByRole('link', { name: 'Instruments' }).click()
  for (const nom of [/Jouer avec la guitare-jouet/, /Vérifier le piano/]) {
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
    const lignes = await lien.evaluate((e) => {
      const r = document.createRange()
      r.selectNodeContents(e)
      return new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size
    })
    expect(lignes, await lien.innerText()).toBe(1)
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
  expect(await couleur(page, png, 4, Math.floor(b.y + b.height) + 30), 'fond sous le bandeau').toEqual([0xee, 0xf4, 0xfb])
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

test('dans « Instruments », le lien des dessins mène aux gommettes, et la guitare a son dessin', async ({ page }) => {
  await page.goto('./#/instruments')
  await expect(page.locator('.lien-parents')).toHaveAttribute('href', '#/parents/gommettes?de=instruments')
  await expect(page.locator('.instrument').first().locator('.dessin-guitare')).toBeVisible()
})

test('le choix appuyé, sur les accords, est au bleu du manche', async ({ page }) => {
  await page.goto('./#/accords')
  await expect(page.locator('.onglet[aria-pressed="true"]').first()).toHaveCSS('background-color', 'rgb(47, 98, 148)')
})

test('sur une page courte, la barre est tout de même en bas de l’écran (revue du lot 39)', async ({ page }) => {
  for (const [largeur, hauteur, route] of [[360, 640, 'instruments'], [768, 1024, ''], [1280, 800, 'instruments']] as const) {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await page.goto(`./#/${route}`)
    const b = (await barre(page).boundingBox())!
    expect(Math.abs(b.y + b.height - hauteur), `${largeur} × ${hauteur} #/${route}`).toBeLessThanOrEqual(1)
  }
})

test('à 360 × 640, la barre ne recouvre aucun des quatre jeux (revue du lot 39)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./')
  const haut = (await barre(page).boundingBox())!.y
  for (const tuile of await page.locator('.tuile').all()) {
    const t = (await tuile.boundingBox())!
    expect(t.y + t.height).toBeLessThanOrEqual(haut)
  }
})

test('la version ouverte se lit en entier au-dessus de la barre (revue du lot 39)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./')
  await page.locator('.version-appli summary').click()
  const dernier = page.locator('.version-appli li').last()
  await expect.poll(async () => {
    const l = (await dernier.boundingBox())!
    return l.y + l.height - (await barre(page).boundingBox())!.y
  }).toBeLessThanOrEqual(0)
})

test('au clavier, rien de ce qui prend le focus ne reste sous la barre (revue du lot 39)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/parents')
  await page.locator('h1').waitFor()
  // Pliée depuis le lot 41 : ouverte, la liste donne de quoi faire vingt-cinq pas.
  await deplier(page, 'seances')
  const caches: string[] = []
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab')
    const sous = await page.evaluate(async () => {
      // La barre remonte l'élément à l'image suivante : on mesure après elle (relecture de la 0.30.1).
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const e = document.activeElement as HTMLElement
      const b = document.querySelector('.barre')!
      return b.contains(e) || e.getBoundingClientRect().bottom <= b.getBoundingClientRect().top + 1 ? '' : (e.textContent ?? e.tagName).slice(0, 30)
    })
    if (sous) caches.push(sous)
  }
  expect(caches).toEqual([])
})

test('un élément qui prend le focus sous la barre remonte, même si le navigateur ne défile pas (WebKit)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/parents')
  // Ouverte au clavier : après un toucher, WebKit ne tient plus le focus suivant pour un focus de clavier.
  await page.locator('summary', { has: page.locator('#t-essai') }).focus()
  await page.keyboard.press('Enter')
  const cible = page.getByRole('link', { name: 'Faire l\'essai' })
  await cible.waitFor()
  // Une touche d'abord : le focus qui suit est un focus de clavier.
  await page.keyboard.press('Shift')
  // WebKit laisse en place un élément déjà en partie visible : on le pose à cheval sur la barre.
  const sous = await cible.evaluate((e) => {
    const haut = document.querySelector('.barre')!.getBoundingClientRect().top
    window.scrollBy(0, e.getBoundingClientRect().bottom - haut - 30)
    const depasse = e.getBoundingClientRect().bottom - haut
    ;(e as HTMLElement).focus({ preventScroll: true })
    return depasse
  })
  // Il était bien sous la barre au moment de prendre le focus.
  expect(sous).toBeGreaterThan(20)
  await expect.poll(async () => (await cible.boundingBox())!.y + (await cible.boundingBox())!.height - (await barre(page).boundingBox())!.y).toBeLessThanOrEqual(1)
})

test('sur un grand écran, la barre va d’un bord à l’autre, ses trois liens au centre, sans défilement de côté (#126)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  for (const route of ['', 'instruments', 'parents']) {
    await page.goto(`./#/${route}`)
    const b = (await barre(page).boundingBox())!
    const png = await page.screenshot({ scale: 'css' })
    for (const x of [4, 640, 1260]) {
      expect(await couleur(page, png, x, Math.floor(b.y) + 1), `trait à ${x}, #/${route}`).toEqual([0xd5, 0xdd, 0xed])
      expect(await couleur(page, png, x, 796), `fond à ${x}, #/${route}`).toEqual([0xff, 0xff, 0xff])
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
    const liens = await barre(page).getByRole('link').all()
    const premier = (await liens[0]!.boundingBox())!
    const dernier = (await liens[2]!.boundingBox())!
    const largeur = await page.evaluate(() => document.documentElement.clientWidth)
    expect(Math.abs(premier.x + dernier.x + dernier.width - largeur)).toBeLessThanOrEqual(2)
    expect(dernier.x + dernier.width - premier.x).toBeLessThanOrEqual(760)
  }
})

test('avec la marge de sécurité de l’iPhone, les mots de la barre restent au-dessus et son fond descend jusqu’au bord (#126)', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'la marge ne se simule que dans Chromium')
  const cdp = await context.newCDPSession(page)
  for (const [largeur, hauteur, bas] of [[390, 844, 34], [844, 390, 21]] as const) {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: bas } })
    for (const route of ['', 'instruments', 'parents']) {
      await page.goto(`./#/${route}`)
      await page.locator('h1').waitFor()
      expect(await page.evaluate(() => getComputedStyle(document.body).paddingBottom), 'la marge est bien simulée').toBe(`${bas}px`)
      // En haut de la page, où la barre est collée à l'écran, puis tout au bout. Couché, elle n'est qu'au bout.
      for (const fin of hauteur > 450 ? [false, true] : [true]) {
        await page.evaluate((f) => window.scrollTo(0, f ? document.documentElement.scrollHeight : 0), fin)
        const quand = `#/${route}, ${largeur} px, ${fin ? 'au bout' : 'en haut'}`
        for (const lien of await barre(page).getByRole('link').all()) {
          const l = (await lien.boundingBox())!
          expect(l.y + l.height, quand).toBeLessThanOrEqual(hauteur - bas + 1)
          expect(l.height, quand).toBeGreaterThanOrEqual(48)
        }
        const b = (await barre(page).boundingBox())!
        expect(Math.abs(b.y + b.height - hauteur), quand).toBeLessThanOrEqual(1)
        const png = await page.screenshot({ scale: 'css' })
        for (const x of [2, largeur - 2]) expect(await couleur(page, png, x, hauteur - 2), quand).toEqual([0xff, 0xff, 0xff])
      }
    }
  }
})

test('ce qu’on amène à l’écran s’arrête au-dessus de la barre et de la marge de l’iPhone ; avec l’annonce, la barre rend cette marge (#126)', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'la marge ne se simule que dans Chromium')
  await page.setViewportSize({ width: 390, height: 844 })
  const cdp = await context.newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: 34 } })
  await page.goto('./#/parents')
  const hauteur = (await barre(page).boundingBox())!.height
  const arret = () => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom))
  // La barre mesure la marge comprise : 34 px de moins, et la dernière ligne passerait dessous.
  expect(hauteur).toBeGreaterThan(56 + 34)
  expect(await arret()).toBeGreaterThanOrEqual(hauteur)
  // L'annonce, collée au bas de l'écran, porte la marge à la place de la barre.
  await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<div class="nouveaute"></div>'))
  await expect(barre(page)).toHaveCSS('padding-bottom', '0px')
  await expect(barre(page)).toHaveCSS('margin-bottom', '0px')
})
