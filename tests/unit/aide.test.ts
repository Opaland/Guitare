import { describe, expect, it } from 'vitest'
import { MESSAGES_MICRO } from '../../src/audio/micro'
import { AIDE_ECOUTE, estAppareilApple, navigateurPourLeMicro } from '../../src/core/aide'

describe('l’aide à l’écoute (issue 20)', () => {
  it('trois phrases : la redemande du micro, l’exemple qu’on n’entend pas, le micro bouché', () => {
    expect(AIDE_ECOUTE.redemande).toMatch(/redemande le micro à chaque ouverture : c’est normal/)
    expect(AIDE_ECOUTE.silence).toMatch(/bouton silencieux.*volume/)
    expect(AIDE_ECOUTE.silence).toMatch(/joue moins fort/)
    expect(AIDE_ECOUTE.coque).toMatch(/coque.*autre application/)
  })

  it('courtes et sans jargon', () => {
    for (const [cle, phrase] of Object.entries(AIDE_ECOUTE)) {
      expect(phrase.length, cle).toBeLessThanOrEqual(190)
      expect(phrase, cle).not.toMatch(/https|permission|AudioContext|PWA|navigateur|WebKit|getUserMedia/i)
    }
  })

  it('reconnaît un iPhone et un iPad (même celui qui se dit Mac), pas un Android ni un Mac sans écran tactile', () => {
    expect(estAppareilApple('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15')).toBe(true)
    expect(estAppareilApple('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)')).toBe(true)
    expect(estAppareilApple('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15', 5)).toBe(true)
    expect(estAppareilApple('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15', 0)).toBe(false)
    // Un Mac avec un seul point de contact (pavé, écran d'appoint) n'est pas un iPad ; à deux, si.
    expect(estAppareilApple('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15', 1)).toBe(false)
    expect(estAppareilApple('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15', 2)).toBe(true)
    expect(estAppareilApple('Mozilla/5.0 (iPod touch; CPU iPhone OS 15_0 like Mac OS X)')).toBe(true)
    expect(estAppareilApple('Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36', 5)).toBe(false)
  })

  it('les gestes de Chrome seulement pour Chrome sur Android ; ailleurs, un texte pour tous (#151)', () => {
    const android = (suite: string, appareil = 'Linux; Android 10; K') => `Mozilla/5.0 (${appareil}) AppleWebKit/537.36 (KHTML, like Gecko) ${suite}`
    for (const [nom, agent, attendu] of [
      ['Chrome, téléphone', android('Chrome/130.0.0.0 Mobile Safari/537.36'), 'chrome'],
      ['Chrome, tablette', android('Chrome/130.0.0.0 Safari/537.36'), 'chrome'],
      ['Samsung Internet', android('SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36'), 'autre'],
      ['Edge Android', android('Chrome/130.0.0.0 Mobile Safari/537.36 EdgA/130.0.0.0'), 'autre'],
      ['Opera Android', android('Chrome/130.0.0.0 Mobile Safari/537.36 OPR/86.0.0.0'), 'autre'],
      ['une application qui montre une page', android('Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36', 'Linux; Android 14; Pixel 7; wv'), 'autre'],
      ['Firefox Android', 'Mozilla/5.0 (Android 14; Mobile; rv:132.0) Gecko/132.0 Firefox/132.0', 'autre'],
      ['Chrome, ordinateur', android('Chrome/130.0.0.0 Safari/537.36', 'Windows NT 10.0; Win64; x64'), 'autre'],
      ['Safari, Mac', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15', 'autre'],
      ['Safari, iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', 'apple'],
    ] as const) expect(navigateurPourLeMicro(agent), nom).toBe(attendu)
  })

  it('les messages de panne du micro restent sans « permission » ni « AudioContext »', () => {
    for (const m of Object.values(MESSAGES_MICRO)) expect(m.titre + m.aide).not.toMatch(/permission|AudioContext|https|\bHz\b|centième/i)
  })
})
