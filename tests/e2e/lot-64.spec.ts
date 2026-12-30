import type { Page } from '@playwright/test'
import { expect, test, vraieGuitare } from './banc'
import { etatDuFauxMicro, fauxMicro, jouer } from './faux-micro'

/** Lot 64 : « Rien n'avance ? », une seule aide à deux boutons, à la place de « J'écoute… » (maquette validée par Cédric). */

const PROFIL = '{"hz":[277.2,307.6,343.2,370,420.1,468.9,520.3]}'
const CAS = [
  ['clavier jamais appris', 'coucou', '', 'Vérifier le clavier', 'piano/controle'],
  ['clavier appris', 'coucou', PROFIL, 'Refaire le contrôle', 'piano/controle'],
  ['deux rangées de touches', 'il-etait-une-bergere', '', 'Vérifier le clavier', 'piano/controle'],
  ['guitare', 'grosse-voix-petite-voix', '', 'Vérifier la guitare', 'guitare'],
] as const

async function ouvrirAuMicro(page: Page, id: string, profil: string, largeur: number, hauteur: number, taille = 100) {
  await page.setViewportSize({ width: largeur, height: hauteur })
  await vraieGuitare(page)
  if (profil) await page.addInitScript((p) => localStorage.setItem('doremi.clavier', p), profil)
  await fauxMicro(page, [])
  await page.goto(`./#/morceaux/${id}`)
  await page.addStyleTag({ content: `html { font-size: ${taille}% !important } body { font-family: 'DejaVu Sans' !important }` })
  await page.getByRole('button', { name: /^Jouer sur (le vrai clavier|la vraie guitare)$/ }).click()
}

for (const [cas, id, profil, texte, route] of CAS) for (const [largeur, hauteur] of [[320, 568], [360, 640], [390, 844], [640, 360], [844, 390], [768, 1024]] as const) {
  test(`${cas}, ${largeur} × ${hauteur} : l’aide prend la place de la phrase, « Écouter » ne bouge pas, les deux boutons se touchent`, async ({ page }) => {
    await ouvrirAuMicro(page, id, profil, largeur, hauteur)
    const ecouter = page.getByRole('button', { name: 'Écouter' })
    /** « Écouter », la partition et l'instrument, dans la page. */
    const places = () => page.evaluate(() => ['.boutons.centre .bouton', '.partition', '.touche.en-avant, .fil.en-avant'].map((s) => document.querySelector(s)!.getBoundingClientRect().top + window.scrollY))
    await expect(page.getByTestId('entendu')).toBeVisible()
    // Deux rangées de touches, ou 360 px de haut : il dépassait déjà avant ce lot.
    if (id !== 'il-etait-une-bergere' && hauteur !== 360) await expect(ecouter).toBeInViewport({ ratio: 1 })
    const avant = await places()
    const aide = page.getByTestId('rien-n-avance')
    await expect(aide).toBeVisible({ timeout: 12_000 })
    for (const [i, y] of (await places()).entries()) expect(Math.abs(y - avant[i]!)).toBeLessThanOrEqual(1)
    await expect(aide).toContainText('Aucune note.')
    const verifier = aide.getByRole('link', { name: texte })
    const aLEcran = aide.getByRole('button', { name: 'Jouer à l’écran' })
    for (const cible of [verifier, aLEcran]) {
      await expect(cible).toBeInViewport({ ratio: 1 })
      const b = (await cible.boundingBox())!
      expect(b.height).toBeGreaterThanOrEqual(48)
      expect(await cible.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
      expect(b.y + b.height).toBeLessThanOrEqual((await page.locator('.oreille').boundingBox())!.y + (await page.locator('.oreille').boundingBox())!.height)
    }
    for (const vu of [page.locator('.ronde-active'), page.locator('.touche.en-avant, .fil.en-avant')]) await expect(vu).toBeInViewport({ ratio: 1 })
    await expect(verifier).toHaveAttribute('href', `#/${route}?de=morceaux%2F${id}`)
    await aLEcran.click()
    await expect(aide).toHaveCount(0)
    expect(await etatDuFauxMicro(page)).toBe('ended')
    await expect(page.locator('button.en-avant')).toBeVisible()
  })
}

for (const [l, h] of [[320, 568], [360, 640], [640, 360]] as const) {
  test(`texte à 200 %, ${l} × ${h} : « J’écoute… » et ce que le micro entend gardent la taille choisie, seule l’aide se resserre`, async ({ page }) => {
    await ouvrirAuMicro(page, 'coucou', '', l, h, 200)
    await expect(page.getByTestId('entendu')).toBeVisible()
    for (const s of ['.oreille .invite', '.oreille .entendu']) {
      expect(await page.locator(s).evaluate((e) => parseFloat(getComputedStyle(e).fontSize)), s).toBeGreaterThanOrEqual(27)
    }
  })
}

test('l’aide dit la note entendue, celle qui n’est pas la bonne', async ({ page }) => {
  await ouvrirAuMicro(page, 'coucou', '', 360, 640)
  await expect(page.getByTestId('rien-n-avance')).toBeVisible({ timeout: 12_000 })
  await jouer(page, { midi: 69, duree: 4 })
  await expect(page.getByTestId('rien-n-avance')).toContainText('J’entends le La.')
})
