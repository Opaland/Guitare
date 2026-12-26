import { test as base, expect } from '@playwright/test'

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

export { expect }
