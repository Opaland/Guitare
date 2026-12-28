import type { Page } from '@playwright/test'
import { expect, test } from './banc'
import { fauxMicro, type NoteJouee } from './faux-micro'
import { choisirLesGommettes } from './gommettes'

test.beforeEach(choisirLesGommettes)

/** Do, puis Ré, puis Mi tenu longtemps. */
const TROIS: NoteJouee[] = [
  { midi: 60, debut: 0.3, duree: 1 },
  { midi: 62, debut: 1.9, duree: 1 },
  { midi: 64, debut: 3.5, duree: 40 },
]

async function ouvrir(page: Page, notes: NoteJouee[]) {
  await fauxMicro(page, notes)
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  return page.getByTestId('consigne')
}

test('contrôle : on revient d’une touche, même tenue, et tout effacer se confirme', async ({ page }) => {
  const consigne = await ouvrir(page, TROIS)
  await expect(consigne).toContainText('Appuyez sur le Do')
  await expect(consigne.getByRole('button')).toHaveCount(0)
  await expect(consigne).toContainText('Appuyez sur le Fa', { timeout: 20_000 })
  const avant = consigne.getByRole('button', { name: 'Revenir à la touche d’avant' })
  const tout = consigne.getByRole('button', { name: 'Recommencer au Do' })
  for (const b of [avant, tout]) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(48)
  // Un double toucher n'en retire qu'une, et le Mi qui sonne encore n'est pas recompté.
  await avant.dblclick()
  await page.waitForTimeout(1500)
  await expect(consigne).toContainText('Appuyez sur le Mi')
  await expect(page.getByRole('listitem', { name: 'Ré : Juste' })).toBeVisible()
  await tout.click()
  await consigne.getByRole('button', { name: 'Non, garder' }).click()
  await expect(consigne).toContainText('Appuyez sur le Mi')
  await tout.click()
  await consigne.getByRole('button', { name: 'Oui, tout effacer' }).click()
  await expect(consigne).toContainText('Appuyez sur le Do')
  await expect(page.getByRole('listitem', { name: 'Do : à contrôler' })).toBeVisible()
})

test('contrôle : en cas de doute, « Revenir » reste en place et efface le doute', async ({ page }) => {
  // Le Do une seconde fois, quand l'écran demande le Ré.
  const consigne = await ouvrir(page, [
    { midi: 60, debut: 0.3, duree: 1 },
    { midi: 60, debut: 1.9, duree: 40 },
  ])
  const oui = consigne.getByRole('button', { name: 'Oui, c\'est bien cette touche' })
  await expect(oui).toBeVisible({ timeout: 20_000 })
  const avant = consigne.getByRole('button', { name: 'Revenir à la touche d’avant' })
  expect((await avant.boundingBox())!.y).toBeLessThan((await oui.boundingBox())!.y)
  await avant.click()
  await page.waitForTimeout(1500)
  await expect(consigne).toContainText('Appuyez sur le Do')
  await expect(oui).toHaveCount(0)
})

test('contrôle : un Si compté à tort se reprend depuis le résultat', async ({ page }) => {
  const consigne = await ouvrir(page, [60, 62, 64, 65, 67, 69, 71].map((midi, i) => ({ midi, debut: 0.3 + i * 1.6, duree: 1 })))
  await expect(page.getByTestId('bilan')).toBeVisible({ timeout: 30_000 })
  await page.getByTestId('bilan').getByRole('button', { name: 'Revenir à la touche d’avant' }).click()
  await expect(page.getByRole('heading', { name: /Encore 1 touche/ })).toBeVisible()
  await expect(consigne).toHaveCount(0)
})
