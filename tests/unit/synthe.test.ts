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

describe('un son manque, hors ligne (#124)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it('les notes simples prennent le relais, sans décoder à chaque note des sons qui ne serviront pas', async () => {
    fauxContexte('running')
    const decoder = vi.fn(async () => ({}))
    vi.stubGlobal('OfflineAudioContext', class { decodeAudioData = decoder })
    const demander = vi.fn(async (url: string) => {
      if (url.endsWith('/A3.mp3')) throw new TypeError('hors ligne')
      return new Response('son')
    })
    vi.stubGlobal('fetch', demander)
    const simples = vi.fn()
    const Contexte = AudioContext
    vi.stubGlobal('AudioContext', class extends Contexte {
      createOscillator = () => {
        simples()
        return { frequency: { setValueAtTime: () => undefined }, connect: (n: unknown) => n, start: () => undefined, stop: () => undefined } as unknown as OscillatorNode
      }
    })
    const { jouerNote, preparer } = await import('../../src/audio/synthe')
    jouerNote(60)
    await expect(preparer()).rejects.toThrow('hors ligne')
    const parEssai = demander.mock.calls.length
    expect(parEssai).toBeGreaterThan(0)
    // Un échec ne condamne pas les vrais instruments : la note suivante redemande tout, une fois.
    jouerNote(62)
    await expect(preparer()).rejects.toThrow('hors ligne')
    expect(demander).toHaveBeenCalledTimes(2 * parEssai)
    await new Promise((r) => setTimeout(r, 20))
    expect(simples).toHaveBeenCalledTimes(2)
    expect(decoder).not.toHaveBeenCalled()
  })
})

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
