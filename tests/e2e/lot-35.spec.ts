import { expect, test } from './banc'
import { fauxMicro, type NoteJouee } from './faux-micro'
import { choisirLesGommettes } from './gommettes'

test.beforeEach(choisirLesGommettes)

// Do puis Ré, puis plus rien : le contrôle attend le Mi.
const DEUX: NoteJouee[] = [60, 62].map((midi, i) => ({ midi, debut: 0.3 + i * 1.6, duree: 1 }))

test('contrôle : on revient d’une touche, ou au Do, sans changer d’onglet', async ({ page }) => {
  await fauxMicro(page, DEUX)
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  const consigne = page.getByTestId('consigne')
  await expect(consigne).toContainText('Appuyez sur le Do')
  await expect(consigne.getByRole('button')).toHaveCount(0)
  await expect(consigne).toContainText('Appuyez sur le Mi', { timeout: 20_000 })
  const avant = consigne.getByRole('button', { name: 'Revenir à la touche d’avant' })
  expect((await avant.boundingBox())!.height).toBeGreaterThanOrEqual(48)
  await avant.click()
  await expect(consigne).toContainText('Appuyez sur le Ré')
  await expect(page.getByRole('listitem', { name: 'Ré : à contrôler' })).toBeVisible()
  await expect(page.getByRole('listitem', { name: 'Do : Juste' })).toBeVisible()
  await consigne.getByRole('button', { name: 'Recommencer au Do' }).click()
  await expect(consigne).toContainText('Appuyez sur le Do')
  await expect(page.getByRole('listitem', { name: 'Do : à contrôler' })).toBeVisible()
})
