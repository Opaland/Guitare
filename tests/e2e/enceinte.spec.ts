import { ecartEnCents } from '../../src/core/notes'
import { expect, test } from './banc'
import { brancherUneOreille } from './enceinte'
import { instrumentsPrets } from './oreilles'
import { choisirLesGommettes } from './gommettes'

const AUDIBLE = 0.01
const MUET = 0.002
/** À moins de 20 centièmes de la note attendue (numéro MIDI). */
const juste = (hz: number, midi: number) => hz > 0 && Math.abs(ecartEnCents(hz, midi)) < 20

test('une touche s’entend à sa hauteur, et encore après avoir quitté puis rouvert l’écran', async ({ page }) => {
  const oreille = await brancherUneOreille(page)
  await page.goto('./#/jouer')
  await instrumentsPrets(page)
  const toucher = async () => {
    await page.getByRole('group', { name: "Le clavier à l'écran" }).getByRole('button').first().click()
    await expect.poll(async () => juste(await oreille.hauteur(), 60)).toBe(true)
    expect(await oreille.volume()).toBeGreaterThan(AUDIBLE)
  }
  await toucher()
  await page.goto('./#/')
  await page.goto('./#/jouer')
  await toucher()
})

test('« Stop » fait le silence, et la note suivante s’entend de nouveau', async ({ page }) => {
  const oreille = await brancherUneOreille(page)
  await page.goto('./#/morceaux/frere-jacques')
  await instrumentsPrets(page)
  const ecouter = page.getByRole('button', { name: 'Écouter', exact: true })
  await ecouter.click()
  await expect.poll(oreille.volume).toBeGreaterThan(AUDIBLE)
  await page.getByRole('button', { name: 'Stop' }).click()
  await page.waitForTimeout(400)
  expect(await oreille.maximum(1500)).toBeLessThan(MUET)
  await ecouter.click()
  await expect.poll(oreille.volume).toBeGreaterThan(AUDIBLE)
})

test('sans les enregistrements, la note de secours s’entend, juste, et « Stop » la coupe', async ({ page }) => {
  await page.route('**/sons/**', (r) => r.abort())
  const oreille = await brancherUneOreille(page)
  await page.goto('./#/morceaux/frere-jacques')
  await page.getByRole('button', { name: 'Écouter', exact: true }).click()
  // Frère Jacques commence sur un do.
  await expect.poll(async () => juste(await oreille.hauteur(), 60)).toBe(true)
  await page.getByRole('button', { name: 'Stop' }).click()
  await page.waitForTimeout(400)
  expect(await oreille.maximum(1500)).toBeLessThan(MUET)
})

test('le tambour s’entend', async ({ page }) => {
  const oreille = await brancherUneOreille(page)
  await page.goto('./#/oreille/tambour')
  await page.getByRole('button', { name: 'Commencer : écouter' }).click()
  await expect.poll(oreille.volume, { intervals: [30] }).toBeGreaterThan(AUDIBLE)
})

test('à la guitare, ce sont les enregistrements de guitare qui sonnent', async ({ page }) => {
  await choisirLesGommettes({ page })
  await page.addInitScript(() => {
    const w = window as unknown as { joues: number[] }
    w.joues = []
    const partir = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...a: [number?]) {
      if (this.buffer && this.buffer.duration > 1) w.joues.push(this.buffer.getChannelData(0).subarray(4000, 5000).reduce((s, x) => s + Math.abs(x), 0))
      return partir.apply(this, a)
    }
  })
  await page.goto('./#/accords')
  await instrumentsPrets(page)
  await page.getByRole('button', { name: 'À la guitare' }).click()
  await page.getByRole('button', { name: 'La mineur, violet' }).click()
  const joues = await page.evaluate(() => (window as unknown as { joues: number[] }).joues)
  expect(joues.length).toBeGreaterThan(2)
  const guitare = await page.evaluate(async () => {
    const noms = ['E2', 'Gs2', 'A2', 'B2', 'D3', 'E3', 'Fs3', 'G3', 'A3', 'B3', 'Cs4', 'Ds4', 'E4', 'Fs4', 'Gs4', 'A4', 'B4', 'E5']
    const c = new OfflineAudioContext(1, 1, 44100)
    return Promise.all(noms.map(async (n) => (await c.decodeAudioData(await (await fetch(`./sons/guitare/${n}.mp3`)).arrayBuffer())).getChannelData(0).subarray(4000, 5000).reduce((s, x) => s + Math.abs(x), 0)))
  })
  for (const j of joues) expect(guitare.some((g) => Math.abs(g - j) < 1e-3)).toBe(true)
})
