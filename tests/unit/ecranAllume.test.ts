import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { garderAllume } from '../../src/ecranAllume'

/** #149 : un seul verrou d'écran, compté par demandeurs. */
const page = { hidden: false, retour: new Set<() => void>(), addEventListener: (_: string, f: () => void) => void page.retour.add(f), removeEventListener: (_: string, f: () => void) => void page.retour.delete(f) }
const suite = () => new Promise((r) => setTimeout(r, 0))
const voir = async (hidden: boolean) => {
  page.hidden = hidden
  page.retour.forEach((f) => f())
  await suite()
}
let journal: string[]
const verrou = () => ({ release: async () => void journal.push('rendu') })
const poser = (request?: () => Promise<unknown>) => vi.stubGlobal('navigator', request ? { wakeLock: { request } } : {})

beforeEach(() => {
  journal = []
  page.hidden = false
  vi.stubGlobal('document', page)
  poser(async () => (journal.push('pris'), verrou()))
})
afterEach(() => {
  expect(page.retour.size, 'plus aucun demandeur : plus rien n’est écouté').toBe(0)
  vi.unstubAllGlobals()
})

describe('l’écran allumé', () => {
  it('deux demandeurs, un seul verrou, rendu quand le dernier s’en va', async () => {
    const micro = garderAllume()
    const ronde = garderAllume()
    await suite()
    expect(journal).toEqual(['pris'])
    micro()
    micro() // rendre deux fois ne prend pas la place d'un autre
    await suite()
    expect(journal).toEqual(['pris'])
    ronde()
    await suite()
    expect(journal).toEqual(['pris', 'rendu'])
  })

  it('accordé après l’arrêt : rendu aussitôt', async () => {
    let accorder: (v: unknown) => void = () => {}
    poser(() => new Promise((ok) => (accorder = ok)))
    const rendre = garderAllume()
    rendre()
    await suite()
    expect(journal).toEqual([])
    accorder(verrou())
    await suite()
    expect(journal).toEqual(['rendu'])
  })

  it('repris au retour au premier plan, seulement s’il sert encore', async () => {
    const rendre = garderAllume()
    await suite()
    await voir(true)
    await voir(false)
    expect(journal).toEqual(['pris', 'rendu', 'pris'])
    await voir(true)
    rendre()
    await voir(false)
    expect(journal).toEqual(['pris', 'rendu', 'pris', 'rendu'])
  })

  it('absent ou refusé, rien ne casse, et on redemande la fois suivante', async () => {
    poser()
    garderAllume()()
    await suite()
    poser(async () => {
      throw new DOMException('batterie faible', 'NotAllowedError')
    })
    garderAllume()()
    await suite()
    poser(async () => (journal.push('pris'), verrou()))
    garderAllume()()
    await suite()
    expect(journal).toEqual(['pris', 'rendu'])
  })

  it('page cachée puis revenue pendant une demande refusée : on redemande, une fois, sans boucle', async () => {
    let refuser: (e: Error) => void = () => {}
    const request = vi.fn(() => new Promise((_, non) => (refuser = non)))
    poser(request)
    const rendre = garderAllume()
    await voir(true)
    await voir(false)
    expect(request).toHaveBeenCalledTimes(1)
    for (let i = 0; i < 3; i++) {
      refuser(new DOMException('page cachée', 'NotAllowedError'))
      await suite()
    }
    expect(request).toHaveBeenCalledTimes(2)
    rendre()
  })

  it('repris par le système, page visible : le verrou mort ne se garde pas, le demandeur suivant en prend un autre', async () => {
    const pris: { released: boolean; release: () => Promise<void> }[] = []
    poser(async () => (pris.push({ released: false, ...verrou() }), pris.at(-1)))
    const micro = garderAllume()
    await suite()
    pris[0]!.released = true
    const ronde = garderAllume()
    await suite()
    expect(pris).toHaveLength(2)
    micro()
    ronde()
  })
})
