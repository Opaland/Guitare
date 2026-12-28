import { expect, test } from './banc'
import { etatDuFauxMicro, fauxMicro } from './faux-micro'

/** Lot 32 : le micro rendu au bon moment, et dit perdu quand l'appareil le reprend. */

const GAMME = [60, 62, 64, 65, 67, 69, 71].map((midi, i) => ({ midi, debut: 0.3 + i * 1.3, duree: 0.9 }))

test('contrôle du clavier : au bilan le micro est rendu, et « Recommencer » permet de le rouvrir (#103)', async ({ page }) => {
  test.slow()
  await fauxMicro(page, GAMME)
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await expect(page.getByTestId('bilan')).toBeVisible({ timeout: 30_000 })
  await expect.poll(() => etatDuFauxMicro(page)).toBe('ended')
  await page.getByRole('button', { name: 'Recommencer' }).click()
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await expect(page.getByTestId('consigne')).toContainText('Appuyez sur le Do')
  await expect.poll(() => etatDuFauxMicro(page)).toBe('live')
})
