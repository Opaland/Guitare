import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const EMPREINTE = createHash('sha256').update('son').digest('hex')
const CODE = createHash('sha256').update('code').digest('hex')
const PAGE = '<title>Do Ré Mi Couleurs</title><link rel="manifest" href="./manifest.webmanifest"><script src="./assets/a.js"></script>'

/** Une page publiée en miniature : les vrais manifeste et icônes, et les pannes qu'on lui ajoute. */
let manquant = 'rien'
let serveur: Server
/** Un fichier remplacé par un autre contenu, pour éprouver chaque contrôle. */
let faux: Record<string, string | Buffer> = {}
let adresse = ''

beforeAll(async () => {
  serveur = createServer((q, r) => {
    // Servie dans un sous-dossier, comme sur GitHub Pages.
    if (!q.url!.startsWith('/Guitare/')) return void r.writeHead(404).end()
    const chemin = q.url!.slice('/Guitare/'.length)
    if (chemin === manquant) return void r.writeHead(404).end()
    if (chemin in faux) return void r.end(faux[chemin])
    if (chemin === '') return void r.end(PAGE)
    if (chemin === 'sw.js') return void r.end(`const CACHE = 'doremi-abc'\nconst FICHIERS = ["./","assets/a.js"]\nconst EMPREINTES = {"./":"retouchée par l’hébergeur","assets/a.js":"${CODE}"}\nconst SONS = {"sons/a.mp3":"${EMPREINTE}"}\n`)
    if (chemin === 'assets/a.js') return void r.end('code')
    if (chemin === 'sons/a.mp3') return void r.end('son')
    try {
      r.end(readFileSync(`public/${chemin}`))
    } catch {
      r.writeHead(404).end()
    }
  })
  await new Promise<void>((ok) => serveur.listen(0, '127.0.0.1', ok))
  adresse = `http://127.0.0.1:${(serveur.address() as { port: number }).port}/Guitare/`
})
afterAll(() => void serveur.close())

const verifier = (cible = adresse) =>
  new Promise<{ code: number; texte: string }>((ok) => {
    execFile('node', ['scripts/verifier-pwa.mjs', cible], { env: { ...process.env, NODE_USE_ENV_PROXY: '' } }, (e, out, err) => ok({ code: e ? Number(e.code) : 0, texte: out + err }))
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

  it('accepte une adresse sans « / » final', async () => {
    manquant = 'rien'
    expect((await verifier(adresse.slice(0, -1))).code).toBe(0)
  })

  const manifeste = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'))
  const avec = (changement: object) => JSON.stringify({ ...manifeste, ...changement })
  const page = '<title>Do Ré Mi Couleurs</title><link href="./manifest.webmanifest">'

  it.each([
    ['la page ne sert pas l’application', '', '<link href="./manifest.webmanifest">'],
    ['ne déclare pas de manifeste', '', '<title>Do Ré Mi Couleurs</title>'],
    ['display « browser »', 'manifest.webmanifest', avec({ display: 'browser' })],
    ['« id » manque', 'manifest.webmanifest', avec({ id: undefined })],
    ['pas d’icône 512x512', 'manifest.webmanifest', avec({ icons: manifeste.icons.slice(0, 1) })],
    ['ne fait pas 512x512', 'icones/icone-512.png', readFileSync('public/icones/icone-192.png')],
    ['ni version ni liste', 'sw.js', page],
    ['ni version ni liste', 'sw.js', "const CACHE = 'doremi-abc'\nconst FICHIERS = [\"./\"]\n"],
    ['sons/a.mp3 : pas le son de cette version', 'sons/a.mp3', 'autre son'],
    // Le travailleur refuserait de s'installer (#174).
    ['assets/a.js : pas le fichier de cette version', 'assets/a.js', 'autre code'],
    ['./ : pas le fichier de cette version', '', PAGE.replace('a.js', 'b.js')],
  ])('signale : %s', async (attendu, fichier, contenu) => {
    manquant = 'rien'
    faux = { [fichier]: contenu }
    const r = await verifier()
    faux = {}
    expect(r.texte).toContain(attendu)
    expect(r.code).toBe(1)
  })

  it('signale une adresse qui ne répond pas, sans planter', async () => {
    const r = await verifier('http://127.0.0.1:1/')
    expect(r.code).toBe(1)
    expect(r.texte).toContain('Page publiée en défaut')
  })
})
