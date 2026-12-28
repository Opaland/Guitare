import { readFileSync } from 'node:fs'
import { lireJournal } from '../../src/core/journal'
import { expect, test } from './banc'

const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }
const points = lireJournal(readFileSync('CHANGELOG.md', 'utf8'))[0]!.lignes

test('l’accueil porte la version, et un toucher montre ses trois points (#98)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./')
  const etiquette = page.getByText(`Version ${version}`, { exact: true })
  const liste = page.locator('.version-appli li')
  await expect(liste.first()).toBeHidden()
  const boite = (await etiquette.boundingBox())!
  expect(boite.height).toBeGreaterThanOrEqual(48)
  // Le triangle dit qu'on peut toucher ; ouverts tout en bas de page, les points se voient.
  expect(await page.locator('.version-appli summary').evaluate((e) => getComputedStyle(e).display)).toBe('list-item')
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await etiquette.click()
  await expect(liste).toHaveCount(3)
  for (const i of [0, 1, 2]) await expect(liste.nth(i)).toBeInViewport({ ratio: 1 })
  // Les espaces insécables mis à l'affichage ne changent pas les mots.
  expect((await liste.allInnerTexts()).map((t) => t.replace(/\s/g, ' '))).toEqual(points.map((p) => p.replace(/\s/g, ' ')))
})

test('le dernier point n’est pas rogné, même à un texte de taille inhabituelle (#98)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./')
  await page.addStyleTag({ content: 'html { font-size: 106% !important; }' })
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await page.getByText(`Version ${version}`, { exact: true }).click()
  await expect(page.locator('.version-appli li').last()).toBeInViewport({ ratio: 1 })
})
