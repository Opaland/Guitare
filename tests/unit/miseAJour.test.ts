import { describe, expect, it, vi } from 'vitest'
import { creerVeille, ECART_MINIMAL, installer } from '../../src/miseAJour'

/** Un faux conteneur de service workers : on déclenche la prise de main à la demande. */
function faux(controleur: object | null) {
  const ecouteurs: (() => void)[] = []
  const update = vi.fn(() => Promise.resolve())
  return {
    conteneur: {
      controller: controleur,
      addEventListener: (_: 'controllerchange', f: () => void) => void ecouteurs.push(f),
      register: vi.fn(() => Promise.resolve({ update })),
    },
    prendreLaMain: () => ecouteurs.forEach((f) => f()),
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
