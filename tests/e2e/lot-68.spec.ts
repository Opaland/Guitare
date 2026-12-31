import type { Page } from '@playwright/test'
import { MORCEAUX } from '../../src/core/morceaux'
import { expect, test } from './banc'
import { fauxMicro } from './faux-micro'

/** Lot 68 : la vraie portée, au choix du parent. Les places, de bas en haut (0 = ligne du bas), écrites à la main. */
const PLACES: Record<string, number> = { Do: -2, Ré: -1, Mi: 0, Fa: 1, Sol: 2, La: 3 }

const choix = (page: Page) => page.getByRole('button', { name: 'Sur une vraie portée' })
const surPortee = (page: Page) => page.addInitScript(() => localStorage.setItem('doremi.portee', 'oui'))
const AU_PIANO = MORCEAUX.filter((m) => m.instrument === 'clavier')

/** Pour chaque rond de la première rangée : son nom, et sa place mesurée à l'écran contre les lignes dessinées. */
const mesurer = (page: Page) => page.locator('.sur-portee .ligne:not(.partie)').first().evaluate((l) => {
  const lignes = [...l.querySelectorAll('.portee line')].map((x) => x.getBoundingClientRect().top + x.getBoundingClientRect().height / 2)
  const demi = (lignes[0]! - lignes[4]!) / 8
  const cadre = l.querySelector('.portee')!.getBoundingClientRect()
  const cle = l.querySelector('.portee path')!.getBoundingClientRect()
  return {
    cle: cle.right,
    ronds: [...l.querySelectorAll<HTMLElement>('.ronde')].map((e) => {
      const r = e.getBoundingClientRect()
      return { nom: e.getAttribute('aria-label')!.split(',')[0]!, place: (lignes[0]! - (r.top + r.bottom) / 2) / demi, gauche: (r.left + r.right) / 2 - e.offsetWidth / 2, depasse: r.right > cadre.right, ajoutees: e.querySelectorAll('.ligne-ajoutee').length }
    }),
  }
})

test('« Sur une vraie portée » pose les mêmes ronds et lapins sur les cinq lignes, se retient, et s’enlève', async ({ page }) => {
  await page.goto('./#/morceaux/ah-vous-dirai-je-maman')
  await expect(page.locator('.portee')).toHaveCount(0)
  await expect(choix(page)).toHaveAttribute('aria-pressed', 'false')
  await choix(page).click()
  await expect(choix(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.portee').first().locator('line')).toHaveCount(5)
  await page.reload()
  await expect(page.locator('.portee').first()).toBeVisible()
  await expect(page.locator('.ronde').first()).toHaveAccessibleName(/^Do, /)
  await page.goto('./#/morceaux/coucou')
  await expect(page.locator('.portee').first()).toBeVisible()
  await expect(page.locator('.ronde .signe[data-signe="lapin"]').first()).toBeVisible()
  await choix(page).click()
  await expect(page.locator('.portee')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.ronde').first()).toBeVisible()
  await expect(page.locator('.portee')).toHaveCount(0)
})

test('un morceau commencé garde sa place quand la portée s’affiche', async ({ page }) => {
  await page.goto('./#/morceaux/au-clair-de-la-lune')
  for (let i = 0; i < 2; i++) await page.locator('.touche.en-avant').click()
  await choix(page).click()
  await expect(page.locator('.ronde-faite')).toHaveCount(2)
  await expect(page.locator('.sur-portee .ronde-active')).toHaveAccessibleName(/^Do, /)
})

test('à la guitare, pas de portée : la clé de sol est celle du piano', async ({ page }) => {
  await surPortee(page)
  await page.goto('./#/morceaux/petit-train')
  await expect(page.locator('.ronde').first()).toBeVisible()
  await expect(page.locator('.portee')).toHaveCount(0)
  await expect(choix(page)).toHaveCount(0)
})

for (const [largeur, hauteur] of [[360, 640], [320, 568], [640, 360], [568, 320], [393, 851], [800, 1280]] as const) {
  test(`portée, ${largeur} × ${hauteur} : chaque note à sa place, et la note, sa touche et « Écouter » à l’écran ensemble`, async ({ page }) => {
    test.slow()
    await page.setViewportSize({ width: largeur, height: hauteur })
    await surPortee(page)
    for (const m of AU_PIANO) {
      await page.goto(`./#/morceaux/${m.id}`)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(m.titre)
      await expect(page.locator('.sur-portee .ronde-active'), m.id).toBeInViewport({ ratio: 1 })
      await expect(page.locator('.touche.en-avant'), m.id).toBeInViewport({ ratio: 1 })
      await expect(page.getByRole('button', { name: 'Écouter' }), m.id).toBeInViewport({ ratio: 1 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth), m.id).toBeLessThanOrEqual(largeur)
      const { cle, ronds } = await mesurer(page)
      ronds.forEach((r, i) => {
        const attendue = m.lignes[0]![i]!.midi === 72 ? 5 : PLACES[r.nom]!
        expect(Math.abs(r.place - attendue), `${m.id}, ${r.nom} : à la place ${attendue}, vue à ${r.place}`).toBeLessThan(0.15)
        expect(r.ajoutees, `${m.id}, ${r.nom}`).toBe(attendue === -2 ? 1 : 0)
        expect(r.gauche, `${m.id}, ${r.nom} : après la clé`).toBeGreaterThan(cle)
        expect(r.depasse, m.id).toBe(false)
      })
    }
  })
}

test('sur la portée au micro : elle avance, l’instrument ne bouge pas d’une ligne à l’autre, et la ligne finie s’en va', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await surPortee(page)
  await fauxMicro(page, [])
  await page.goto('./#/morceaux/coucou')
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect(page.getByTestId('entendu')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.ronde-active')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.touche.en-avant')).toBeInViewport({ ratio: 1 })
  await page.getByRole('button', { name: 'Revenir à l’instrument à l’écran' }).or(page.getByRole('button', { name: "Revenir à l'instrument à l'écran" })).click()
  const haut = () => page.locator('.clavier').evaluate((e) => Math.round(e.getBoundingClientRect().top + window.scrollY))
  const avant = await haut()
  for (let i = 0; i < 2; i++) await page.locator('.touche.en-avant').click()
  await expect(page.locator('.lignes')).toHaveAttribute('data-premiere', '1')
  await expect(page.locator('.ligne.partie .portee')).toHaveCount(1)
  expect(await haut()).toBe(avant)
})

test('un appareil qui refuse de garder le choix le dit', async ({ page }) => {
  await page.goto('./#/morceaux/coucou')
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('plein') } })
  await choix(page).click()
  await expect(page.locator('.portee').first()).toBeVisible()
  await expect(page.getByText('Ce choix n’a pas pu être gardé')).toBeVisible()
})
