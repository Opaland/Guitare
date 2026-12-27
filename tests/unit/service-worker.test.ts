import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('le service worker', () => {
  it('précharge les fichiers sans passer par le cache du navigateur', async () => {
    const ecouteurs: Record<string, (e: { waitUntil: (p: Promise<unknown>) => void }) => void> = {}
    const demandes: { url: string; cache?: string }[] = []
    const self = { addEventListener: (nom: string, f: (typeof ecouteurs)[string]) => (ecouteurs[nom] = f), skipWaiting: () => undefined }
    const caches = { open: async () => ({ addAll: async (liste: typeof demandes) => void demandes.push(...liste) }) }
    class Demande {
      cache?: string
      constructor(public url: string, options?: { cache?: string }) {
        this.cache = options?.cache
      }
    }
    const source = readFileSync('src/sw.modele.js', 'utf8').replace("'__FICHIERS__'", "['./', 'assets/a.js']")
    new Function('self', 'caches', 'Request', source)(self, caches, Demande)
    let fini: Promise<unknown> = Promise.resolve()
    ecouteurs.install!({ waitUntil: (p) => (fini = p) })
    await fini
    expect(demandes.map((d) => [d.url, d.cache])).toEqual([
      ['./', 'reload'],
      ['assets/a.js', 'reload'],
    ])
  })
})
