import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'

const ORIGINE = 'https://famille.test/Guitare/'
const adresse = (x: string | Request) => new URL(typeof x === 'string' ? x : x.url, ORIGINE).href
const empreinte = (texte: string) => createHash('sha256').update(texte).digest('hex')

/** Un cache comme celui du navigateur : `addAll` est tout ou rien, `put` refuse une réponse partielle. */
class FauxCache {
  contenu = new Map<string, Response>()
  /** `place` : le nombre de sons que le téléphone peut garder, tous caches réunis. */
  constructor(
    private reseau: (r: Request) => Promise<Response>,
    private place: () => boolean = () => true,
  ) {}
  async addAll(liste: Request[]) {
    const recues = await Promise.all(liste.map(async (r) => [r.url, await this.reseau(r)] as const))
    if (recues.some(([, r]) => !r.ok || r.status === 206)) throw new TypeError('addAll')
    for (const [url, r] of recues) this.contenu.set(url, r)
  }
  async put(cle: string, r: Response) {
    if (r.status === 206) throw new TypeError('put')
    if (!this.place()) throw new DOMException('plein', 'QuotaExceededError')
    this.contenu.set(adresse(cle), r)
  }
  async match(cle: string | Request, { ignoreSearch = false }: CacheQueryOptions = {}) {
    const voulue = (url: string) => (ignoreSearch ? url.split('?')[0]! : url)
    for (const [url, r] of this.contenu) if (voulue(url) === voulue(adresse(cle))) return r.clone()
    return undefined
  }
  async delete(cle: string) {
    return this.contenu.delete(adresse(cle))
  }
  lire = async (cle: string) => (await this.match(cle))?.text()
}

type Reponse = () => Response | Promise<Response>

/** Le vrai travailleur (src/sw.modele.js), avec un faux réseau et de faux caches qu'on peut lui faire partager. */
function travailleur(reseau: Record<string, Reponse>, { version = 'neuve', armoire = new Map<string, FauxCache>(), sons = { 'sons/a.mp3': 'son a', 'sons/b.mp3': 'son b' } as Record<string, string>, place = Infinity, page = 'page', AbortSignal = globalThis.AbortSignal as object } = {}) {
  const demandes: { url: string; cache: string }[] = []
  /** Ce que le travailleur dit aux pages ouvertes. */
  const dits: string[] = []
  const ecouteurs: Record<string, (e: object) => void> = {}
  class Demande {
    url: string
    cache: string
    method = 'GET'
    mode: string
    constructor(url: string, o: { cache?: string; mode?: string } = {}) {
      this.url = adresse(url)
      this.cache = o.cache ?? 'default'
      this.mode = o.mode ?? 'cors'
    }
  }
  const sonsGardes = () => [...armoire.values()].flatMap((c) => [...c.contenu.keys()]).filter((url) => url.endsWith('.mp3')).length
  const fetch = async (r: Request, { signal }: { signal?: AbortSignal } = {}) => {
    const chemin = r.url.slice(ORIGINE.length).split('?')[0] || './'
    demandes.push({ url: chemin, cache: r.cache })
    const reponse = reseau[chemin]
    if (!reponse) throw new TypeError('hors ligne')
    return Promise.race([reponse(), new Promise<never>((_, non) => signal?.addEventListener('abort', () => non(signal.reason)))])
  }
  const caches = {
    open: async (nom: string) => {
      if (!armoire.has(nom)) armoire.set(nom, new FauxCache(fetch, () => sonsGardes() < place))
      return armoire.get(nom)!
    },
    keys: async () => [...armoire.keys()],
    delete: async (nom: string) => armoire.delete(nom),
    match: async (cle: string | Request) => {
      for (const c of armoire.values()) if (await c.match(cle)) return c.match(cle)
      return undefined
    },
  }
  const self = {
    addEventListener: (nom: string, f: (typeof ecouteurs)[string]) => void (ecouteurs[nom] = f),
    skipWaiting: vi.fn(async () => undefined),
    clients: { claim: vi.fn(async () => undefined), matchAll: async () => [{ postMessage: (m: string) => void dits.push(m) }] },
    location: new URL('sw.js', ORIGINE),
  }
  const source = readFileSync('src/sw.modele.js', 'utf8')
    .replace('__VERSION__', version)
    .replace("'__FICHIERS__'", "['./', 'assets/a.js']")
    .replace("'__EMPREINTES__'", JSON.stringify({ './': empreinte(page), 'assets/a.js': empreinte('code') }))
    .replace("'__SONS__'", JSON.stringify(Object.fromEntries(Object.entries(sons).map(([f, t]) => [f, empreinte(t)]))))
  new Function('self', 'caches', 'fetch', 'Request', 'AbortSignal', source)(self, caches, fetch, Demande, AbortSignal)
  const lancer = async (nom: string, e: object = {}) => {
    let fini: Promise<unknown> = Promise.resolve()
    ecouteurs[nom]?.({ ...e, waitUntil: (p: Promise<unknown>) => (fini = p) })
    await fini
  }
  return {
    self,
    armoire,
    demandes,
    dits,
    cache: () => armoire.get(`doremi-${version}`)!,
    installer: () => lancer('install'),
    activer: () => lancer('activate'),
    rattraper: () => lancer('message', { data: 'sons' }),
    prete: async () => {
      const postMessage = vi.fn()
      await lancer('message', { data: 'prete', ports: [{ postMessage }] })
      return postMessage.mock.calls
    },
    demander: async (url: string, mode?: string) => {
      let rendue: Promise<Response> | undefined
      ecouteurs.fetch!({ request: new Demande(url, { mode }), respondWith: (p: Promise<Response>) => (rendue = p) })
      return (await rendue)!
    },
  }
}

const dit = (texte: string, status = 200): Reponse => () => new Response(texte, { status })
const APPLI = { './': dit('page'), 'assets/a.js': dit('code') }
const TOUT = { ...APPLI, 'sons/a.mp3': dit('son a'), 'sons/b.mp3': dit('son b') }

/** L'ancienne version, gardée en entier, dans l'armoire que la neuve va trouver. */
async function ancienne(sons: Record<string, string>) {
  const t = travailleur({ ...APPLI, './': dit('ancienne page'), ...Object.fromEntries(Object.entries(sons).map(([f, s]) => [f, dit(s)])) }, { version: 'ancienne', sons, page: 'ancienne page' })
  await t.installer()
  await t.rattraper()
  return t.armoire
}

describe('le service worker', () => {
  it('précharge l’application sans passer par le cache du navigateur', async () => {
    const t = travailleur(TOUT)
    await t.installer()
    expect(t.demandes.slice(0, 2)).toEqual([
      { url: './', cache: 'reload' },
      { url: 'assets/a.js', cache: 'reload' },
    ])
  })

  it('un son introuvable ou qui n’arrive jamais ne bloque pas l’installation (#124)', async () => {
    const t = travailleur({ ...APPLI, 'sons/a.mp3': dit('', 404), 'sons/b.mp3': () => new Promise(() => undefined) })
    await t.installer()
    expect(t.self.skipWaiting).toHaveBeenCalled()
    expect(await t.cache().lire('./')).toBe('page')
    expect(await t.cache().lire('assets/a.js')).toBe('code')
  })

  it('l’application, elle, reste tout ou rien', async () => {
    const t = travailleur({ ...TOUT, 'assets/a.js': dit('', 500) })
    await expect(t.installer()).rejects.toThrow()
    expect(t.self.skipWaiting).not.toHaveBeenCalled()
  })

  describe('l’installation ne garde que sa version (#174)', () => {
    it.each([
      ['le code d’une autre version', { 'assets/a.js': dit('code suivant') }],
      ['la page d’une autre version', { './': dit('page d’avant') }],
      ['une page de connexion au wifi', { './': dit('<html>') }],
    ])('%s : elle échoue, n’est pas dite prête, et l’ancienne version reste entière', async (_, melange) => {
      const armoire = await ancienne({ 'sons/a.mp3': 'son a' })
      const reseau: Record<string, Reponse> = { ...APPLI, ...melange }
      const t = travailleur(reseau, { armoire })
      await expect(t.installer()).rejects.toThrow()
      expect(t.self.skipWaiting).not.toHaveBeenCalled()
      expect([...armoire.keys()]).toEqual(['doremi-ancienne'])
      expect(await armoire.get('doremi-ancienne')!.lire('./')).toBe('ancienne page')
      expect(await armoire.get('doremi-ancienne')!.lire('assets/a.js')).toBe('code')
      // Une demande par fichier : pas de nouvel essai de lui-même.
      expect(t.demandes).toHaveLength(2)
      // La publication finie, l'essai suivant aboutit.
      Object.assign(reseau, APPLI)
      await t.installer()
      expect(await t.prete()).toEqual([[true]])
    })

    it('la page retouchée par l’hébergeur est gardée si elle nomme le code de cette version, et se répare de même', async () => {
      const retouchee = '<script src="./assets/a.js"></script><script src="/mesure.js"></script>'
      const t = travailleur({ ...APPLI, './': dit(retouchee) })
      await t.installer()
      expect(await t.cache().lire('./')).toBe(retouchee)
      await t.cache().delete('./')
      await t.rattraper()
      expect(await t.cache().lire('./')).toBe(retouchee)
    })

    it('téléphone plein au milieu : rien d’à moitié gardé ; mais un cache déjà là n’est jamais effacé', async () => {
      for (const deja of [false, true]) {
        const t = travailleur(APPLI)
        if (deja) await t.installer()
        const put = vi.spyOn(FauxCache.prototype, 'put').mockImplementation(async () => {
          throw new DOMException('plein', 'QuotaExceededError')
        })
        try {
          await expect(t.installer()).rejects.toThrow()
        } finally {
          put.mockRestore()
        }
        expect([...t.armoire.keys()]).toEqual(deja ? ['doremi-neuve'] : [])
        if (deja) expect(await t.prete()).toEqual([[true]])
      }
    })
  })

  describe('le code effacé, à l’ouverture (#174)', () => {
    async function sansCode(reseau: Record<string, Reponse>) {
      const t = travailleur(reseau)
      await t.installer()
      await t.cache().delete('assets/a.js')
      return t
    }

    it('avec réseau, la page vient du serveur : elle nomme des fichiers qui existent encore', async () => {
      const reseau: Record<string, Reponse> = { ...APPLI }
      const t = await sansCode(reseau)
      reseau['./'] = dit('page suivante')
      t.demandes.length = 0
      expect(await (await t.demander('./', 'navigate')).text()).toBe('page suivante')
      expect(t.demandes).toEqual([{ url: './', cache: 'no-cache' }])
      // Pas gardée : elle n'est pas de cette version.
      expect(await t.cache().lire('./')).toBe('page')
    })

    it('le serveur redirige : la page gardée, le navigateur refuserait une réponse redirigée (#180)', async () => {
      const reseau: Record<string, Reponse> = { ...APPLI }
      const t = await sansCode(reseau)
      reseau['./'] = () => Object.defineProperty(new Response('page de connexion'), 'redirected', { value: true })
      expect(await (await t.demander('./', 'navigate')).text()).toBe('page')
    })

    it.each([['en panne', 503], ['introuvable', 404]])('serveur %s : la page gardée, qui sait dire ce qui manque', async (_, status) => {
      const reseau: Record<string, Reponse> = { ...APPLI }
      const t = await sansCode(reseau)
      reseau['./'] = dit('', status)
      expect(await (await t.demander('./', 'navigate')).text()).toBe('page')
    })

    it('réseau qui ne répond jamais : la page gardée, puis l’échec du code, qui montre le message', async () => {
      const reseau: Record<string, Reponse> = { ...APPLI }
      const t = await sansCode(reseau)
      reseau['./'] = reseau['assets/a.js'] = () => new Promise(() => undefined)
      vi.useFakeTimers()
      try {
        const page = t.demander('./', 'navigate')
        await vi.advanceTimersByTimeAsync(10_000)
        expect(await (await page).text()).toBe('page')
        const code = t.demander('assets/a.js')
        await vi.advanceTimersByTimeAsync(10_000)
        expect((await code).type).toBe('error')
      } finally {
        vi.useRealTimers()
      }
    })

    it('réseau lent mais vivant : ni la page ni le code ne sont coupés', async () => {
      const reseau: Record<string, Reponse> = { ...APPLI }
      const t = await sansCode(reseau)
      const lente = (texte: string): Reponse => () => new Promise((ok) => setTimeout(() => ok(new Response(texte)), 8_000))
      reseau['./'] = lente('page suivante')
      reseau['assets/a.js'] = lente('code')
      vi.useFakeTimers()
      try {
        for (const [f, mode, texte] of [['./', 'navigate', 'page suivante'], ['assets/a.js', 'cors', 'code']] as const) {
          const rendue = t.demander(f, mode)
          await vi.advanceTimersByTimeAsync(8_000)
          expect(await (await rendue).text()).toBe(texte)
        }
      } finally {
        vi.useRealTimers()
      }
    })

    it('sans réseau : la page gardée ; et si elle manque aussi, sa copie index.html', async () => {
      const reseau: Record<string, Reponse> = { ...APPLI }
      const t = await sansCode(reseau)
      delete reseau['./']
      expect(await (await t.demander('./', 'navigate')).text()).toBe('page')
      await t.cache().put('index.html', new Response('copie'))
      await t.cache().delete('./')
      expect(await (await t.demander('./', 'navigate')).text()).toBe('copie')
    })
  })

  it('se dit prêt quand toute l’application est gardée, même sans les sons ; pas s’il en manque un fichier (#148)', async () => {
    const t = travailleur(APPLI)
    await t.installer()
    expect(await t.prete()).toEqual([[true]])
    await t.cache().delete('assets/a.js')
    expect(await t.prete()).toEqual([[false]])
    // La question ne coûte rien au réseau.
    expect(t.demandes).toHaveLength(2)
  })

  describe('un fichier de l’application effacé par le téléphone (lot 54)', () => {
    const APRES = { ...TOUT } as Record<string, Reponse>
    async function abimee(reseau: Record<string, Reponse> = { ...APRES }) {
      const t = travailleur(reseau)
      await t.installer()
      await t.rattraper()
      expect(t.dits).toEqual([])
      await t.cache().delete('assets/a.js')
      t.demandes.length = 0
      return { t, reseau }
    }

    it('se répare au passage suivant, une seule fois, et le dit à la page', async () => {
      const { t } = await abimee()
      await t.rattraper()
      expect(await t.cache().lire('assets/a.js')).toBe('code')
      expect(await t.prete()).toEqual([[true]])
      expect(t.dits).toEqual(['reparee'])
      await t.rattraper()
      expect(t.demandes).toEqual([{ url: 'assets/a.js', cache: 'no-cache' }])
      expect(t.dits).toEqual(['reparee'])
    })

    it.each([
      ['le fichier d’une autre version', 'code suivant', 200],
      ['une page de connexion au wifi', '<html>', 200],
      ['une erreur', 'code', 503],
      ['un morceau', 'code', 206],
    ])('le serveur rend %s : jamais gardé, une demande par passage, et rien ne promet une réparation', async (_, texte, status) => {
      const { t, reseau } = await abimee()
      reseau['assets/a.js'] = dit(texte, status)
      await t.rattraper()
      expect(await t.cache().lire('assets/a.js')).toBeUndefined()
      expect(await t.prete()).toEqual([[false]])
      expect(t.demandes).toHaveLength(1)
      expect(t.dits).toEqual([])
    })

    it('sans réseau, il dit qu’il reste à réparer ; le réseau revenu, il répare', async () => {
      const { t, reseau } = await abimee()
      delete reseau['assets/a.js']
      await t.rattraper()
      expect(t.dits).toEqual(['a-reparer'])
      reseau['assets/a.js'] = dit('code')
      await t.rattraper()
      expect(t.dits).toEqual(['a-reparer', 'reparee'])
    })

    it('téléphone plein : rien ne casse, et il n’est pas redemandé sans fin', async () => {
      const { t } = await abimee()
      t.cache().put = async () => {
        throw new DOMException('plein', 'QuotaExceededError')
      }
      await t.rattraper()
      expect(t.demandes).toHaveLength(1)
      expect(t.dits).toEqual([])
    })
  })

  it('les sons se rattrapent ensuite, et ceux qu’on a ne se redemandent pas (#124)', async () => {
    const reseau: Record<string, Reponse> = { ...TOUT, 'sons/a.mp3': dit('', 503) }
    const t = travailleur(reseau)
    await t.installer()
    await t.activer()
    await t.rattraper()
    expect(await t.cache().lire('sons/a.mp3')).toBeUndefined()
    expect(await t.cache().lire('sons/b.mp3')).toBe('son b')
    reseau['sons/a.mp3'] = dit('son a')
    t.demandes.length = 0
    await t.rattraper()
    await t.rattraper()
    expect(await t.cache().lire('sons/a.mp3')).toBe('son a')
    // Une demande par son manquant et par passage, pas davantage.
    expect(t.demandes.map((d) => d.url)).toEqual(['sons/a.mp3'])
  })

  it('un son manquant est gardé quand la page le demande (#124)', async () => {
    const t = travailleur(TOUT)
    await t.installer()
    expect(await (await t.demander('sons/a.mp3?x')).text()).toBe('son a')
    expect(await t.cache().lire('sons/a.mp3')).toBe('son a')
    t.demandes.length = 0
    expect(await (await t.demander('sons/a.mp3')).text()).toBe('son a')
    expect(t.demandes).toEqual([])
  })

  it.each([
    ['en erreur', 'son a', 404],
    ['partielle', 'son a', 206],
    ['tronquée', 'son', 200],
    ['d’une page de connexion au wifi, ou d’une autre version', '<html>', 200],
  ])('une réponse %s n’est jamais gardée, mais la page la reçoit (#124)', async (_, texte, status) => {
    const t = travailleur({ ...APPLI, 'sons/a.mp3': dit(texte, status) })
    await t.installer()
    await t.rattraper()
    const rendue = await t.demander('sons/a.mp3')
    expect(rendue.status).toBe(status)
    expect(await rendue.text()).toBe(texte)
    expect(await t.cache().lire('sons/a.mp3')).toBeUndefined()
  })

  it('le même son demandé deux fois en même temps ne part qu’une fois sur le réseau', async () => {
    const t = travailleur(TOUT)
    await t.installer()
    t.demandes.length = 0
    const [, , r] = await Promise.all([t.rattraper(), t.demander('sons/a.mp3'), t.demander('sons/a.mp3')])
    expect(await r.text()).toBe('son a')
    expect(t.demandes.filter((d) => d.url === 'sons/a.mp3')).toHaveLength(1)
  })

  it('à la mise à jour, les sons inchangés sont repris de l’ancienne version, les autres non (#124)', async () => {
    const armoire = await ancienne({ 'sons/a.mp3': 'son a', 'sons/b.mp3': 'vieux son b' })
    const t = travailleur(APPLI, { armoire })
    await t.installer()
    // Rien n'est jeté tant que la neuve n'est pas là.
    expect([...armoire.keys()]).toEqual(['doremi-ancienne', 'doremi-neuve'])
    await t.activer()
    expect([...armoire.keys()]).toEqual(['doremi-neuve'])
    expect(await t.cache().lire('sons/a.mp3')).toBe('son a')
    expect(await t.cache().lire('sons/b.mp3')).toBeUndefined()
    expect(t.self.clients.claim).toHaveBeenCalled()
  })

  it('une mise à jour ratée laisse l’ancienne version entière', async () => {
    const armoire = await ancienne({ 'sons/a.mp3': 'son a' })
    const t = travailleur({ './': dit('page') }, { armoire })
    await expect(t.installer()).rejects.toThrow()
    expect(await armoire.get('doremi-ancienne')!.lire('assets/a.js')).toBe('code')
    expect(await armoire.get('doremi-ancienne')!.lire('sons/a.mp3')).toBe('son a')
  })

  it('tué avant d’avoir jeté l’ancienne version, il ne sert pas l’ancienne page', async () => {
    const armoire = await ancienne({})
    const t = travailleur(APPLI, { armoire })
    await t.installer()
    expect(await (await t.demander('./', 'navigate')).text()).toBe('page')
  })

  it('un téléphone plein n’empêche ni la prise de main, ni le son demandé', async () => {
    const armoire = await ancienne({ 'sons/a.mp3': 'son a' })
    const t = travailleur(TOUT, { armoire })
    await t.installer()
    t.cache().put = async () => {
      throw new DOMException('plein', 'QuotaExceededError')
    }
    await t.activer()
    expect(t.self.clients.claim).toHaveBeenCalled()
    expect(await (await t.demander('sons/a.mp3')).text()).toBe('son a')
  })

  it('presque plein, la mise à jour déplace les sons un par un : une seule place libre suffit à tous les garder', async () => {
    const sons = { 'sons/a.mp3': 'son a', 'sons/b.mp3': 'son b', 'sons/c.mp3': 'son c' }
    const armoire = await ancienne(sons)
    const t = travailleur(APPLI, { armoire, sons, place: 4 })
    await t.installer()
    await t.activer()
    for (const [f, s] of Object.entries(sons)) expect(await t.cache().lire(f), f).toBe(s)
  })

  it('les caches d’un autre site de la même origine ne sont jamais effacés', async () => {
    const armoire = await ancienne({})
    armoire.set('autre-site', new FauxCache(async () => new Response()))
    const t = travailleur(APPLI, { armoire })
    await t.installer()
    await t.activer()
    expect([...armoire.keys()]).toEqual(['autre-site', 'doremi-neuve'])
  })

  it('un son gardé répond aussi à une adresse à paramètre, sans réseau', async () => {
    const t = travailleur(TOUT)
    await t.installer()
    await t.rattraper()
    t.demandes.length = 0
    expect(await (await t.demander('sons/a.mp3?x')).text()).toBe('son a')
    expect(await (await t.demander('./?source=icone', 'navigate')).text()).toBe('page')
    expect(t.demandes).toEqual([])
  })

  it('un son se redemande au serveur, pas au cache du navigateur, qui rendrait l’ancien', async () => {
    const t = travailleur(TOUT)
    await t.installer()
    t.demandes.length = 0
    await t.rattraper()
    expect(t.demandes).toEqual([
      { url: 'sons/a.mp3', cache: 'no-cache' },
      { url: 'sons/b.mp3', cache: 'no-cache' },
    ])
  })

  it.each([
    ['AbortSignal.timeout', globalThis.AbortSignal],
    ['un navigateur qui ne l’a pas', {}],
  ])('un son qui n’arrive jamais est abandonné au bout d’une minute, puis se redemande (%s)', async (_, signal) => {
    vi.useFakeTimers()
    // Celui de Node n'écoute pas les faux minuteurs.
    vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
      const c = new AbortController()
      setTimeout(() => c.abort(new DOMException('trop long', 'TimeoutError')), ms)
      return c.signal
    })
    try {
      const reseau: Record<string, Reponse> = { ...TOUT, 'sons/a.mp3': () => new Promise(() => undefined) }
      const t = travailleur(reseau, { AbortSignal: signal })
      await t.installer()
      let fini = false
      const passage = t.rattraper().then(() => (fini = true))
      await vi.advanceTimersByTimeAsync(59_000)
      expect(fini).toBe(false)
      await vi.advanceTimersByTimeAsync(2_000)
      await passage // sans délai maximal, il ne finirait jamais
      reseau['sons/a.mp3'] = dit('son a')
      await t.rattraper()
      expect(await t.cache().lire('sons/a.mp3')).toBe('son a')
    } finally {
      vi.useRealTimers()
      vi.restoreAllMocks()
    }
  })

  it('sans réseau : la page s’ouvre, un son manquant échoue sans tout casser', async () => {
    const reseau: Record<string, Reponse> = { ...APPLI }
    const t = travailleur(reseau)
    await t.installer()
    delete reseau['./']
    expect(await (await t.demander('ailleurs', 'navigate')).text()).toBe('page')
    expect((await t.demander('sons/a.mp3')).type).toBe('error')
  })
})
