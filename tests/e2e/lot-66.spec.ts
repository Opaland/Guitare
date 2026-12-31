import type { Page } from '@playwright/test'
import { expect, test, vraieGuitare } from './banc'

/** Lot 66 : une carte par instrument, et une guitare-jouet avec laquelle on joue (maquette validée par Cédric). */

async function ouvrir(page: Page, route: string, largeur: number, hauteur: number, taille = 100) {
  await page.setViewportSize({ width: largeur, height: hauteur })
  await page.goto(`./#/${route}`)
  await page.addStyleTag({ content: `html { font-size: ${taille}% !important } body { font-family: 'DejaVu Sans' !important }` })
}
const debordement = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const cartes = (page: Page) => page.getByRole('navigation', { name: 'Préparer les instruments' }).locator('.instrument')

for (const [guitare, nom, phrase, bouton] of [
  ['jouet', 'La guitare-jouet', 'rien à tourner, rien à tendre', 'Jouer avec la guitare-jouet'],
  ['vraie', 'La guitare', 'L’écran dit si chaque corde est juste', 'Accorder la guitare'],
] as const) for (const [largeur, hauteur] of [[320, 568], [360, 640], [390, 844], [844, 390], [768, 1024]] as const) {
  test(`Instruments, guitare ${guitare}, ${largeur} × ${hauteur} : une carte par instrument, qui dit quoi en faire`, async ({ page }) => {
    if (guitare === 'vraie') await vraieGuitare(page)
    await ouvrir(page, 'instruments', largeur, hauteur)
    await expect(cartes(page)).toHaveCount(2)
    await expect(cartes(page).nth(0).getByRole('heading', { level: 2 })).toHaveText(nom)
    await expect(cartes(page).nth(0)).toContainText(phrase)
    await expect(cartes(page).nth(0).locator('.dessin-guitare')).toBeVisible()
    await expect(cartes(page).nth(1).getByRole('heading', { level: 2 })).toHaveText('Le piano')
    await expect(cartes(page).nth(1)).toContainText('L’écran écoute ses touches une par une.')
    // Le nom à côté du dessin, pas dessous.
    const [dessin, titre] = [(await cartes(page).nth(0).locator('svg').boundingBox())!, (await cartes(page).nth(0).getByRole('heading').boundingBox())!]
    expect(titre.x).toBeGreaterThanOrEqual(dessin.x + dessin.width)
    expect(titre.y).toBeLessThan(dessin.y + dessin.height)
    for (const lien of [cartes(page).nth(0).getByRole('link', { name: bouton }), cartes(page).nth(1).getByRole('link', { name: 'Vérifier le piano' })]) {
      const b = (await lien.boundingBox())!
      expect(b.height).toBeGreaterThanOrEqual(48)
    }
    expect(await debordement(page)).toBeLessThanOrEqual(0)
    await cartes(page).nth(0).getByRole('link').click()
    await expect(page.locator('h1')).toHaveText(guitare === 'jouet' ? 'La guitare-jouet' : 'Accorder la guitare')
  })
}

test('la page du jouet commence par le jeu ; la mise en garde ne se replie pas, le doute oui', async ({ page }) => {
  await ouvrir(page, 'guitare', 360, 640)
  const carte = page.getByTestId('guitare-jouet')
  await expect(carte.getByRole('heading', { name: 'Avec votre enfant' })).toBeVisible()
  await expect(carte.getByRole('listitem')).toHaveText([/il gratte les cordes du pouce/, /Il pince une corde, puis une autre/, /il joue sur les cordes de l’écran/])
  await expect(carte.getByRole('link', { name: 'Les morceaux' })).toHaveAttribute('href', '#/morceaux?de=guitare')
  await expect(carte.getByRole('link', { name: 'Les jeux d’oreille' })).toHaveAttribute('href', '#/oreille?de=guitare')
  // Règle 4 : jamais dans un repli.
  const dure = page.getByText(/Une corde très dure/)
  await expect(dure).toBeVisible()
  expect(await dure.evaluate((e) => e.closest('details'))).toBeNull()
  await expect(dure.locator('..')).toContainText('Détendez-la d’abord')
  await expect(page.locator('main')).not.toContainText(/Tendez/)
  const vraie = page.getByRole('button', { name: 'C\'est une vraie guitare : je veux l\'accorder' })
  await expect(vraie).toBeHidden()
  await page.locator('summary', { hasText: 'Un doute' }).click()
  await expect(vraie).toBeVisible()
  for (const indice of [/Toutes pareilles\s: c’est un jouet, il ne s’accorde pas/, /De la plus grosse à la plus fine\s: c’est une vraie guitare/]) await expect(page.getByText(indice)).toBeVisible()
})

for (const [l, h] of [[320, 568], [360, 640], [844, 390]] as const) {
  test(`déclarée jouet depuis l’accordeur, ${l} × ${h} : la mise en garde sur une corde trop tendue est à l’écran (règle 4)`, async ({ page }) => {
    await vraieGuitare(page)
    await ouvrir(page, 'guitare', l, h)
    await page.getByRole('button', { name: /^C'est une guitare-jouet/ }).click()
    await expect(page.getByTestId('corde-dure')).toBeInViewport({ ratio: 1 })
  })
}

for (const route of ['instruments', 'guitare']) for (const taille of [150, 200]) {
  test(`#/${route}, texte à ${taille} % : aucun mot coupé, rien ne déborde`, async ({ page }) => {
    for (const [l, h] of [[320, 568], [360, 640], [640, 360]] as const) {
      await ouvrir(page, route, l, h, taille)
      await expect(page.locator('main h2').first()).toBeVisible()
      expect(await debordement(page), `${l} × ${h}`).toBeLessThanOrEqual(0)
      const coupes = await page.locator('main :is(h2, h3, p, li, a.bouton)').evaluateAll((l) => l.flatMap((e) => {
        const mots: string[] = []
        const parcours = document.createTreeWalker(e, NodeFilter.SHOW_TEXT)
        while (parcours.nextNode()) for (const m of parcours.currentNode.textContent!.matchAll(/[\p{L}’]+/gu)) {
          const r = document.createRange()
          r.setStart(parcours.currentNode, m.index)
          r.setEnd(parcours.currentNode, m.index + m[0].length)
          if (new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1) mots.push(m[0])
        }
        return mots
      }))
      expect(coupes, `${l} × ${h}`).toEqual([])
    }
  })
}
