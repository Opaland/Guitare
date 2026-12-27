import type { Page } from '@playwright/test'

interface Son { hz: number; forme: string }

/** Écoute les notes qui partent, et celles qu'on coupe : c'est le son qu'on veut prouver, pas l'image. */
export async function ecouterLesNotes(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { sons: { hz: number; forme: string }[]; coupures: number }
    w.sons = []
    w.coupures = 0
    const partir = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (...args) {
      w.sons.push({ hz: this.frequency.value, forme: this.type })
      return partir.apply(this, args)
    }
    const couper = OscillatorNode.prototype.stop
    OscillatorNode.prototype.stop = function (...args) {
      if (args.length === 0) w.coupures++
      return couper.apply(this, args)
    }
  })
  const sons = () => page.evaluate(() => (window as unknown as { sons: Son[] }).sons)
  return {
    departs: async () => (await sons()).length,
    /** Une note = trois partiels ; le premier est sa hauteur. */
    notes: async () => (await sons()).filter((_, i) => i % 3 === 0),
    coupures: () => page.evaluate(() => (window as unknown as { coupures: number }).coupures),
  }
}

/** L'application passe derrière une autre, ou revient. */
export const cacher = (page: Page, cachee: boolean) =>
  page.evaluate((c) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => c })
    document.dispatchEvent(new Event('visibilitychange'))
  }, cachee)
