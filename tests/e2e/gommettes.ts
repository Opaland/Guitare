import type { Page } from '@playwright/test'

/**
 * Les parcours qui portent sur les sept gommettes choisissent ce réglage : par défaut, l'écran montre
 * le piano de la famille (lot 29). Posé une seule fois, pour ne pas défaire un choix fait en route.
 */
export async function choisirLesGommettes({ page }: { page: Page }): Promise<void> {
  await page.addInitScript(() => {
    try {
      if (localStorage.getItem('doremi.reperes') === null) localStorage.setItem('doremi.reperes', 'gommettes')
    } catch {
      /* stockage interdit : le parcours juge alors le réglage par défaut */
    }
  })
}
