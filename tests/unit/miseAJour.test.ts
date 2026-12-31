import { describe, expect, it, vi } from 'vitest'
import { creerVeille, ECART_MAXIMAL_REPRISE, ECART_MINIMAL, ECART_REPRISE, installer, type SansReseau } from '../../src/miseAJour'

/** Un faux conteneur de service workers : on déclenche la prise de main à la demande. */
function faux(controleur: object | null) {
  const ecouteurs: (() => void)[] = []
  const oreilles: ((e: { data: unknown }) => void)[] = []
  const update = vi.fn(() => Promise.resolve())
  return {
    conteneur: {
      controller: controleur,
      addEventListener: (nom: 'controllerchange' | 'message', f: (e: { data: unknown }) => void) => void (nom === 'message' ? oreilles.push(f) : ecouteurs.push(f as () => void)),
      register: vi.fn(() => Promise.resolve({ update })),
    },
    prendreLaMain: () => ecouteurs.forEach((f) => f()),
    /** Le travailleur parle à la page. */
    dire: (data: string) => oreilles.forEach((f) => f({ data })),
    update,
  }
}

describe('la veille des nouveautés', () => {
  it('ne dit rien à la première installation', () => {
    const f = faux(null)
    const veille = creerVeille(f.conteneur)
    f.prendreLaMain()
    expect(veille.lire()).toBe(false)
  })

  it('annonce la version suivante, même dans la page de la première installation', () => {
    const f = faux(null)
    const veille = creerVeille(f.conteneur)
    const prevenu = vi.fn()
    veille.suivre(prevenu)
    f.prendreLaMain()
    f.prendreLaMain()
    f.prendreLaMain() // une troisième version : déjà annoncé
    expect(veille.lire()).toBe(true)
    expect(prevenu).toHaveBeenCalledTimes(1)
  })

  it('annonce la nouvelle version quand la page en avait déjà une', () => {
    const f = faux({})
    const veille = creerVeille(f.conteneur)
    f.prendreLaMain()
    expect(veille.lire()).toBe(true)
  })

  it('redemande des nouvelles, mais pas plus d’une fois par écart minimal', async () => {
    const f = faux({})
    const depart = 1_000_000_000
    let heure = depart
    const veille = creerVeille(f.conteneur, () => heure)
    await veille.chercher() // pas encore inscrit : rien à demander, et rien ne casse
    expect(f.update).not.toHaveBeenCalled()
    await veille.inscrire('./sw.js')
    expect(ECART_MINIMAL).toBe(10 * 60_000)
    heure = depart + ECART_MINIMAL - 1
    await veille.chercher()
    expect(f.update).not.toHaveBeenCalled() // l'inscription vient de vérifier
    heure = depart + ECART_MINIMAL
    await veille.chercher()
    await veille.chercher()
    expect(f.update).toHaveBeenCalledTimes(1)
  })

  it('fait rattraper les sons manqués à l’ouverture puis au retour, au même rythme (#124)', async () => {
    const f = faux({})
    const postMessage = vi.fn()
    let heure = 0
    const veille = creerVeille({ ...f.conteneur, ready: Promise.resolve({ active: { postMessage } }) }, () => heure)
    await veille.inscrire('./sw.js')
    await vi.waitFor(() => expect(postMessage.mock.calls).toEqual([['sons']]))
    await veille.chercher()
    await Promise.resolve()
    expect(postMessage).toHaveBeenCalledTimes(1)
    heure = ECART_MINIMAL
    await veille.chercher()
    await vi.waitFor(() => expect(postMessage).toHaveBeenCalledTimes(2))
  })

  it('demande les sons au nouveau travailleur dès qu’il prend la main, sans annoncer deux fois (#124)', async () => {
    const f = faux({})
    const ancien = { postMessage: vi.fn() }
    const neuf = { postMessage: vi.fn() }
    const inscription = { active: ancien }
    const conteneur = { ...f.conteneur, controller: ancien as unknown, ready: Promise.resolve(inscription) }
    const veille = creerVeille(conteneur)
    const prevenu = vi.fn()
    veille.suivre(prevenu)
    await veille.inscrire('./sw.js')
    await vi.waitFor(() => expect(ancien.postMessage).toHaveBeenCalledTimes(1))
    for (const travailleur of [neuf, { postMessage: vi.fn() }]) {
      conteneur.controller = inscription.active = travailleur
      f.prendreLaMain()
      await vi.waitFor(() => expect(travailleur.postMessage.mock.calls).toEqual([['sons']]))
    }
    expect(ancien.postMessage).toHaveBeenCalledTimes(1)
    expect(neuf.postMessage).toHaveBeenCalledTimes(1)
    expect(prevenu).toHaveBeenCalledTimes(1)
  })

  it('à la première installation, les sons ne se demandent qu’une fois (#124)', async () => {
    const f = faux(null)
    const postMessage = vi.fn()
    const veille = creerVeille({ ...f.conteneur, ready: Promise.resolve({ active: { postMessage } }) })
    await veille.inscrire('./sw.js')
    f.prendreLaMain()
    await new Promise((r) => setTimeout(r, 5))
    expect(postMessage).toHaveBeenCalledTimes(1)
  })

  it('reste muette quand le réseau manque', async () => {
    const f = faux({})
    f.update.mockImplementation(() => Promise.reject(new Error('hors ligne')))
    let heure = 0
    const veille = creerVeille(f.conteneur, () => heure)
    await veille.inscrire('./sw.js')
    heure = ECART_MINIMAL
    await expect(veille.chercher()).resolves.toBeUndefined()
  })

  it('un échec ne consomme pas l’écart : le réseau revenu, on redemande', async () => {
    const f = faux({})
    let heure = 0
    const veille = creerVeille(f.conteneur, () => heure)
    await veille.inscrire('./sw.js')
    heure = ECART_MINIMAL
    f.update.mockImplementationOnce(() => Promise.reject(new Error('hors ligne')))
    await veille.chercher()
    heure += 1000
    await veille.chercher()
    expect(f.update).toHaveBeenCalledTimes(2)
  })

  describe('une première installation coupée (#148)', () => {
    /** L'inscription aboutit, puis l'installation échoue : ni version active, ni mise à jour possible. */
    const coupee = () => {
      const f = faux(null)
      f.update.mockImplementation(() => Promise.reject(new TypeError('inscription effacée')))
      const inscription: { update: typeof f.update; active: unknown; installing: unknown } = { update: f.update, active: null, installing: null }
      f.conteneur.register.mockImplementation(() => Promise.resolve(inscription))
      return { ...f, inscription, register: f.conteneur.register }
    }

    it('au retour du réseau, on s’inscrit de nouveau, sans attendre dix minutes ; installée, plus jamais', async () => {
      const f = coupee()
      let heure = 0
      const veille = creerVeille(f.conteneur, () => heure)
      await veille.chercher() // la page n'est pas encore chargée : rien à refaire
      expect(f.register).not.toHaveBeenCalled()
      await veille.inscrire('./sw.js')
      heure = ECART_REPRISE
      await veille.chercher()
      expect(f.register.mock.calls).toEqual([['./sw.js'], ['./sw.js']])
      f.inscription.active = {}
      heure += ECART_REPRISE
      await veille.chercher()
      expect(f.register).toHaveBeenCalledTimes(2)
    })

    it('le travailleur lui-même introuvable : pareil', async () => {
      const f = coupee()
      f.register.mockImplementation(() => Promise.reject(new TypeError('hors ligne')))
      let heure = 0
      const veille = creerVeille(f.conteneur, () => heure)
      await expect(veille.inscrire('./sw.js')).rejects.toThrow()
      heure = ECART_REPRISE
      await expect(veille.chercher()).resolves.toBeUndefined()
      expect(f.register).toHaveBeenCalledTimes(2)
    })

    it('le réseau va et vient : un seul essai par écart, et le dernier retour n’est pas perdu', async () => {
      vi.useFakeTimers()
      try {
        const f = coupee()
        const veille = creerVeille(f.conteneur)
        await veille.inscrire('./sw.js')
        for (let i = 0; i < 10; i++) await veille.chercher()
        expect(vi.getTimerCount()).toBe(1)
        expect(f.register).toHaveBeenCalledTimes(1)
        await vi.advanceTimersByTimeAsync(ECART_REPRISE)
        expect(f.register).toHaveBeenCalledTimes(2)
      } finally {
        vi.useRealTimers()
      }
    })

    it.each(['l’installation échoue', 'le travailleur est introuvable'])('%s et personne ne redemande : elle réessaie seule, de moins en moins souvent, puis plus du tout une fois installée', async (panne) => {
      vi.useFakeTimers()
      try {
        const f = coupee()
        const essais: number[] = []
        f.register.mockImplementation(() => {
          essais.push(Date.now())
          return panne === 'l’installation échoue' ? Promise.resolve(f.inscription) : Promise.reject(new TypeError('hors ligne'))
        })
        const veille = creerVeille(f.conteneur)
        await veille.inscrire('./sw.js').catch(() => undefined)
        await vi.advanceTimersByTimeAsync(60 * 60_000)
        const ecarts = essais.slice(1).map((e, i) => e - essais[i]!)
        expect(ecarts.slice(0, 4)).toEqual([1, 2, 4, 8].map((n) => n * ECART_REPRISE))
        expect(new Set(ecarts.slice(6))).toEqual(new Set([ECART_MAXIMAL_REPRISE]))
        expect(essais.length).toBeLessThan(20)
        // Le réseau revient pendant une longue attente : on ne la finit pas.
        const avant = essais.length
        await vi.advanceTimersByTimeAsync(ECART_REPRISE)
        await veille.chercher()
        expect(essais.length).toBe(avant + 1)
        ;(f.conteneur as { controller: unknown }).controller = {}
        await vi.advanceTimersByTimeAsync(60 * 60_000)
        expect(essais.length).toBe(avant + 1)
        expect(vi.getTimerCount()).toBe(0)
      } finally {
        vi.useRealTimers()
      }
    })

    it('un essai encore sans réponse : pas de second par-dessus, et le retour du réseau n’attend pas la longue pause', async () => {
      vi.useFakeTimers()
      try {
        const f = coupee()
        let echouer: (e: Error) => void = () => {}
        const veille = creerVeille(f.conteneur)
        await veille.inscrire('./sw.js')
        await vi.advanceTimersByTimeAsync(3 * ECART_REPRISE)
        expect(f.register).toHaveBeenCalledTimes(3)
        // Le quatrième essai reste sans réponse ; le réseau revient pendant ce temps.
        f.register.mockImplementationOnce(() => new Promise((_, non) => (echouer = non)))
        await vi.advanceTimersByTimeAsync(6 * ECART_REPRISE)
        await veille.chercher()
        expect(f.register).toHaveBeenCalledTimes(4)
        echouer(new TypeError('hors ligne'))
        await vi.advanceTimersByTimeAsync(ECART_REPRISE)
        expect(f.register).toHaveBeenCalledTimes(5)
      } finally {
        vi.useRealTimers()
      }
    })

    it('réseau revenu pendant un essai qui finit par échouer : on réessaie après', async () => {
      vi.useFakeTimers()
      try {
        const f = coupee()
        const veille = creerVeille(f.conteneur)
        await veille.inscrire('./sw.js')
        f.inscription.installing = {}
        await vi.advanceTimersByTimeAsync(ECART_REPRISE)
        await veille.chercher()
        await vi.advanceTimersByTimeAsync(ECART_REPRISE)
        expect(f.register).toHaveBeenCalledTimes(1)
        f.inscription.installing = null
        await vi.advanceTimersByTimeAsync(ECART_REPRISE)
        expect(f.register).toHaveBeenCalledTimes(2)
      } finally {
        vi.useRealTimers()
      }
    })

    it('après plusieurs essais, les sons ne se demandent qu’une fois', async () => {
      const f = coupee()
      const postMessage = vi.fn()
      let installee: (i: { active: { postMessage: typeof postMessage } }) => void = () => {}
      const ready = new Promise<{ active: { postMessage: typeof postMessage } }>((ok) => (installee = ok))
      let heure = 0
      const veille = creerVeille({ ...f.conteneur, ready }, () => heure)
      await veille.inscrire('./sw.js')
      heure = ECART_REPRISE
      await veille.chercher()
      expect(f.register).toHaveBeenCalledTimes(2)
      installee({ active: { postMessage } })
      await new Promise((r) => setTimeout(r, 5))
      expect(postMessage.mock.calls).toEqual([['sons']])
    })
  })

  describe('« prête sans réseau » (#148)', () => {
    const travailleur = (reponse?: boolean) => ({
      postMessage: vi.fn((message: string, ports?: Transferable[]) => {
        if (message === 'prete' && reponse !== undefined) (ports![0] as MessagePort).postMessage(reponse)
      }),
    })

    it('non tant que rien n’est installé, oui dès que le travailleur a tout gardé', async () => {
      const f = faux(null)
      let installee: (i: { active: ReturnType<typeof travailleur> }) => void = () => {}
      const veille = creerVeille({ ...f.conteneur, ready: new Promise((ok) => (installee = ok)) })
      const dit: SansReseau[] = []
      const quitter = veille.suivreSansReseau((p) => dit.push(p))
      expect(dit).toEqual([false])
      installee({ active: travailleur(true) })
      await vi.waitFor(() => expect(dit).toEqual([false, true]))
      quitter()
    })

    it('un travailleur en place ne suffit pas : des fichiers manquent, on ne la dit pas prête', async () => {
      const veille = creerVeille({ ...faux({}).conteneur, ready: Promise.resolve({ active: travailleur(false) }) })
      const dit: SansReseau[] = []
      veille.suivreSansReseau((p) => dit.push(p))
      await vi.waitFor(() => expect(dit).toEqual([false]))
    })

    it('un travailleur d’avant ne répond pas : pas prête ; le nouveau prend la main, on le redemande', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      try {
        const f = faux({})
        const inscription = { active: travailleur() }
        const veille = creerVeille({ ...f.conteneur, ready: Promise.resolve(inscription) })
        const dit: SansReseau[] = []
        veille.suivreSansReseau((p) => dit.push(p))
        await vi.advanceTimersByTimeAsync(3_000)
        expect(dit).toEqual([false])
        inscription.active = travailleur(true)
        f.prendreLaMain()
        vi.useRealTimers()
        await vi.waitFor(() => expect(dit).toEqual([false, true]))
      } finally {
        vi.useRealTimers()
      }
    })

    it('l’ancien travailleur se tait, le nouveau dit oui : le délai de la première question n’efface pas sa réponse', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      try {
        const f = faux({})
        const inscription = { active: travailleur() }
        const veille = creerVeille({ ...f.conteneur, ready: Promise.resolve(inscription) })
        const dit: SansReseau[] = []
        veille.suivreSansReseau((p) => dit.push(p))
        await vi.advanceTimersByTimeAsync(1_000)
        inscription.active = travailleur(true)
        f.prendreLaMain()
        // La réponse arrive par un vrai canal, hors des fausses horloges.
        while (!dit.length) await new Promise((r) => setImmediate(r))
        expect(dit).toEqual([true])
        await vi.advanceTimersByTimeAsync(5_000)
        expect(dit).toEqual([true])
      } finally {
        vi.useRealTimers()
      }
    })

    it('sans service worker (navigation privée), jamais prête, et rien à attendre', async () => {
      const dit: SansReseau[] = []
      const veille = creerVeille(undefined)
      veille.suivreSansReseau((p) => dit.push(p))
      expect(dit).toEqual([false])
      expect(veille.possible).toBe(false)
      expect(creerVeille(faux(null).conteneur).possible).toBe(true)
      vi.useFakeTimers()
      try {
        await veille.inscrire('./sw.js')
        expect(vi.getTimerCount()).toBe(0)
      } finally {
        vi.useRealTimers()
      }
    })
  })

  describe('un fichier effacé par le téléphone (lot 54)', () => {
    const installee = async (heure: () => number) => {
      const f = faux({})
      const postMessage = vi.fn()
      const veille = creerVeille({ ...f.conteneur, ready: Promise.resolve({ active: { postMessage } }) }, heure)
      await veille.inscrire('./sw.js')
      await vi.waitFor(() => expect(postMessage).toHaveBeenCalledTimes(1))
      return { ...f, veille, postMessage }
    }

    it('reste à réparer faute de réseau : dès son retour on redemande, sans attendre dix minutes, même sans nouvelle version joignable', async () => {
      let heure = 0
      const f = await installee(() => heure)
      f.dire('a-reparer')
      f.update.mockImplementation(() => Promise.reject(new Error('serveur en panne')))
      heure = ECART_REPRISE
      await f.veille.chercher()
      await vi.waitFor(() => expect(f.postMessage.mock.calls).toEqual([['sons'], ['sons']]))
      // Ce passage n'a rien signalé : retour au rythme normal.
      heure += ECART_REPRISE
      await f.veille.chercher()
      await new Promise((r) => setTimeout(r, 5))
      expect(f.postMessage).toHaveBeenCalledTimes(2)
    })

    it('le réseau revient trop tôt et va et vient : un seul rendez-vous, jamais perdu, puis plus rien', async () => {
      vi.useFakeTimers()
      try {
        const f = faux({})
        const postMessage = vi.fn()
        const veille = creerVeille({ ...f.conteneur, ready: Promise.resolve({ active: { postMessage } }) })
        await veille.inscrire('./sw.js')
        await vi.advanceTimersByTimeAsync(0)
        f.dire('a-reparer')
        for (let i = 0; i < 10; i++) await veille.chercher()
        expect(postMessage).toHaveBeenCalledTimes(1)
        expect(vi.getTimerCount()).toBe(1)
        await vi.advanceTimersByTimeAsync(ECART_REPRISE)
        expect(postMessage).toHaveBeenCalledTimes(2)
        // Toujours pas de réseau : sans signe de son retour, on ne s'acharne pas.
        f.dire('a-reparer')
        await vi.advanceTimersByTimeAsync(60 * 60_000)
        expect(postMessage).toHaveBeenCalledTimes(2)
        expect(vi.getTimerCount()).toBe(0)
      } finally {
        vi.useRealTimers()
      }
    })

    it('réparée : « prête sans réseau » est redemandé aussitôt', async () => {
      const f = faux({})
      let entiere = false
      const active = { postMessage: (m: string, ports?: Transferable[]) => void (m === 'prete' && (ports![0] as MessagePort).postMessage(entiere)) }
      const veille = creerVeille({ ...f.conteneur, ready: Promise.resolve({ active }) })
      const dit: unknown[] = []
      veille.suivreSansReseau((p) => dit.push(p))
      await vi.waitFor(() => expect(dit).toEqual([false]))
      entiere = true
      f.dire('reparee')
      await vi.waitFor(() => expect(dit).toEqual([false, true]))
    })
  })

  describe('un navigateur qui refuse de garder l’application (lot 54)', () => {
    const jamais = new Promise<never>(() => undefined)
    const refuse = () => {
      const f = faux(null)
      f.conteneur.register.mockImplementation(() => Promise.reject(new DOMException('non', 'SecurityError')))
      return { ...f.conteneur, ready: jamais }
    }

    it('cookies bloqués : même la réserve de fichiers est refusée, on le dit, à qui écoute déjà et à qui arrive après', async () => {
      const veille = creerVeille(refuse(), Date.now, () => Promise.reject(new DOMException('non', 'SecurityError')))
      const dit: unknown[] = []
      veille.suivreSansReseau((p) => dit.push(p))
      await veille.inscrire('./sw.js').catch(() => undefined)
      await vi.waitFor(() => expect(dit).toEqual([false, 'refuse']))
      const apres: unknown[] = []
      veille.suivreSansReseau((p) => apres.push(p))
      expect(apres).toEqual(['refuse'])
    })

    it('cookies autorisés ensuite, et l’inscription passe : plus rien ne parle de refus', async () => {
      const f = refuse()
      const veille = creerVeille(f, Date.now, () => Promise.reject(new DOMException('non', 'SecurityError')))
      await veille.inscrire('./sw.js').catch(() => undefined)
      f.register.mockImplementation(() => Promise.resolve({ update: vi.fn(() => Promise.resolve()) }))
      await veille.inscrire('./sw.js')
      const dit: SansReseau[] = []
      veille.suivreSansReseau((p) => dit.push(p))
      expect(dit).toEqual([false])
    })

    it('page de connexion au wifi : la même erreur, mais la réserve s’ouvre ; ce n’est pas un refus', async () => {
      const veille = creerVeille(refuse(), Date.now, () => Promise.resolve([]))
      const dit: unknown[] = []
      veille.suivreSansReseau((p) => dit.push(p))
      await veille.inscrire('./sw.js').catch(() => undefined)
      await new Promise((r) => setTimeout(r, 5))
      expect(dit).toEqual([false])
    })
  })

  it('après un rechargement forcé (personne aux commandes, mais déjà installée), la suivante s’annonce', async () => {
    const f = faux(null)
    f.conteneur.register.mockImplementation(() => Promise.resolve({ update: f.update, active: {} }))
    const veille = creerVeille(f.conteneur)
    await veille.inscrire('./sw.js')
    f.prendreLaMain()
    expect(veille.lire()).toBe(true)
  })

  it('cherche au retour au premier plan, au retour du réseau et toutes les heures', () => {
    const ecoutes: Record<string, () => void> = {}
    let cadence = 0
    const poser = (nom: string, f: () => void) => void (ecoutes[nom] = f)
    const page = { visibilityState: 'visible', addEventListener: poser }
    vi.stubGlobal('document', page)
    vi.stubGlobal('window', { addEventListener: poser, setInterval: (f: () => void, ms: number) => ((ecoutes.heure = f), (cadence = ms)) })
    const veille = { inscrire: vi.fn(() => Promise.resolve()), chercher: vi.fn(() => Promise.resolve()) }
    installer(veille)
    ecoutes.load!()
    expect(veille.inscrire).toHaveBeenCalledWith('./sw.js')
    ecoutes.visibilitychange!()
    ecoutes.online!()
    ecoutes.heure!()
    expect(veille.chercher).toHaveBeenCalledTimes(3)
    expect(cadence).toBe(60 * 60_000)
    page.visibilityState = 'hidden'
    ecoutes.visibilitychange!()
    expect(veille.chercher).toHaveBeenCalledTimes(3)
    vi.unstubAllGlobals()
  })
})

describe('la page déjà à jour (#180)', () => {
  const connaitMuet = (a: boolean | undefined, n: boolean | undefined) => a === undefined || n === undefined
  /** Un travailleur qui répond à « a-jour » : connaît-il les fichiers de la page ? Ou qui se tait. */
  const travailleur = (connait: boolean | undefined) => ({
    postMessage: (_: unknown, ports?: Transferable[]) => {
      if (connait !== undefined) (ports?.[0] as MessagePort | undefined)?.postMessage(connait)
    },
  })

  for (const [quoi, ancien, neuf, annoncee] of [
    ['plus neuve que l’ancien travailleur, connue du neuf', false, true, false],
    ['servie par l’ancien travailleur', true, false, true],
    ['plus neuve que l’ancien, mais pas la dernière', false, false, true],
    ['connue de l’ancien comme du neuf (seuls les sons changent)', true, true, true],
    ['plus neuve que l’ancien, le neuf se tait', false, undefined, true],
    ['l’ancien se tait (version d’avant)', undefined, true, true],
  ] as const) {
    it(`${quoi} : ${annoncee ? 'annonce' : 'silence'}`, { timeout: 10_000 }, async () => {
      let prendre = () => undefined as void
      const conteneur = {
        controller: travailleur(ancien) as unknown,
        addEventListener: (type: 'controllerchange' | 'message', f: (e: { data?: unknown }) => void) => void (type === 'controllerchange' && (prendre = () => f({}))),
        register: async () => ({ update: async () => undefined }),
      }
      const veille = creerVeille(conteneur, undefined, undefined, () => ['https://famille.test/assets/a.js'])
      conteneur.controller = travailleur(neuf)
      prendre()
      await new Promise((ok) => setTimeout(ok, connaitMuet(ancien, neuf) ? 3200 : 50))
      expect(veille.lire()).toBe(annoncee)
    })
  }
})
