import { afterEach, describe, expect, it, vi } from 'vitest'
import { NIVEAUX } from '../../src/core/oreille'

/** Un contexte audio dont on choisit l'état, et qui note qu'on l'a repris. */
function fauxContexte(etat: string) {
  const reprises = vi.fn(() => Promise.resolve())
  const rien = () => undefined
  const reglage = { value: 0, setValueAtTime: rien, linearRampToValueAtTime: rien, exponentialRampToValueAtTime: rien }
  const noeud = () => ({ gain: reglage, frequency: reglage, type: '', setPeriodicWave: rien, connect: (suivant: unknown) => suivant, disconnect: rien, start: rien, stop: rien, onended: null })
  class Contexte {
    state = etat
    currentTime = 0
    destination = {}
    resume = reprises
    createGain = noeud
    createWaveShaper = noeud
    createOscillator = noeud
    createPeriodicWave = () => ({})
  }
  vi.stubGlobal('AudioContext', Contexte)
  vi.stubGlobal('window', { dispatchEvent: () => true })
  return reprises
}

describe('un son manque, hors ligne (#124, #176)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
    vi.restoreAllMocks()
    vi.doUnmock('smplr')
  })

  /** Un réseau dont on choisit les pannes, et des instruments qui notent ce qu'ils jouent, avec quels enregistrements. */
  async function banc(rate: (url: string) => boolean, illisible: (url: string) => boolean = () => false, reseau?: EventTarget) {
    let heure = 1000
    vi.spyOn(performance, 'now').mockImplementation(() => heure)
    fauxContexte('suspended')
    if (reseau) vi.stubGlobal('window', { dispatchEvent: () => true, addEventListener: reseau.addEventListener.bind(reseau) })
    const ondes: number[][] = []
    const etat = { rate, illisible }
    const demandes: string[] = []
    const decoder = vi.fn(async (octets: ArrayBuffer) => {
      const url = new TextDecoder().decode(octets)
      if (etat.illisible(url)) throw new Error('illisible')
      return { url }
    })
    vi.stubGlobal('OfflineAudioContext', class { decodeAudioData = decoder })
    vi.stubGlobal('fetch', async (url: string) => {
      demandes.push(url)
      if (etat.rate(url)) throw new TypeError('hors ligne')
      return new Response(url)
    })
    vi.stubGlobal('document', { documentElement: { dataset: {} } })
    const simples = vi.fn()
    const Contexte = AudioContext as unknown as new () => { createOscillator: () => object }
    vi.stubGlobal('AudioContext', class extends Contexte {
      suspend = async () => undefined
      declare createPeriodicWave: (r: Float32Array, i: Float32Array) => object
      constructor() {
        super()
        const creer = this.createOscillator
        this.createOscillator = () => (simples(), creer())
        this.createPeriodicWave = (_: Float32Array, image: Float32Array) => (ondes.push([...image].map((x) => Math.round(x * 10) / 10)), {})
      }
    })
    const instruments: { sons: string[]; joues: number[]; forces: number[]; arretes: number }[] = []
    vi.doMock('smplr', () => ({
      Scheduler: () => ({}),
      Sampler: (_: unknown, { buffers }: { buffers: object }) => {
        const moi = { sons: Object.keys(buffers), joues: [] as number[], forces: [] as number[], arretes: 0 }
        instruments.push(moi)
        return { ready: Promise.resolve(), start: ({ note, velocity }: { note: number; velocity: number }) => void (moi.joues.push(note), moi.forces.push(velocity)), stop: () => void moi.arretes++, dispose: () => void moi.arretes++ }
      },
    }))
    const synthe = await import('../../src/audio/synthe')
    return { ...synthe, etat, demandes, decoder, simples, instruments, ondes, attendre: (ms: number) => void (heure += ms) }
  }

  for (const panne of ['introuvable', 'illisible'] as const) {
    it(`${panne} : les autres notes gardent leur enregistrement, sans rien redemander à chaque note`, async () => {
      const la3 = (url: string) => url.endsWith('/piano/A3.mp3')
      const b = await (panne === 'introuvable' ? banc(la3) : banc(() => false, la3))
      await b.preparer()
      expect(b.demandes).toHaveLength(35)
      for (const midi of [57, 60, 64]) b.jouerNote(midi)
      b.jouerNote(57, 1, 'corde')
      await b.preparer()
      expect(b.simples).not.toHaveBeenCalled()
      expect(b.instruments.flatMap((i) => i.joues)).toHaveLength(4)
      expect(b.demandes).toHaveLength(35)
    })
  }

  it('le son manquant revient : lui seul est redemandé et décodé, et une coupure fait taire aussi l’instrument remplacé', async () => {
    const b = await banc((url) => url.endsWith('/piano/A3.mp3'))
    await b.preparer()
    expect(b.decoder).toHaveBeenCalledTimes(34)
    b.jouerNote(57)
    b.etat.rate = () => false
    b.attendre(29_000)
    b.jouerNote(57)
    await b.preparer()
    expect(b.demandes).toHaveLength(35)
    b.attendre(2000)
    b.jouerNote(57)
    await b.preparer()
    expect(b.demandes.slice(35)).toEqual(['./sons/piano/A3.mp3'])
    expect(b.decoder).toHaveBeenCalledTimes(35)
    // La guitare était entière : elle n'est pas rebranchée.
    expect(b.instruments).toHaveLength(3)
    b.jouerNote(57)
    expect(b.instruments[2]!.joues).toEqual([57])
    b.couperLeSon()
    expect(b.instruments.map((i) => i.arretes)).toEqual([1, 1, 1])
    b.attendre(60_000)
    b.jouerNote(57)
    await b.preparer()
    expect(b.demandes).toHaveLength(36)
  })

  it('tout manque : des notes simples, un essai toutes les trente secondes, puis les vrais instruments', async () => {
    const b = await banc(() => true)
    b.jouerNote(60)
    await b.preparer()
    b.jouerNote(62)
    await b.preparer()
    expect(b.simples).toHaveBeenCalledTimes(2)
    expect(b.demandes).toHaveLength(35)
    expect(b.decoder).not.toHaveBeenCalled()
    b.etat.rate = () => false
    b.attendre(31_000)
    b.jouerNote(64)
    await b.preparer()
    b.jouerNote(65)
    expect(b.simples).toHaveBeenCalledTimes(3)
    expect(b.demandes).toHaveLength(70)
  })

  it('le réseau revient : la note suivante redemande sans attendre trente secondes (#182)', async () => {
    const reseau = new EventTarget()
    const b = await banc(() => true, undefined, reseau)
    b.jouerNote(60)
    await b.preparer()
    b.etat.rate = () => false
    b.attendre(1000)
    reseau.dispatchEvent(new Event('online'))
    b.jouerNote(62)
    await b.preparer()
    expect(b.demandes).toHaveLength(70)
  })

  it('le réseau revient pendant une lecture qui échoue ensuite : la note suivante redemande quand même (#182)', async () => {
    const reseau = new EventTarget()
    const b = await banc(() => true, undefined, reseau)
    const premiere = b.chargerLesSons()
    reseau.dispatchEvent(new Event('online'))
    await premiere
    b.etat.rate = () => false
    await b.chargerLesSons()
    expect(b.demandes).toHaveLength(70)
  })

  it('un accord joue chaque note moins fort qu’une note seule', async () => {
    const b = await banc(() => false)
    await b.preparer()
    b.jouerNote(60, 1, 'corde')
    b.jouerAccord([40, 47, 52, 55, 59, 64])
    expect(b.instruments.flatMap((i) => i.forces)).toEqual([100, 64, 64, 64, 64, 64, 64])
  })

  it('une note de secours grave porte des harmoniques, pour s’entendre sur un téléphone ; une aiguë reste simple', async () => {
    const b = await banc(() => true)
    b.jouerNote(64)
    expect(b.ondes).toEqual([])
    // Le mi grave et le sol (196 Hz) : sous le seuil tous les deux.
    b.jouerNote(55)
    b.jouerNote(40)
    expect(b.ondes).toHaveLength(2)
    // Au-dessus de la note, de quoi être entendu : l'octave et les suivantes.
    expect(b.ondes[0]!.slice(2).filter((x) => x > 0).length).toBeGreaterThanOrEqual(3)
    // La note elle-même reste la plus forte : l'oreille entend la même hauteur.
    expect(Math.max(...b.ondes[0]!)).toBe(b.ondes[0]![1])
  })

  it('un son qui n’en finit pas d’arriver ne retient pas les autres', async () => {
    vi.useFakeTimers()
    try {
      const b = await banc(() => false)
      const demander = fetch
      vi.stubGlobal('fetch', (url: string) => (url.endsWith('/piano/A3.mp3') ? new Promise(() => undefined) : demander(url)))
      b.jouerNote(60)
      await vi.advanceTimersByTimeAsync(3100)
      b.jouerNote(60)
      expect(b.simples).toHaveBeenCalledTimes(1)
      expect(b.instruments.flatMap((i) => i.joues)).toEqual([60])
    } finally {
      vi.useRealTimers()
    }
  })

  it('ni ceux qui arrivent après lui : ils se branchent à mesure', async () => {
    vi.useFakeTimers()
    try {
      const b = await banc(() => false)
      const demander = fetch
      const plusTard = (url: string) => new Promise((ok) => setTimeout(() => ok(demander(url)), 5000))
      vi.stubGlobal('fetch', (url: string) => (url.endsWith('/guitare/E5.mp3') ? new Promise(() => undefined) : url.includes('/piano/') ? plusTard(url) : demander(url)))
      b.jouerNote(60)
      await vi.advanceTimersByTimeAsync(3100)
      b.jouerNote(60)
      expect(b.simples).toHaveBeenCalledTimes(2)
      await vi.advanceTimersByTimeAsync(3000)
      b.jouerNote(60)
      expect(b.simples).toHaveBeenCalledTimes(2)
      expect(b.instruments.flatMap((i) => i.joues)).toEqual([60])
    } finally {
      vi.useRealTimers()
    }
  })

  it('rien ne manque : les deux animaux du jeu d’oreille sont joués par la même guitare, à tous les niveaux', async () => {
    const b = await banc(() => false)
    await b.preparer()
    const notes = NIVEAUX.flatMap((n) => [...n.graves, ...n.aigus])
    for (const midi of notes) b.jouerNote(midi, 1, 'corde')
    expect(b.simples).not.toHaveBeenCalled()
    expect(b.instruments.flatMap((i) => i.joues)).toEqual(notes)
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
