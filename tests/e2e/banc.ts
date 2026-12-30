import { test as base, expect, type Page } from '@playwright/test'
import { DOSSIERS, ENREGISTREMENTS } from '../../src/core/sons'

/**
 * Le banc d'essai commun à tous les parcours : quand un test échoue, il rend
 * ce qu'on ne voit pas sur une capture — le carnet de bord du micro
 * (`src/audio/micro.ts`), les erreurs de console et les erreurs de page.
 * Sans cela, un échec vu seulement en CI (WebKit) reste muet.
 */
export const test = base.extend<{ temoin: void }>({
  temoin: [
    async ({ page }, use, testInfo) => {
      const console_: string[] = []
      page.on('console', (m) => {
        if (m.type() === 'error' || m.type() === 'warning') console_.push(`[${m.type()}] ${m.text()}`)
      })
      page.on('pageerror', (erreur) => console_.push(`[erreur de page] ${erreur.name} : ${erreur.message}`))
      await use()
      if (testInfo.status === testInfo.expectedStatus) return
      const etat = await page
        .evaluate(() => {
          const w = window as unknown as { doremiMicro?: string[]; fauxContexte?: AudioContext; fauxFlux?: MediaStream; fauxErreurs?: string[] }
          return {
            adresse: location.href,
            carnet: w.doremiMicro ?? [],
            fauxContexte: w.fauxContexte ? `${w.fauxContexte.state}, ${w.fauxContexte.sampleRate} Hz, t = ${w.fauxContexte.currentTime.toFixed(2)} s` : 'aucun',
            fauxFlux: w.fauxFlux ? w.fauxFlux.getTracks().map((p) => `${p.kind} ${p.readyState}${p.muted ? ' muette' : ''}`).join(', ') : 'aucun',
            fauxErreurs: w.fauxErreurs ?? [],
            boutons: [...document.querySelectorAll('button')].map((b) => `${b.innerText.trim().split('\n')[0]}${b.disabled ? ' (désactivé)' : ''}`),
            alerte: document.querySelector('[role="alert"]')?.textContent ?? null,
          }
        })
        .catch((erreur: unknown) => ({ illisible: String(erreur) }))
      const rapport = [
        `— Témoin du parcours « ${testInfo.title} » (${testInfo.project.name}, essai ${testInfo.retry + 1}) —`,
        JSON.stringify(etat, null, 2),
        'Console et erreurs de page :',
        ...(console_.length ? console_ : ['(rien)']),
      ].join('\n')
      console.log(rapport)
      await testInfo.attach('temoin', { body: rapport, contentType: 'text/plain' })
    },
    { auto: true },
  ],
})

/**
 * La famille a dit que sa guitare est une vraie : sans cela, elle est notée jouet et ne s'accorde pas.
 * N'écrit que si rien n'est encore choisi : un parcours peut la déclarer jouet ensuite.
 */
export async function vraieGuitare(page: Page) {
  await page.addInitScript(() => {
    try {
      if (localStorage.getItem('doremi.guitare') === null) localStorage.setItem('doremi.guitare', 'vraie')
    } catch {
      /* stockage interdit : le parcours le dit lui-même */
    }
  })
}

/** Ouvre une carte pliée du coin des parents, comme un parent : en touchant son titre. Déjà ouverte, elle le reste. */
export async function deplier(page: Page, id: string) {
  const carte = page.locator('details.repli', { has: page.locator(`#t-${id}`) })
  if (!(await carte.evaluate((d: HTMLDetailsElement) => d.open))) await carte.locator(':scope > summary').click()
}

export { expect }

const SONS = (['corde', 'clavier'] as const).flatMap((t) => ENREGISTREMENTS[t].map((n) => `sons/${DOSSIERS[t]}/${n}.mp3`))
/** Un des enregistrements de l'application, chez elle : toute autre adresse, même déguisée en son, est un envoi. */
export const unSonDeLApplication = (page: Page, url: string) => SONS.some((s) => new URL(s, new URL('./', page.url())).href === url)
