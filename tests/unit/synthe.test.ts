import { afterEach, describe, expect, it, vi } from 'vitest'

/** Un contexte audio dont on choisit l'état, et qui note qu'on l'a repris. */
function fauxContexte(etat: string) {
  const reprises = vi.fn(() => Promise.resolve())
  const rien = () => undefined
  const reglage = { value: 0, setValueAtTime: rien, linearRampToValueAtTime: rien, exponentialRampToValueAtTime: rien }
  const noeud = () => ({ gain: reglage, frequency: reglage, type: '', connect: (suivant: unknown) => suivant, disconnect: rien, start: rien, stop: rien, onended: null })
  class Contexte {
    state = etat
    currentTime = 0
    destination = {}
    resume = reprises
    createGain = noeud
    createOscillator = noeud
  }
  vi.stubGlobal('AudioContext', Contexte)
  vi.stubGlobal('window', { dispatchEvent: () => true })
  return reprises
}

describe('le son revient après une coupure de l’appareil (#108)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  // « interrupted » : ce que dit l'iPhone après un appel ou un écran verrouillé.
  for (const etat of ['interrupted', 'suspended']) {
    it(`contexte « ${etat} » : repris au son suivant`, async () => {
      const reprises = fauxContexte(etat)
      const { jouerTambour } = await import('../../src/audio/synthe')
      jouerTambour()
      expect(reprises).toHaveBeenCalled()
    })
  }

  it('contexte en marche : rien à reprendre', async () => {
    const reprises = fauxContexte('running')
    const { jouerTambour } = await import('../../src/audio/synthe')
    jouerTambour()
    expect(reprises).not.toHaveBeenCalled()
  })
})
