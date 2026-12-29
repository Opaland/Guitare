import { instrumentsPrets } from './oreilles'
import { expect, test, vraieGuitare } from './banc'
import { choisirLesGommettes } from './gommettes'

test('les quatre accords magiques, à l’enfant puis au parent, au clavier puis à la guitare', async ({ page }) => {
  await choisirLesGommettes({ page })
  await page.goto('./')
  await page.getByRole('link', { name: /Accords magiques/ }).click()
  const chef = page.getByTestId('chef')
  await expect(chef).toContainText('Do majeur')
  await expect(chef).toContainText('la touche Do (rouge), celle du dessin')

  await page.getByRole('button', { name: 'Sol majeur, bleu' }).click()
  await expect(chef).toContainText('Sol majeur')
  await expect(chef.getByRole('img', { name: 'Sol, bleu' })).toBeVisible()

  await page.getByRole('button', { name: 'Version parent' }).click()
  await expect(chef).toContainText('Trois touches ensemble : Ré, Sol, Si')

  await page.getByRole('button', { name: 'À la guitare' }).click()
  await expect(page.getByRole('img', { name: /^Sol majeur, version parent — corde 6 : case 3, corde 5 : case 2, corde 4 : à vide/ })).toBeVisible()

  await page.getByRole('button', { name: 'Version enfant' }).click()
  await expect(page.getByRole('img', { name: /version enfant — corde 6 : ne pas gratter.*corde 1 : case 3$/ })).toBeVisible()
  await expect(chef).toContainText('Le doigt de l’autre main : il essaie, sinon vous le posez pour lui.')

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
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
})

// —— Revue de personas du lot 4 ——

test('sur un petit téléphone (360 × 640), les touches de l’accord sont à l’écran sans faire défiler, et font 48 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/accords')
  const touches = page.getByRole('group', { name: 'Les touches de l\'accord' }).locator('button.blanche')
  await expect(touches).toHaveCount(7)
  for (let i = 0; i < 7; i++) {
    const b = (await touches.nth(i).boundingBox())!
    expect(b.width).toBeGreaterThanOrEqual(48)
    expect(b.y + b.height).toBeLessThanOrEqual(640)
  }
  // Même pendant que la ronde tourne (une ligne de battements en plus).
  await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
  const derniere = (await touches.nth(6).boundingBox())!
  expect(derniere.y + derniere.height).toBeLessThanOrEqual(640)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
})

test('le Fa est dessiné avec son barré : un seul doigt couché sur deux cordes', async ({ page }) => {
  await page.goto('./#/accords/fa/guitare')
  // Deux doigts dont un couché : c'est la main du parent (revue globale, Cl1).
  await expect(page.getByTestId('chef')).toContainText('Les doigts de l’autre main, c’est vous qui les posez.')
  await expect(page.getByText(/c’est vous qui les posez ; sinon, gardez-le pour plus tard/)).toBeVisible()
  await expect(page.getByRole('img', { name: /^Fa majeur, version enfant — .*un seul doigt couché sur les deux cordes de la case 1$/ })).toBeVisible()
  await expect(page.getByText(/reliés par une barre sombre/)).toBeVisible()
})

test('la ronde sonne au diapason du clavier quand la guitare a été accordée dessus', async ({ page }) => {
  await choisirLesGommettes({ page })
  await page.addInitScript(() => {
    localStorage.setItem('doremi.la', '447.7')
    const w = window as unknown as { frequences: number[]; centiemes: number[] }
    w.frequences = []
    w.centiemes = []
    window.addEventListener('doremi:note', (e) => w.frequences.push((e as CustomEvent<{ hz: number }>).detail.hz))
    // Et ce que l'enregistrement reçoit vraiment : sa hauteur de lecture, en centièmes de demi-ton.
    const partir = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...a: [number?]) {
      if ((this.buffer?.duration ?? 0) > 1) w.centiemes.push(this.detune.value + 1200 * Math.log2(this.playbackRate.value))
      return partir.apply(this, a)
    }
  })
  await page.goto('./#/accords')
  await instrumentsPrets(page)
  await page.getByRole('button', { name: 'La mineur, violet' }).click()
  const frequences = await page.evaluate(() => (window as unknown as { frequences: number[] }).frequences)
  // Le La de l'accord sonne à la moitié de 447,7 Hz, pas à la moitié de 440.
  expect(frequences.some((f) => Math.abs(f - 447.7 / 2) < 0.1)).toBe(true)
  expect(frequences.some((f) => Math.abs(f - 220) < 0.1)).toBe(false)
  // 447,7 au lieu de 440 : trente centièmes au-dessus, sur chaque enregistrement lu.
  await expect.poll(() => page.evaluate(() => (window as unknown as { centiemes: number[] }).centiemes.length)).toBeGreaterThan(0)
  for (const c of await page.evaluate(() => (window as unknown as { centiemes: number[] }).centiemes))
    expect(Math.abs(c - 100 * Math.round(c / 100) - 30)).toBeLessThan(1)
})

for (const [largeur, hauteur] of [[360, 640], [360, 740], [390, 844]] as const) test(`sur un téléphone de ${largeur} × ${hauteur}, l’accord, la touche et la consigne se voient ensemble, ronde comprise (#125)`, async ({ page }) => {
  await page.setViewportSize({ width: largeur, height: hauteur })
  await page.goto('./#/accords')
  const accords = page.getByRole('group', { name: /quatre accords magiques/ }).getByRole('button')
  const ensemble = async (quand: string) => {
    await expect(page.locator('.accord.choisi'), quand).toBeInViewport({ ratio: 1 })
    for (const touche of await page.locator('.clavier .touche.en-avant').all()) await expect(touche, quand).toBeInViewport({ ratio: 1 })
    // La carte entière : la dernière ligne de la consigne comprise.
    await expect(page.getByTestId('chef'), quand).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => window.scrollY), quand).toBe(0)
  }
  for (const version of ['Version enfant', 'Version parent']) {
    await page.getByRole('button', { name: version }).click()
    for (let i = 0; i < 5; i++) {
      await accords.nth(i).click()
      await ensemble(`${version}, accord ${i + 1}`)
      const b = (await accords.nth(i).boundingBox())!
      expect(b.width).toBeGreaterThanOrEqual(48)
      expect(b.height).toBeGreaterThanOrEqual(64)
    }
    expect((await page.getByRole('button', { name: 'Faire tourner la ronde' }).boundingBox())!.height).toBeGreaterThanOrEqual(48)
    await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
    await expect(page.getByRole('button', { name: 'Stop' })).toBeInViewport({ ratio: 1 })
    await ensemble(`${version}, ronde`)
    await page.getByRole('button', { name: 'Stop' }).click()
  }
})

for (const reperes of ['piano', 'gommettes']) test(`à 360 px, le nom de chaque accord tient sur une ligne, dans son bouton (repères : ${reperes})`, async ({ page }) => {
  await page.addInitScript((r) => localStorage.setItem('doremi.reperes', r), reperes)
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/accords')
  await expect(page.locator('.accord')).toHaveCount(5)
  // La police large d'un poste sans police arrondie (celle du job WebKit) : « La m » y débordait de 3 px.
  await page.addStyleTag({ content: "body { font-family: 'DejaVu Sans', sans-serif !important; }" })
  for (const taille of [100, 130, 200]) {
    await page.evaluate((t) => { document.documentElement.style.fontSize = `${t}%` }, taille)
    for (const bouton of await page.locator('.accord').all()) {
      const { nom, lignes, deborde } = await bouton.evaluate((b) => {
        const texte = [...b.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE)
        const r = document.createRange()
        r.setStartBefore(texte[0]!)
        r.setEndAfter(texte.at(-1)!)
        const [t, d] = [r.getBoundingClientRect(), b.getBoundingClientRect()]
        return { nom: b.textContent, lignes: new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size, deborde: Math.max(d.left + b.clientLeft - t.left, t.right - (d.right - b.clientLeft)) }
      })
      expect(lignes, `${nom}, texte à ${taille} %`).toBe(1)
      expect.soft(deborde, `${nom}, texte à ${taille} %`).toBeLessThanOrEqual(0)
    }
  }
})

test('à la guitare, à 360 × 640, la consigne commence à l’écran avec le dessin entier ; l’explication du dessin vient après', async ({ page }) => {
  await vraieGuitare(page)
  await page.setViewportSize({ width: 360, height: 640 })
  for (const id of ['do', 'sol', 'lam', 'fa', 'mim']) {
    await page.goto(`./#/accords/${id}/guitare`)
    await expect(page.locator('.diagramme'), id).toBeInViewport({ ratio: 1 })
    // Pas toute : ses dernières lignes demandent encore de glisser un peu.
    await expect(page.getByTestId('chef'), id).toBeInViewport({ ratio: 0.5 })
    const explication = (await page.getByText('La grosse corde est à gauche.').boundingBox())!
    const chef = (await page.getByTestId('chef').boundingBox())!
    expect(explication.y, id).toBeGreaterThanOrEqual(chef.y + chef.height)
  }
})
