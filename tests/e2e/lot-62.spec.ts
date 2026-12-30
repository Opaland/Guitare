import type { Page } from '@playwright/test'
import { expect, test, vraieGuitare } from './banc'
import { fauxMicro } from './faux-micro'

/** Lot 62 : « Vrai clavier » et « Vraie guitare » à côté d'« Écouter » (maquette validée par Cédric). */

const MORCEAUX = [['coucou', 'Jouer sur le vrai clavier', 'Vrai clavier'], ['grosse-voix-petite-voix', 'Jouer sur la vraie guitare', 'Vraie guitare']] as const
const vraiBouton = (page: Page) => page.getByRole('button', { name: /^Jouer sur (le vrai clavier|la vraie guitare)$/ })
const boite = async (page: Page, nom: string) => (await page.getByRole('button', { name: nom }).boundingBox())!

async function ouvrir(page: Page, id: string, largeur: number, hauteur: number, taille = 100) {
  await page.setViewportSize({ width: largeur, height: hauteur })
  await page.goto(`./#/morceaux/${id}`)
  await page.addStyleTag({ content: `html { font-size: ${taille}% !important } body { font-family: 'DejaVu Sans' !important }` })
  await expect(page.getByRole('button', { name: 'Écouter' })).toBeVisible()
}

for (const [id, nom, texte] of MORCEAUX) {
  for (const [largeur, hauteur] of [[320, 568], [360, 640], [390, 844], [568, 320], [640, 360], [844, 390], [768, 1024]] as const) {
    test(`${id}, ${largeur} × ${hauteur} : « ${texte} » est à côté d’« Écouter », sans rien faire défiler`, async ({ page }) => {
      await vraieGuitare(page)
      await ouvrir(page, id, largeur, hauteur)
      const vrai = page.getByRole('button', { name: nom })
      await expect(vrai).toHaveCount(1)
      await expect(vrai).toHaveText(texte)
      await expect(vrai).toBeInViewport({ ratio: 1 })
      const a = (await vrai.boundingBox())!
      const b = (await page.getByRole('button', { name: 'Écouter' }).boundingBox())!
      expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(1)
      expect(a.x).toBeGreaterThanOrEqual(b.x + b.width + 8)
      expect(Math.min(a.width, a.height)).toBeGreaterThanOrEqual(48)
      expect(await page.evaluate(() => window.scrollY)).toBe(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
    })
  }

  for (const taille of [100, 115, 130, 150, 175, 200]) test(`${id}, texte à ${taille} % : aucun mot coupé, rien ne déborde`, async ({ page }) => {
    await vraieGuitare(page)
    for (const [l, h] of [[320, 568], [360, 640], [390, 844], [412, 915], [568, 320], [640, 360]] as const) {
      await ouvrir(page, id, l, h, taille)
      const bouton = page.getByRole('button', { name: nom })
      // `body` permet de couper un mot trop long : rien ne déborde alors, il faut compter les lignes de chaque mot.
      const coupes = await bouton.evaluate((e) => {
        const texte = [...e.childNodes].find((n) => n.nodeType === Node.TEXT_NODE)!
        return [...texte.textContent!.matchAll(/\S+/g)].filter((m) => {
          const mot = document.createRange()
          mot.setStart(texte, m.index)
          mot.setEnd(texte, m.index + m[0].length)
          return new Set([...mot.getClientRects()].map((r) => Math.round(r.top))).size > 1
        }).map((m) => m[0])
      })
      expect(coupes, `${l} × ${h}`).toEqual([])
      expect(await bouton.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
      const { x: gauche, width } = (await bouton.boundingBox())!
      expect(gauche).toBeGreaterThanOrEqual(0)
      expect(gauche + width).toBeLessThanOrEqual(l)
    }
  })
}

test('dès la première note, « Au début » prend la place ; le bouton du micro reste chez le parent, un seul à la fois', async ({ page }) => {
  await fauxMicro(page, [])
  await ouvrir(page, 'coucou', 360, 640)
  const rangee = page.locator('.boutons.centre')
  await expect(rangee.locator(vraiBouton(page))).toHaveCount(1)
  await page.locator('.touche.en-avant').first().dispatchEvent('pointerdown')
  await expect(rangee.getByRole('button', { name: 'Au début' })).toBeVisible()
  await expect(rangee.locator(vraiBouton(page))).toHaveCount(0)
  await expect(vraiBouton(page)).toHaveCount(1)
})

for (const [id] of MORCEAUX) for (const [largeur, hauteur] of [[320, 568], [360, 640], [390, 844], [844, 390]] as const) {
  test(`${id}, ${largeur} × ${hauteur} : « Au début » touché deux fois au même endroit n’ouvre pas le micro`, async ({ page }) => {
    await vraieGuitare(page)
    await page.addInitScript(() => {
      MediaDevices.prototype.getUserMedia = () => {
        (window as { demandes?: number }).demandes = 1
        return new Promise(() => undefined)
      }
    })
    await ouvrir(page, id, largeur, hauteur)
    await page.locator('.touche.en-avant, .fil.en-avant').first().dispatchEvent('pointerdown')
    const { x, y, width, height } = await boite(page, 'Au début')
    await page.mouse.click(x + width / 2, y + height / 2)
    await page.mouse.click(x + width / 2, y + height / 2)
    await expect(page.getByRole('button', { name: 'Au début' })).toHaveCount(0)
    expect(await page.evaluate(() => (window as { demandes?: number }).demandes)).toBeUndefined()
    await expect(vraiBouton(page)).toHaveCount(1)
  })
}

test('« Écouter » devient « Stop » sans bouger sous le doigt, et le micro ne s’ouvre pas pendant ce temps', async ({ page }) => {
  await ouvrir(page, 'coucou', 360, 640)
  const avant = await boite(page, 'Écouter')
  await page.getByRole('button', { name: 'Écouter' }).click()
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible()
  // Un doigt posé au milieu d'« Écouter », même un peu de côté, est encore sur « Stop ».
  const stop = await boite(page, 'Stop')
  expect(Math.abs(stop.y - avant.y)).toBeLessThanOrEqual(1)
  expect(stop.x).toBeLessThanOrEqual(avant.x + avant.width / 2 - 24)
  expect(stop.x + stop.width).toBeGreaterThanOrEqual(avant.x + avant.width / 2 + 24)
  await expect(vraiBouton(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(vraiBouton(page)).toBeVisible()
})

test('guitare-jouet : pas de « Vraie guitare »', async ({ page }) => {
  await ouvrir(page, 'grosse-voix-petite-voix', 390, 844)
  await expect(vraiBouton(page)).toHaveCount(0)
})
