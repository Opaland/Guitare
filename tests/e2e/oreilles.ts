import { expect, type Page } from '@playwright/test'

interface Son { hz: number; timbre: string }

/** Écoute les notes qui partent, et celles qu'on coupe : c'est le son qu'on veut prouver, pas l'image. */
export async function ecouterLesNotes(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { sons: { hz: number; timbre: string }[]; coupures: number }
    w.sons = []
    w.coupures = 0
    window.addEventListener('doremi:note', (e) => w.sons.push((e as CustomEvent).detail))
    window.addEventListener('doremi:coupure', (e) => (w.coupures += (e as CustomEvent<number>).detail))
  })
  const sons = () => page.evaluate(() => (window as unknown as { sons: Son[] }).sons)
  return {
    departs: async () => (await sons()).length,
    notes: sons,
    coupures: () => page.evaluate(() => (window as unknown as { coupures: number }).coupures),
  }
}

/** L'application passe derrière une autre, ou revient. */
export const cacher = (page: Page, cachee: boolean) =>
  page.evaluate((c) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => c })
    document.dispatchEvent(new Event('visibilitychange'))
  }, cachee)

/** Un premier toucher dans le vide, puis les enregistrements branchés : avant, l'application joue ses notes de secours. */
export async function instrumentsPrets(page: Page) {
  await page.locator('h1').first().click()
  await expect(page.locator('html')).toHaveAttribute('data-sons', 'prets')
}
