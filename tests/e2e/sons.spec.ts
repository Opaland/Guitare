import { detecterHauteur } from '../../src/core/hauteur'
import { PLAGE_CLAVIER } from '../../src/core/instruments'
import { ecartEnCents } from '../../src/core/notes'
import { DOSSIERS, ENREGISTREMENTS, midiDeLEnregistrement } from '../../src/core/sons'
import { expect, test } from './banc'

test('toucher une touche envoie un enregistrement vers l’enceinte', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { partis: number[] }
    w.partis = []
    const partir = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      w.partis.push(this.buffer?.duration ?? 0)
      return partir.apply(this, args)
    }
  })
  await page.goto('./#/accords')
  await page.getByRole('button', { name: 'Do, rouge' }).click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { partis: number[] }).partis.filter((d) => d > 1).length)).toBeGreaterThan(0)
})

test('chaque enregistrement est à la hauteur de son nom, à 10 centièmes près', async ({ page }) => {
  await page.goto('./')
  for (const timbre of ['corde', 'clavier'] as const)
    for (const nom of ENREGISTREMENTS[timbre]) {
      const extrait = await page.evaluate(async (url) => {
        const son = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(await (await fetch(url)).arrayBuffer())
        return Array.from(son.getChannelData(0).subarray(9600, 9600 + 8192))
      }, `./sons/${DOSSIERS[timbre]}/${nom}.mp3`)
      const h = detecterHauteur(Float32Array.from(extrait), 48000, PLAGE_CLAVIER)
      expect(h, `${timbre} ${nom}`).not.toBeNull()
      expect(Math.abs(ecartEnCents(h!.hz, midiDeLEnregistrement(nom))), `${timbre} ${nom}`).toBeLessThan(10)
    }
})

test('l’origine des sons et leur licence se lisent dans le coin des parents', async ({ page }) => {
  await page.goto('./#/parents')
  await expect(page.getByRole('link', { name: 'tonejs-instruments' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'CC BY 3.0' })).toBeVisible()
})

test('après un premier toucher sur un écran muet, le contexte audio ne reste pas à tourner (règle 5)', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { contextes: AudioContext[] }
    w.contextes = []
    window.AudioContext = class extends AudioContext {
      constructor() {
        super()
        w.contextes.push(this)
      }
    }
  })
  await page.goto('./#/parents')
  await page.getByRole('heading', { name: 'Quoi de neuf' }).click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { contextes: AudioContext[] }).contextes.map((c) => c.state))).toEqual(['suspended'])
})

test('hors ligne, les instruments sonnent encore', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await context.setOffline(true)
  const octets = await page.evaluate(async (urls) => Promise.all(urls.map(async (u) => (await (await fetch(u)).arrayBuffer()).byteLength)), [
    ...ENREGISTREMENTS.corde.map((n) => `./sons/guitare/${n}.mp3`),
    ...ENREGISTREMENTS.clavier.map((n) => `./sons/piano/${n}.mp3`),
  ])
  expect(Math.min(...octets)).toBeGreaterThan(5000)
})
