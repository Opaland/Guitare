import type { Page } from '@playwright/test'
import { detecterHauteur } from '../../src/core/hauteur'
import { PLAGE_CLAVIER } from '../../src/core/instruments'

/**
 * Écoute ce qui arrive réellement à l'enceinte : tout ce qui se branche sur la
 * sortie passe aussi par un analyseur. Ni les événements de l'application ni
 * les `start()` ne prouvent qu'on entend quelque chose.
 */
export async function brancherUneOreille(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { oreille?: AnalyserNode }
    const brancher = AudioNode.prototype.connect as (this: AudioNode, ...a: unknown[]) => AudioNode
    AudioNode.prototype.connect = function (this: AudioNode, ...a: unknown[]) {
      if (a[0] instanceof AudioDestinationNode && this.context instanceof AudioContext) {
        if (!w.oreille || w.oreille.context !== this.context) {
          w.oreille = this.context.createAnalyser()
          w.oreille.fftSize = 8192
        }
        brancher.call(this, w.oreille)
      }
      return brancher.apply(this, a)
    } as typeof AudioNode.prototype.connect
  })
  const trame = () =>
    page.evaluate(() => {
      const o = (window as unknown as { oreille?: AnalyserNode }).oreille
      if (!o || (o.context as AudioContext).state !== 'running') return { signal: [] as number[], frequence: 48000 }
      const t = new Float32Array(o.fftSize)
      o.getFloatTimeDomainData(t)
      return { signal: Array.from(t), frequence: o.context.sampleRate }
    })
  const volumeDe = (s: number[]) => (s.length ? Math.sqrt(s.reduce((a, x) => a + x * x, 0) / s.length) : 0)
  return {
    volume: async () => volumeDe((await trame()).signal),
    /** Le plus fort entendu pendant `ms`. */
    async maximum(ms: number) {
      let max = 0
      for (const fin = Date.now() + ms; Date.now() < fin; ) max = Math.max(max, volumeDe((await trame()).signal))
      return max
    },
    /** La hauteur entendue, ou 0. */
    async hauteur() {
      const { signal, frequence } = await trame()
      return (signal.length && detecterHauteur(Float32Array.from(signal), frequence, PLAGE_CLAVIER)?.hz) || 0
    },
  }
}
