import type { Page } from '@playwright/test'
import { expect, test } from './banc'

/** Compte les oscillateurs créés, avec leur timbre, et les reprises du contexte. */
async function ecouterLeSynthe(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { sons: OscillatorNode[]; reprises: number; interrompu: boolean }
    w.sons = []
    w.reprises = 0
    w.interrompu = false
    const creer = AudioContext.prototype.createOscillator
    AudioContext.prototype.createOscillator = function (this: AudioContext) {
      const o = creer.call(this)
      w.sons.push(o)
      return o
    }
    const reprendre = AudioContext.prototype.resume
    AudioContext.prototype.resume = function (this: AudioContext) {
      w.reprises++
      return reprendre.call(this)
    }
    const etat = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'state')!
    Object.defineProperty(BaseAudioContext.prototype, 'state', {
      configurable: true,
      get(this: BaseAudioContext) {
        return w.interrompu ? 'interrupted' : etat.get!.call(this)
      },
    })
  })
}

const sons = (page: Page) => page.evaluate(() => (window as unknown as { sons: OscillatorNode[] }).sons.length)

test('une touche du clavier joue aussi au clavier physique et au lecteur d’écran, une seule fois au doigt', async ({ page }) => {
  await ecouterLeSynthe(page)
  await page.goto('./#/accords')
  const touche = page.getByRole('group', { name: 'Les touches de l\'accord' }).getByRole('button', { name: /^Do, / })
  await touche.click()
  const parDoigt = await sons(page)
  expect(parDoigt).toBeGreaterThan(0)
  await touche.press('Enter')
  expect(await sons(page)).toBe(2 * parDoigt)
  await touche.evaluate((e: HTMLElement) => e.click())
  expect(await sons(page)).toBe(3 * parDoigt)
})

test('la ronde s’arrête quand l’application passe en arrière-plan', async ({ page }) => {
  await page.goto('./#/accords')
  await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { get: () => true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(page.getByRole('button', { name: 'Faire tourner la ronde' })).toBeVisible()
})

test('changer d’instrument arrête la ronde, qui sonnerait encore comme l’ancien', async ({ page }) => {
  await page.goto('./#/accords')
  await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
  await page.getByRole('button', { name: 'Au clavier' }).click()
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible()
  await page.getByRole('button', { name: 'À la guitare' }).click()
  await expect(page.getByRole('button', { name: 'Faire tourner la ronde' })).toBeVisible()
})

test('contexte du synthé « interrupted » (iPhone après un appel) : le prochain son le reprend', async ({ page }) => {
  await ecouterLeSynthe(page)
  await page.goto('./#/accords')
  const accord = page.getByRole('button', { name: /^Sol/ }).first()
  await accord.click()
  const avant = await page.evaluate(() => {
    const w = window as unknown as { interrompu: boolean; reprises: number }
    w.interrompu = true
    return w.reprises
  })
  await accord.click()
  expect(await page.evaluate(() => (window as unknown as { reprises: number }).reprises)).toBeGreaterThan(avant)
})
