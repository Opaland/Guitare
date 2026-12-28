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

test('micro coupé par l’appareil : l’écran le dit, et « Réessayer » réentend la note (#106)', async ({ page }) => {
  await fauxMicro(page, [{ midi: 69 }])
  await page.goto('./#/piano')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await expect(page.getByTestId('note')).toContainText('La 3')
  // Une piste arrêtée par nous ne prévient pas : « ended » est ce qu'envoie l'appareil qui la reprend.
  await page.evaluate(() => {
    const piste = (window as unknown as { fauxFlux: MediaStream }).fauxFlux.getTracks()[0]!
    piste.stop()
    piste.dispatchEvent(new Event('ended'))
  })
  await expect(page.getByRole('alert')).toContainText('Le micro s’est arrêté')
  await page.getByRole('button', { name: 'Réessayer' }).click()
  await expect(page.getByTestId('note')).toContainText('La 3')
  await expect.poll(() => etatDuFauxMicro(page)).toBe('live')
})

test('micro repris avant même d’être branché : l’écran le dit (#106)', async ({ page }) => {
  await fauxMicro(page, [{ midi: 69 }])
  await page.goto('./#/piano')
  // Sur le prototype : WebKit peut oublier ce qu'on pose sur `navigator.mediaDevices` lui-même.
  // Et après le chargement : l'ordre de deux scripts posés d'avance n'est pas garanti.
  await page.evaluate(() => {
    const vrai = MediaDevices.prototype.getUserMedia
    MediaDevices.prototype.getUserMedia = async function (contraintes) {
      const flux = await vrai.call(this, contraintes)
      flux.getTracks().forEach((piste) => piste.stop())
      return flux
    }
  })
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await expect(page.getByRole('alert')).toContainText('Le micro s’est arrêté')
})
