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

describe('un contexte audio figé est abandonné, comme au micro (lot 54)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
    vi.restoreAllMocks()
  })

  /** Des contextes qui se disent en marche ; `avance` : leur horloge suit-elle la nôtre ? */
  async function banc() {
    let heure = 1000
    vi.spyOn(performance, 'now').mockImplementation(() => heure)
    fauxContexte('running')
    const Base = AudioContext as unknown as new () => { currentTime: number }
    const crees: { etat: string; avance: boolean; coups: number; fermer: ReturnType<typeof vi.fn>; suspendre: ReturnType<typeof vi.fn> }[] = []
    vi.stubGlobal('AudioContext', class extends Base {
      moi = { etat: 'running', avance: false, coups: 0, fermer: vi.fn(async () => undefined), suspendre: vi.fn(async () => undefined) }
      close = this.moi.fermer
      suspend = this.moi.suspendre
      constructor() {
        super()
        crees.push(this.moi)
        const { moi } = this
        const creer = (this as unknown as { createOscillator: () => object }).createOscillator
        Object.assign(this, { createOscillator: () => (moi.coups++, creer()) })
        const depart = heure
        Object.defineProperty(this, 'state', { get: () => moi.etat })
        Object.defineProperty(this, 'currentTime', { get: () => (moi.avance ? (heure - depart) / 1000 : 0) })
      }
    })
    const synthe = await import('../../src/audio/synthe')
    return { ...synthe, crees, attendre: (ms: number) => void (heure += ms) }
  }

  it('il n’avance pas depuis quatre secondes : fermé, et le toucher suivant sonne sur un neuf', async () => {
    const { jouerTambour, crees, attendre } = await banc()
    jouerTambour()
    attendre(3900)
    jouerTambour()
    expect(crees).toHaveLength(1)
    attendre(200)
    jouerTambour()
    expect(crees).toHaveLength(2)
    expect(crees[0]!.fermer).toHaveBeenCalledTimes(1)
    expect(crees[1]!.coups).toBe(1)
    // Le neuf a droit à son propre délai.
    attendre(3000)
    jouerTambour()
    expect(crees).toHaveLength(2)
  })

  it('il avance : le même pour toujours, même figé un moment puis reparti', async () => {
    const { jouerTambour, crees, attendre } = await banc()
    jouerTambour()
    crees[0]!.avance = true
    for (let i = 0; i < 5; i++) {
      attendre(60_000)
      jouerTambour()
    }
    expect(crees).toHaveLength(1)
    expect(crees[0]!.fermer).not.toHaveBeenCalled()
  })

  it('figé en quittant l’écran : fermé au lieu d’être gardé pour le suivant', async () => {
    const { jouerTambour, reposer, crees, attendre } = await banc()
    jouerTambour()
    attendre(5000)
    reposer()
    expect(crees[0]!.fermer).toHaveBeenCalledTimes(1)
    jouerTambour()
    expect(crees).toHaveLength(2)
  })

  // Un appel en bandeau, Siri : l'enfant continue de toucher, l'appareil rend le son plus tard.
  for (const etat of ['interrupted', 'suspended']) {
    it(`« ${etat} » dix secondes puis repris : le même contexte, jamais un neuf qui resterait muet`, async () => {
      const { jouerTambour, crees, attendre } = await banc()
      jouerTambour()
      crees[0]!.etat = etat
      for (let i = 0; i < 5; i++) {
        attendre(2000)
        jouerTambour()
      }
      crees[0]!.etat = 'running'
      jouerTambour()
      crees[0]!.avance = true
      attendre(1000)
      jouerTambour()
      expect(crees).toHaveLength(1)
      expect(crees[0]!.fermer).not.toHaveBeenCalled()
    })
  }

  it('interrompu sans être retouché, puis on quitte l’écran : gardé', async () => {
    const { jouerTambour, reposer, crees, attendre } = await banc()
    jouerTambour()
    crees[0]!.etat = 'interrupted'
    attendre(10_000)
    reposer()
    expect(crees[0]!.fermer).not.toHaveBeenCalled()
  })

  it('les vrais instruments suivent : la note d’après l’abandon ne part jamais sur ceux du contexte fermé', async () => {
    // Une fabrique par contexte, pour savoir sur lequel chaque enregistrement est joué.
    const joues: unknown[] = []
    vi.doMock('smplr', () => ({
      Scheduler: () => ({}),
      Sampler: (c: unknown) => ({ ready: Promise.resolve(), start: () => void joues.push(c), stop: () => undefined }),
    }))
    vi.stubGlobal('OfflineAudioContext', class { decodeAudioData = async () => ({}) })
    vi.stubGlobal('fetch', async () => new Response('son'))
    vi.stubGlobal('document', { documentElement: { dataset: {} } })
    const { jouerNote, preparer, crees, attendre } = await banc()
    jouerNote(60)
    await preparer()
    jouerNote(60)
    expect(joues).toHaveLength(1)
    attendre(5000)
    jouerNote(60)
    // Pas encore rebranchés : une note simple, sur le contexte neuf.
    expect(crees).toHaveLength(2)
    expect(joues).toHaveLength(1)
    expect(crees[1]!.coups).toBe(1)
    await preparer()
    jouerNote(60)
    expect(joues).toHaveLength(2)
    expect(joues[1]).not.toBe(joues[0])
    vi.doUnmock('smplr')
  })

  it('en pause parce qu’on a quitté l’écran : son horloge arrêtée n’est pas une panne (règle 5)', async () => {
    const { jouerTambour, reposer, crees, attendre } = await banc()
    jouerTambour()
    reposer()
    expect(crees[0]!.suspendre).toHaveBeenCalledTimes(1)
    attendre(60_000)
    jouerTambour()
    expect(crees).toHaveLength(1)
  })
})
