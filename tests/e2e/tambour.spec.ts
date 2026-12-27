import type { Page } from '@playwright/test'
import { expect, test } from './banc'
import { cacher, ecouterLesNotes } from './oreilles'

const tambour = (page: Page) => page.getByRole('button', { name: 'Le tambour' })
const tour = (page: Page) => page.locator('.tour')
const etoiles = (page: Page) => page.getByTestId('etoiles')

/** La durée de chaque coup, lue sur les ronds que voit l'enfant. */
async function rythmeAffiche(page: Page): Promise<number[]> {
  return page.locator('.coup').evaluateAll((l) => l.map((e) => (e.classList.contains('long') ? 2 : e.classList.contains('court') ? 0.5 : 1)))
}
/** Tape dans la page, à l'heure juste : les allers-retours de Playwright fausseraient le rythme. */
async function taper(page: Page, rythme: number[], temps = 500) {
  await tambour(page).evaluate(
    async (e, { r, ms }) => {
      const debut = performance.now()
      let quand = 0
      for (const t of r) {
        while (performance.now() - debut < quand) await new Promise((s) => setTimeout(s, 4))
        e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
        quand += t * ms
      }
    },
    { r: rythme, ms: temps },
  )
}

test('le tambour : l’écran joue un rythme, l’enfant le retape, une étoile, et le jeu avance vers du long et du court', async ({ page }) => {
  test.slow()
  const { departs } = await ecouterLesNotes(page)
  await page.goto('./#/oreille')
  await page.getByRole('link', { name: /Le tambour/ }).click()
  await page.getByRole('button', { name: 'Commencer : écouter' }).click()
  await expect(tour(page)).toHaveAttribute('data-tour', 'enfant', { timeout: 6000 })
  let r = await rythmeAffiche(page)
  // Autant de sons que de ronds.
  expect(await departs()).toBe(r.length)
  for (let i = 1; i <= 4; i++) {
    await expect(tour(page)).toHaveAttribute('data-tour', 'enfant', { timeout: 8000 })
    r = await rythmeAffiche(page)
    await taper(page, r)
    await expect(etoiles(page)).toHaveAccessibleName(`${i} étoile${i > 1 ? 's' : ''}`)
  }
  // Trois réussites : le niveau 2 avait du long.
  expect(new Set(r).size).toBe(2)
  await expect(page.getByText('niveau 2 sur 3')).toBeVisible()
})

const reponse = (page: Page) => page.getByTestId('reponse')
/** Le hasard fixé : quatre coups égaux d'abord, puis trois. */
const quatreCoups = (page: Page) => page.addInitScript(() => { Math.random = () => 0.9 })
const commencer = async (page: Page) => {
  await page.goto('./#/oreille/tambour')
  await page.getByRole('button', { name: 'Commencer : écouter' }).click()
}
const sonTour = (page: Page) => expect(tour(page)).toHaveAttribute('data-tour', 'enfant', { timeout: 8000 })

test('le tambour : raté, c’est écrit et rejoué ; raté deux fois, un rythme plus simple arrive', async ({ page }) => {
  await quatreCoups(page)
  await commencer(page)
  await sonTour(page)
  await expect(page.locator('.coup')).toHaveCount(4)
  await taper(page, [4, 1, 1, 1], 150)
  await expect(reponse(page)).toContainText('Pas tout à fait')
  await sonTour(page)
  await expect(page.locator('.coup')).toHaveCount(4)
  await taper(page, [4, 1, 1, 1], 150)
  await expect(reponse(page)).toContainText('un plus simple')
  // « Réécouter » n'annule pas le rythme qui arrive.
  await page.getByRole('button', { name: 'Réécouter' }).click({ force: true })
  await expect(page.locator('.coup')).toHaveCount(3)
  await expect(etoiles(page)).toHaveAccessibleName('0 étoile')
  await sonTour(page)
  await taper(page, [1, 1, 1])
  await expect(etoiles(page)).toHaveAccessibleName('1 étoile')
})

test('le tambour : une rafale ne gagne pas, la paume compte pour un coup', async ({ page }) => {
  await quatreCoups(page)
  await commencer(page)
  await sonTour(page)
  await taper(page, Array(8).fill(1), 130)
  await expect(reponse(page)).toContainText('Pas tout à fait')
  await expect(etoiles(page)).toHaveAccessibleName('0 étoile')
  await sonTour(page)
  // Quatre doigts d'un coup.
  await taper(page, [1, 1, 1, 1], 0)
  await expect(page.locator('.coup.plein')).toHaveCount(1)
})

test('le tambour : pendant que l’écran joue, taper ne sonne pas et ne compte pas', async ({ page }) => {
  await quatreCoups(page)
  const { departs } = await ecouterLesNotes(page)
  await commencer(page)
  await taper(page, [1, 1, 1], 300)
  expect(await departs()).toBe(4)
  await expect(page.locator('.coup.plein')).toHaveCount(0)
  await sonTour(page)
  await expect(page.locator('.coup.plein')).toHaveCount(0)
  await taper(page, [1])
  expect(await departs()).toBe(5)
})

test('le tambour : revenir après une absence ne compte pas l’absence dans le rythme', async ({ page }) => {
  await quatreCoups(page)
  await commencer(page)
  await sonTour(page)
  await taper(page, [1])
  await cacher(page, true)
  await expect(page.locator('.coup.plein')).toHaveCount(0)
  await cacher(page, false)
  await page.waitForTimeout(500)
  await taper(page, [1, 1, 1, 1])
  await expect(etoiles(page)).toHaveAccessibleName('1 étoile')
})

test('le tambour : s’arrêter en route n’est pas une erreur, l’écran rejoue', async ({ page }) => {
  await page.goto('./#/oreille/tambour')
  await page.getByRole('button', { name: 'Commencer : écouter' }).click()
  await expect(tour(page)).toHaveAttribute('data-tour', 'enfant', { timeout: 6000 })
  await taper(page, [1])
  await expect(page.locator('.coup.plein')).toHaveCount(1)
  await expect(tour(page)).toHaveAttribute('data-tour', 'ecran', { timeout: 5000 })
  await expect(reponse(page)).toContainText('arrêté en route')
  await expect(page.locator('.coup.plein')).toHaveCount(0)
  await expect(tour(page)).toHaveAttribute('data-tour', 'enfant', { timeout: 6000 })
  await taper(page, await rythmeAffiche(page))
  await expect(etoiles(page)).toHaveAccessibleName('1 étoile')
})

test('le tambour se tait et revient au début quand l’application est cachée', async ({ page }) => {
  const { departs, coupures } = await ecouterLesNotes(page)
  await commencer(page)
  const sons = await departs()
  const avantCoupures = await coupures()
  await cacher(page, true)
  // Tout le rythme était déjà posé sur l'horloge : chaque coup est coupé.
  expect((await coupures()) - avantCoupures).toBeGreaterThanOrEqual(sons - 1)
  await cacher(page, false)
  await expect(page.getByRole('button', { name: 'Commencer : écouter' })).toBeVisible()
  const avant = await departs()
  await page.waitForTimeout(1500)
  expect(await departs()).toBe(avant)
})

for (const [largeur, hauteur] of [[320, 568], [360, 640], [640, 360]] as const) {
  test(`le tambour à ${largeur} × ${hauteur} : bouton, ronds et tambour à l’écran, assez gros`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await page.goto('./#/oreille/tambour')
    await page.getByRole('button', { name: 'Commencer : écouter' }).click()
    await expect(tour(page)).toHaveAttribute('data-tour', 'enfant', { timeout: 6000 })
    for (const l of [tambour(page), page.getByRole('button', { name: 'Réécouter' }), page.locator('.coups')]) await expect(l).toBeInViewport({ ratio: 1 })
    expect((await tambour(page).boundingBox())!.width).toBeGreaterThanOrEqual(120)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur)
  })
}

test('jeux d’oreille en texte à 200 % : aucun onglet ne coupe un mot (revue du lot 17)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./#/oreille/tambour')
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
  const coupes = await page.locator('.onglets.trois .onglet').evaluateAll((l) =>
    l.flatMap((e) => {
      const mots: string[] = []
      const visite = document.createTreeWalker(e, NodeFilter.SHOW_TEXT)
      for (let n = visite.nextNode(); n; n = visite.nextNode()) {
        for (const m of n.textContent!.matchAll(/[\p{L}'’]+/gu)) {
          const r = document.createRange()
          r.setStart(n, m.index)
          r.setEnd(n, m.index + m[0].length)
          if (r.getClientRects().length > 1) mots.push(m[0])
        }
      }
      return mots
    }),
  )
  expect(coupes).toEqual([])
})

test('le tambour : « Réécouter » pendant le rythme repart du début, sans superposer les deux', async ({ page }) => {
  await quatreCoups(page)
  const { departs, coupures } = await ecouterLesNotes(page)
  await commencer(page)
  await expect(page.locator('.coup.frappe')).toHaveCount(1)
  const avant = await coupures()
  await page.getByRole('button', { name: 'Réécouter' }).click()
  expect(await departs()).toBe(8)
  expect((await coupures()) - avant).toBeGreaterThanOrEqual(2)
})
