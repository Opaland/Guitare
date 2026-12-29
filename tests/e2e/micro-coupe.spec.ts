import type { Page } from '@playwright/test'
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

/** L'appareil garde la piste ouverte mais n'y met plus rien. Sur le prototype : WebKit peut refaire l'objet piste. */
const rendreMuette = (page: Page, muette: boolean) =>
  page.evaluate((m) => {
    const w = window as unknown as { lectures: number }
    w.lectures = 0
    Object.defineProperty(MediaStreamTrack.prototype, 'muted', { configurable: true, get: () => (w.lectures++, m) })
    for (const piste of (window as unknown as { fauxFlux?: MediaStream }).fauxFlux?.getTracks() ?? []) piste.dispatchEvent(new Event(m ? 'mute' : 'unmute'))
  }, muette)

test('micro rendu muet par l’appareil : l’écran le dit au lieu d’accuser le clavier, et « Réessayer » réentend (#150)', async ({ page }) => {
  await fauxMicro(page, [{ midi: 69 }])
  await page.goto('./#/morceaux/coucou')
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect(page.getByTestId('entendu')).toContainText('La')
  await rendreMuette(page, true)
  await expect(page.getByRole('alert')).toContainText('Le micro s’est arrêté', { timeout: 6000 })
  await expect(page.getByTestId('vers-controle')).toHaveCount(0)
  await expect(page.getByRole('alert')).toContainText('fermez complètement l’application puis rouvrez-la')
  await expect.poll(() => etatDuFauxMicro(page)).toBe('ended')
  await rendreMuette(page, false)
  await page.getByRole('button', { name: 'Réessayer' }).click()
  await expect(page.getByTestId('entendu')).toContainText('La')
})

test('une coupure brève ne déclenche rien, même répétée (#150)', async ({ page }) => {
  await fauxMicro(page, [{ midi: 69 }])
  await page.goto('./#/piano')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await expect(page.getByTestId('note')).toContainText('La 3')
  // Trois fois 900 ms : plus de deux secondes en tout, jamais d'affilée.
  for (let i = 0; i < 3; i++) {
    await rendreMuette(page, true)
    await page.waitForTimeout(900)
    await rendreMuette(page, false)
    await page.waitForTimeout(200)
  }
  await page.waitForTimeout(1500)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByTestId('note')).toContainText('La 3')
})

test('piste déjà muette à l’ouverture : dite aussi ; partie avant l’alerte, rien ne suit (#150)', async ({ page }) => {
  await fauxMicro(page, [{ midi: 69 }])
  await page.goto('./#/piano')
  await rendreMuette(page, true)
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await expect(page.getByTestId('note')).toBeVisible()
  // L'écoute regarde la piste à chaque tour : c'est à cela qu'on voit si elle tourne encore.
  const lectures = () => page.evaluate(() => (window as unknown as { lectures: number }).lectures)
  await expect.poll(lectures).toBeGreaterThan(0)
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect.poll(() => etatDuFauxMicro(page)).toBe('ended')
  const enPartant = await lectures()
  await page.waitForTimeout(2500)
  expect(await lectures()).toBe(enPartant)
  // Rendu parce qu'on est parti, pas deux secondes plus tard par l'alerte d'un écran qu'on ne voit plus.
  expect(await page.evaluate(() => (window as unknown as { doremiMicro: string[] }).doremiMicro.join('\n'))).not.toContain('muette')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.goto('./#/piano')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await expect(page.getByRole('alert')).toContainText('Le micro s’est arrêté', { timeout: 6000 })
})

test('l’écran gelé pendant un à-coup ne compte pas comme un micro muet (#150)', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { gel: number }
    w.gel = 0
    const vraie = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (f) => vraie((t) => f(t + w.gel))
  })
  await fauxMicro(page, [{ midi: 69 }])
  await page.goto('./#/piano')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await expect(page.getByTestId('note')).toContainText('La 3')
  await rendreMuette(page, true)
  const lectures = () => page.evaluate(() => (window as unknown as { lectures: number }).lectures)
  await expect.poll(lectures).toBeGreaterThan(0)
  // Dix secondes sans une image, puis trois tours de plus.
  const avant = await page.evaluate(() => (((window as unknown as { gel: number }).gel = 10_000), (window as unknown as { lectures: number }).lectures))
  await expect.poll(async () => (await lectures()) >= avant + 3 || (await page.getByRole('alert').count()) > 0).toBe(true)
  await rendreMuette(page, false)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByTestId('note')).toContainText('La 3')
})

test('écran quitté pendant la demande de micro, jamais répondue : le contexte audio est en pause (#152)', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { contextes: AudioContext[] }
    w.contextes = []
    window.AudioContext = class extends AudioContext {
      constructor(o?: AudioContextOptions) {
        super(o)
        w.contextes.push(this)
      }
    }
    MediaDevices.prototype.getUserMedia = () => new Promise(() => undefined)
  })
  await page.goto('./#/piano')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  const etats = () => page.evaluate(() => (window as unknown as { contextes: AudioContext[] }).contextes.map((c) => c.state))
  // Il tourne bien pendant la demande : sans cela, « en pause » ne prouverait rien.
  await expect.poll(etats).toContain('running')
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect.poll(etats).not.toContain('running')
  await page.waitForTimeout(500)
  expect(await etats()).not.toContain('running')
})

test('une demande abandonnée ne coupe pas l’écoute suivante, ni en partant ni en revenant trop tard (#152)', async ({ page }) => {
  // Le contexte de l'application : celui où elle branche le micro.
  await page.addInitScript(() => {
    const vrai = AudioContext.prototype.createMediaStreamSource
    AudioContext.prototype.createMediaStreamSource = function (flux) {
      ;(window as unknown as { ecoute: AudioContext }).ecoute = this
      return vrai.call(this, flux)
    }
  })
  await fauxMicro(page, [{ midi: 69 }], [1500, 0])
  await page.goto('./#/piano')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await page.getByRole('link', { name: 'Retour' }).click()
  await page.goto('./#/morceaux/coucou')
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect(page.getByTestId('entendu')).toContainText('La')
  const etat = () => page.evaluate(() => (window as unknown as { ecoute: AudioContext }).ecoute.state)
  expect(await etat()).toBe('running')
  // La première demande répond enfin : son micro est rendu, le contexte commun reste à l'écoute en cours.
  await expect.poll(() => page.evaluate(() => (window as unknown as { doremiMicro: string[] }).doremiMicro.join('\n'))).toContain('micro rendu : l’écran a été quitté')
  await page.waitForTimeout(300)
  expect(await etat()).toBe('running')
  await expect(page.getByRole('alert')).toHaveCount(0)
})
