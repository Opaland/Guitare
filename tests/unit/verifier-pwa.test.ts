import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

/** Une page publiée en miniature : les vrais manifeste et icônes, et les pannes qu'on lui ajoute. */
let manquant = 'rien'
let serveur: Server
let adresse = ''

beforeAll(async () => {
  serveur = createServer((q, r) => {
    const chemin = q.url!.slice(1)
    if (chemin === manquant) return void r.writeHead(404).end()
    if (chemin === '') return void r.end('<title>Do Ré Mi Couleurs</title><link rel="manifest" href="./manifest.webmanifest">')
    if (chemin === 'sw.js') return void r.end("const CACHE = 'doremi-abc'\nconst FICHIERS = [\"./\",\"sons/a.mp3\"]\n")
    if (chemin === 'sons/a.mp3') return void r.end('son')
    try {
      r.end(readFileSync(`public/${chemin}`))
    } catch {
      r.writeHead(404).end()
    }
  })
  await new Promise<void>((ok) => serveur.listen(0, '127.0.0.1', ok))
  adresse = `http://127.0.0.1:${(serveur.address() as { port: number }).port}/`
})
afterAll(() => void serveur.close())

const verifier = () =>
  new Promise<{ code: number; texte: string }>((ok) => {
    execFile('node', ['scripts/verifier-pwa.mjs', adresse], { env: { ...process.env, NODE_USE_ENV_PROXY: '' } }, (e, out, err) => ok({ code: e ? Number(e.code) : 0, texte: out + err }))
  })

describe('la vérification de la page publiée', () => {
  it('passe quand tout est là', async () => {
    manquant = 'rien'
    const r = await verifier()
    expect(r.texte).toContain('Page publiée en ordre')
    expect(r.code).toBe(0)
  })

  it.each(['sons/a.mp3', 'icones/icone-512.png', 'manifest.webmanifest', 'sw.js'])('échoue et nomme %s quand il manque', async (f) => {
    manquant = f
    const r = await verifier()
    expect(r.code).toBe(1)
    expect(r.texte).toContain(f)
  })
})
