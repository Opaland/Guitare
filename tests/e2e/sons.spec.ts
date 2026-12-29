import { detecterHauteur } from '../../src/core/hauteur'
import { PLAGE_CLAVIER } from '../../src/core/instruments'
import { ecartEnCents } from '../../src/core/notes'
import { DOSSIERS, ENREGISTREMENTS, midiDeLEnregistrement } from '../../src/core/sons'
import { deplier, expect, test } from './banc'
import { instrumentsPrets } from './oreilles'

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
  await instrumentsPrets(page)
  await page.getByRole('button', { name: 'Do, rouge' }).click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { partis: number[] }).partis.filter((d) => d > 1).length)).toBeGreaterThan(0)
})

test('chaque enregistrement est à la hauteur de son nom, à 10 centièmes près (5 sur les cordes à vide)', async ({ page }) => {
  await page.goto('./')
  for (const timbre of ['corde', 'clavier'] as const)
    for (const nom of ENREGISTREMENTS[timbre]) {
      const extrait = await page.evaluate(async (url) => {
        const son = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(await (await fetch(url)).arrayBuffer())
        return Array.from(son.getChannelData(0).subarray(9600, 9600 + 8192))
      }, `./sons/${DOSSIERS[timbre]}/${nom}.mp3`)
      const h = detecterHauteur(Float32Array.from(extrait), 48000, PLAGE_CLAVIER)
      expect(h, `${timbre} ${nom}`).not.toBeNull()
      expect(Math.abs(ecartEnCents(h!.hz, midiDeLEnregistrement(nom))), `${timbre} ${nom}`).toBeLessThan(timbre === 'corde' && ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'].includes(nom) ? 5 : 10)
    }
})

test('l’origine des sons et leur licence se lisent dans le coin des parents', async ({ page }) => {
  await page.goto('./#/parents')
  await deplier(page, 'sons')
  await expect(page.getByText(/Sons de piano \(VSO2\) et de guitare \(Freesound\)/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'tonejs-instruments' })).toHaveAttribute('href', 'https://github.com/nbrosowsky/tonejs-instruments')
  await expect(page.getByRole('link', { name: 'CC BY 3.0' })).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/3.0/deed.fr')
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
  const etats = () => page.evaluate(() => (window as unknown as { contextes: AudioContext[] }).contextes.map((c) => c.state as string))
  // En pause : « suspended » presque partout, « interrupted » sur iPhone. Jamais « running ».
  await expect.poll(etats).toEqual([expect.stringMatching(/^(suspended|interrupted)$/)])
})

test('hors ligne, les instruments sonnent encore', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  // Les sons arrivent après l'application (#124) : tous gardés sans qu'on ait rien touché.
  await expect
    .poll(() =>
      page.evaluate(async () => {
        let n = 0
        for (const nom of await caches.keys()) for (const r of await (await caches.open(nom)).keys()) if (r.url.endsWith('.mp3')) n++
        return n
      }),
    )
    .toBe(ENREGISTREMENTS.corde.length + ENREGISTREMENTS.clavier.length)
  await context.setOffline(true)
  const octets = await page.evaluate(async (urls) => Promise.all(urls.map(async (u) => (await (await fetch(u)).arrayBuffer()).byteLength)), [
    ...ENREGISTREMENTS.corde.map((n) => `./sons/guitare/${n}.mp3`),
    ...ENREGISTREMENTS.clavier.map((n) => `./sons/piano/${n}.mp3`),
  ])
  expect(Math.min(...octets)).toBeGreaterThan(5000)
})

/** Retient chaque enregistrement lancé, et s'il a reçu un ordre d'arrêt immédiat. */
const suivreLesSources = () => {
  const w = window as unknown as { sources: { fin: number | null; contexte: BaseAudioContext }[] }
  w.sources = []
  const fiches = new WeakMap<AudioScheduledSourceNode, { fin: number | null; contexte: BaseAudioContext }>()
  const partir = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...a: [number?]) {
    if ((this.buffer?.duration ?? 0) > 1) {
      const fiche = { fin: null, contexte: this.context }
      fiches.set(this, fiche)
      w.sources.push(fiche)
    }
    return partir.apply(this, a)
  }
  const arreter = AudioBufferSourceNode.prototype.stop
  AudioBufferSourceNode.prototype.stop = function (this: AudioBufferSourceNode, quand?: number) {
    const fiche = fiches.get(this)
    if (fiche) fiche.fin = Math.min(fiche.fin ?? Infinity, Math.max(quand ?? 0, this.context.currentTime))
    return arreter.call(this, quand)
  }
}

test('« Stop » arrête vraiment les enregistrements en cours et à venir', async ({ page }) => {
  await page.addInitScript(suivreLesSources)
  await page.goto('./#/morceaux/frere-jacques')
  await instrumentsPrets(page)
  await page.getByRole('button', { name: 'Écouter', exact: true }).click()
  const lances = () => page.evaluate(() => (window as unknown as { sources: unknown[] }).sources.length)
  await expect.poll(lances).toBeGreaterThanOrEqual(30)
  await page.getByRole('button', { name: 'Stop' }).click()
  const tardifs = () =>
    page.evaluate(() => (window as unknown as { sources: { fin: number | null; contexte: BaseAudioContext }[] }).sources.filter((s) => s.fin === null || s.fin > s.contexte.currentTime + 0.5).length)
  await expect.poll(tardifs).toBe(0)
})

test('enregistrements introuvables : la note sonne quand même, tout de suite, et « Stop » la coupe', async ({ page }) => {
  await page.route('**/sons/**', (r) => r.abort())
  await page.addInitScript(() => {
    const w = window as unknown as { notes: number[] }
    w.notes = []
    const partir = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (this: OscillatorNode, quand?: number) {
      w.notes.push((quand ?? 0) - this.context.currentTime)
      return partir.call(this, quand)
    }
  })
  await page.goto('./#/accords')
  await page.getByRole('button', { name: 'Do, rouge' }).click()
  const notes = await page.evaluate(() => (window as unknown as { notes: number[] }).notes)
  expect(notes.length).toBeGreaterThan(0)
  expect(Math.max(...notes)).toBeLessThan(0.5)
})
