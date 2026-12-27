import { describe, expect, it } from 'vitest'
import config from '../../playwright.config'

describe('les parcours ne jugent jamais une build périmée', () => {
  it('reconstruisent avant de servir, et ne reprennent pas un serveur resté ouvert', () => {
    const serveur = Array.isArray(config.webServer) ? config.webServer[0]! : config.webServer!
    expect(serveur.command).toMatch(/^npx vite build && /)
    expect(serveur.reuseExistingServer).toBe(false)
  })
})
