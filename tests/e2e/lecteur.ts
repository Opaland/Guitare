import type { Page } from '@playwright/test'

interface Lecteur { dites: string[]; titres: string[] }

/**
 * Note ce qu'un lecteur d'écran aurait à dire : le texte neuf de chaque zone annoncée. Comme lui, ce qui est caché ou
 * `aria-live="off"` se tait, et n'est pas rattrapé quand la zone reparle ; une zone réécrite à l'identique ne dit
 * rien ; une zone née avec son texte non plus, puisqu'elle n'était pas encore surveillée. `titres` : ce que le focus,
 * déplacé par l'application, fait lire.
 */
export async function ecouterLesAnnonces(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Lecteur
    w.dites = []
    w.titres = []
    const lus = new WeakMap<Element, string>()
    const lire = (e: Element) => {
      const copie = e.cloneNode(true) as Element
      copie.querySelectorAll('[aria-hidden="true"], [aria-live="off"]').forEach((x) => x.remove())
      return (copie.textContent ?? '').replace(/\s+/g, ' ').trim()
    }
    const relire = () => {
      for (const zone of document.querySelectorAll('[aria-live], [role="status"], [role="alert"]')) {
        const texte = lire(zone)
        const avant = lus.get(zone)
        lus.set(zone, texte)
        if (texte && avant !== undefined && texte !== avant && zone.getAttribute('aria-live') !== 'off') w.dites.push(texte)
      }
    }
    new MutationObserver(relire).observe(document, { subtree: true, childList: true, characterData: true, attributes: true })
    document.addEventListener('focusin', ({ target }) => {
      const e = target as HTMLElement
      if (e.getAttribute('tabindex') === '-1') w.titres.push((e.textContent ?? '').trim())
    })
  })
  const lire = (quoi: keyof Lecteur) => page.evaluate((q) => (window as unknown as Lecteur)[q], quoi)
  return {
    dites: () => lire('dites'),
    titres: () => lire('titres'),
    oublier: () => page.evaluate(() => { Object.assign(window, { dites: [], titres: [] }) }),
  }
}

/** Allonge le silence d'une zone quand le focus y arrive (`SILENCE_DE_LA_ZONE`, 500 ms) : la note tombe dedans, même sur une machine lente. */
export async function allongerLeSilence(page: Page, duree: number) {
  await page.addInitScript((d) => {
    const attendre = window.setTimeout.bind(window)
    window.setTimeout = ((f: () => void, ms?: number) => attendre(f, ms === 500 ? d : ms)) as typeof window.setTimeout
  }, duree)
}
