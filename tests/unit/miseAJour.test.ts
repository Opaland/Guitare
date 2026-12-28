import { describe, expect, it, vi } from 'vitest'
import { creerVeille, ECART_MINIMAL } from '../../src/miseAJour'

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
    let heure = 0
    const veille = creerVeille(f.conteneur, () => heure)
    await veille.chercher() // pas encore inscrit : rien à demander
    expect(f.update).not.toHaveBeenCalled()
    await veille.inscrire('./sw.js')
    heure = ECART_MINIMAL - 1
    await veille.chercher()
    expect(f.update).not.toHaveBeenCalled() // l'inscription vient de vérifier
    heure = ECART_MINIMAL
    await veille.chercher()
    await veille.chercher()
    expect(f.update).toHaveBeenCalledTimes(1)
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
})
