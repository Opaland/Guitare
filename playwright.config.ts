import { defineConfig, devices } from '@playwright/test'

/**
 * Les parcours sont joués sur la build de production (dist/), servie par
 * `vite preview` : c'est elle que GitHub Pages publie, service worker compris.
 *
 * CHROME : chemin d'un Chrome déjà installé (poste sans accès au CDN de
 * Playwright). En CI, le Chromium de Playwright est utilisé.
 */
const executablePath = process.env.CHROME || undefined

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    // L'appareil de la famille n'est pas à l'heure de Greenwich : les dates se jugent à Paris.
    timezoneId: 'Europe/Paris',
    locale: 'fr-FR',
    launchOptions: { executablePath },
  },
  projects:
    process.env.NAVIGATEUR === 'webkit'
      ? [{ name: 'iphone', use: { ...devices['iPhone 14'] } }]
      : [
          { name: 'telephone', use: { ...devices['Pixel 7'] } },
          { name: 'ordinateur', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
        ],
  webServer: {
    // Reconstruit avant de servir, et ne reprend jamais un serveur resté ouvert :
    // sinon les parcours jugent une build périmée (issue 41).
    command: 'npx vite build && npm run preview',
    url: 'http://localhost:4173',
    reuseExistingServer: false,
  },
})
