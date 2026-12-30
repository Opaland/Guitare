import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join } from 'node:path'
import type { Page } from '@playwright/test'
import { DOSSIERS, ENREGISTREMENTS } from '../../src/core/sons'
import { expect, test } from './banc'
import { instrumentsPrets } from './oreilles'

/**
 * Ticket 124 : un réseau capricieux, pour de vrai. La build est servie par un petit serveur à part, dont on
 * choisit les pannes ; l'éteindre, c'est couper le réseau.
 */
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json' }
const SONS = (['corde', 'clavier'] as const).flatMap((t) => ENREGISTREMENTS[t].map((n) => `sons/${DOSSIERS[t]}/${n}.mp3`))
const MANQUE = 'sons/piano/A3.mp3'

let serveur: Server
let site = ''
let panne = false
let publiee = false
/** Une autre version entière est servie : son numéro, son code sous un autre nom, et plus rien de l'ancien (#155). */
let deuxieme = false
/** Le réseau lâche juste après le travailleur : la page est là, l'installation échoue (#148). */
let coupure = false
let coupe = false

/** La version suivante, où un seul son a changé : le travailleur et l'empreinte de ce son. */
const NOUVEAU_SON = () => readFileSync('dist/sons/piano/A2.mp3')
const empreinte = (octets: Buffer) => createHash('sha256').update(octets).digest('hex')
const SUIVANTE: Record<string, () => Buffer> = {
  [MANQUE]: NOUVEAU_SON,
  'sw.js': () => Buffer.from(readFileSync('dist/sw.js', 'utf8').replace(/doremi-[0-9a-f]+/, 'doremi-suivante').replace(empreinte(readFileSync(join('dist', MANQUE))), empreinte(NOUVEAU_SON()))),
}

const NUMERO = '99.0.0'
/** Ce que sert la version d'après ; `null` : ce fichier n'existe plus. */
function dansLaDeuxieme(chemin: string): Buffer | null | undefined {
  const code = readdirSync('dist/assets').find((f) => f.endsWith('.js'))!
  if (chemin === `assets/${code}`) return null
  const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }
  const codeSuivant = () => Buffer.from(readFileSync(join('dist/assets', code), 'utf8').replaceAll(version, NUMERO))
  const pageSuivante = () => Buffer.from(readFileSync('dist/index.html', 'utf8').replaceAll(code, 'suivante.js'))
  if (chemin === 'assets/suivante.js') return codeSuivant()
  if (chemin === 'index.html') return pageSuivante()
  // Avec leurs vraies empreintes : l'installation les vérifie (#174).
  if (chemin === 'sw.js')
    return Buffer.from(
      readFileSync('dist/sw.js', 'utf8')
        .replaceAll(code, 'suivante.js')
        .replace(/doremi-[0-9a-f]{16}/, 'doremi-suivante')
        .replaceAll(empreinte(readFileSync(join('dist/assets', code))), empreinte(codeSuivant()))
        .replaceAll(empreinte(readFileSync('dist/index.html')), empreinte(pageSuivante())),
    )
  return undefined
}

test.beforeEach(async () => {
  panne = true
  publiee = deuxieme = coupure = coupe = false
  serveur = createServer((q, r) => {
    const chemin = new URL(q.url!, 'http://x').pathname.slice(1) || 'index.html'
    const fichier = join('dist', chemin)
    if (coupe) return void q.socket.destroy()
    if (coupure && chemin === 'sw.js') coupe = true
    const suivante = deuxieme ? dansLaDeuxieme(chemin) : undefined
    if (suivante === null) return void r.writeHead(404).end()
    if ((panne && chemin === MANQUE) || (!suivante && !existsSync(fichier))) return void r.writeHead(503).end()
    // Comme GitHub Pages : le navigateur peut garder la page dix minutes, et la resservir sans rien demander.
    const garde = chemin === 'index.html' ? { 'cache-control': 'max-age=600' } : {}
    r.writeHead(200, { 'content-type': TYPES[extname(chemin)] ?? 'application/octet-stream', ...garde }).end(suivante ?? ((publiee && SUIVANTE[chemin]?.()) || readFileSync(fichier)))
  })
  await new Promise<void>((ok) => serveur.listen(0, ok))
  site = `http://localhost:${(serveur.address() as AddressInfo).port}/`
})

async function eteindre() {
  if (!serveur.listening) return
  serveur.closeAllConnections()
  await new Promise((ok) => serveur.close(ok))
}
test.afterEach(eteindre)

const servie = (page: Page) =>
  page.evaluate(async () => {
    await navigator.serviceWorker.ready
    while (!navigator.serviceWorker.controller) await new Promise((r) => setTimeout(r, 50))
  })

/**
 * Rouvrir l'application, serveur éteint. À une adresse encore jamais ouverte : une vraie navigation, que ni le
 * cache du navigateur ni les règles propres à « recharger » (WebKit) ne peuvent servir à la place du travailleur.
 */
const rouvrir = (page: Page, ecran = '') => page.goto(`${site}?rouverte${ecran}`)

/** Garder trente-cinq sons prend du temps sur une machine chargée. */
const LE_TEMPS = { timeout: 15_000 }

const gardes = (page: Page) =>
  page.evaluate(async () => {
    const liste: string[] = []
    for (const nom of await caches.keys()) for (const r of await (await caches.open(nom)).keys()) if (r.url.endsWith('.mp3')) liste.push(new URL(r.url).pathname.slice(1))
    return liste.sort()
  })

test('un son manqué à l’installation : l’application s’ouvre sans réseau, et les vrais instruments sonnent sans lui (#124, #176)', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { simples: number }
    w.simples = 0
    const partir = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (this: OscillatorNode, quand?: number) {
      w.simples++
      return partir.call(this, quand)
    }
  })
  await page.goto(site)
  await servie(page)
  await expect.poll(() => gardes(page), LE_TEMPS).toEqual(SONS.filter((s) => s !== MANQUE).sort())
  await eteindre()
  await rouvrir(page, '#/accords')
  await expect(page.getByRole('heading', { level: 1, name: 'Accords magiques' })).toBeVisible()
  await page.locator('h1').first().click()
  await expect(page.locator('html')).toHaveAttribute('data-sons', 'en-partie')
  // La mineur au clavier demande le La grave, celui qui manque : son voisin le remplace.
  await page.getByRole('button', { name: /^La mineur/ }).click()
  expect(await page.evaluate(() => (window as unknown as { simples: number }).simples)).toBe(0)
})

test('le son manqué est gardé à la visite suivante : sans réseau, les vrais instruments sonnent (#124)', async ({ page }) => {
  await page.goto(site)
  await servie(page)
  await expect.poll(() => gardes(page), LE_TEMPS).toHaveLength(SONS.length - 1)
  panne = false
  await page.reload()
  await expect.poll(() => gardes(page), LE_TEMPS).toEqual([...SONS].sort())
  await eteindre()
  await rouvrir(page)
  await instrumentsPrets(page)
})

test('une mise à jour qui change un son : le nouveau est gardé sans attendre une autre visite (#124)', async ({ page }) => {
  panne = false
  await page.goto(site)
  await servie(page)
  await expect.poll(() => gardes(page), LE_TEMPS).toEqual([...SONS].sort())
  publiee = true
  await page.evaluate(async () => void (await (await navigator.serviceWorker.ready).update()))
  const garde = () =>
    page.evaluate(async (son) => {
      const noms = await caches.keys()
      const r = noms.length === 1 && noms[0] === 'doremi-suivante' ? await (await caches.open(noms[0])).match(son) : undefined
      return r ? [...new Uint8Array(await crypto.subtle.digest('SHA-256', await r.arrayBuffer()))].map((o) => o.toString(16).padStart(2, '0')).join('') : ''
    }, MANQUE)
  await expect.poll(garde, LE_TEMPS).toBe(empreinte(NOUVEAU_SON()))
  await expect.poll(() => gardes(page), LE_TEMPS).toEqual([...SONS].sort())
  await expect(page.getByRole('button', { name: 'Recharger' })).toHaveCount(1)
})

test('réseau coupé pendant l’installation : le coin des parents ne la dit pas prête ; réseau revenu, elle s’installe seule (#148)', async ({ page }) => {
  panne = false
  coupure = true
  await page.goto(`${site}#/parents`)
  const phrase = page.getByText(/Le micro n'écoute que pendant un exercice/)
  await expect(phrase).toContainText('Pas encore prête sans réseau')
  await expect.poll(() => coupe).toBe(true)
  // L'installation ratée efface l'inscription : c'est de là qu'il faut repartir.
  await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), LE_TEMPS).toBe(0)
  await expect(phrase).toContainText('Pas encore prête sans réseau')
  coupure = coupe = false
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  // Sans recharger ni changer d'écran.
  await expect(phrase).toContainText('Application prête sans réseau', LE_TEMPS)
  await expect(phrase).not.toContainText('Pas encore')
  await eteindre()
  await rouvrir(page, '#/parents')
  await expect(phrase).toContainText('Application prête sans réseau')
})

test('un fichier de l’application manque dans le téléphone : elle n’est plus dite prête (#148)', async ({ page }) => {
  await page.goto(site)
  await servie(page)
  await page.goto(`${site}#/parents`)
  const phrase = page.getByText(/Le micro n'écoute que pendant un exercice/)
  await expect(phrase).toContainText('Application prête sans réseau')
  await page.evaluate(async () => {
    const cache = await caches.open((await caches.keys())[0]!)
    await cache.delete((await cache.keys()).find((r) => r.url.endsWith('.webmanifest'))!)
  })
  // Sans réseau : sinon elle se répare aussitôt (lot 54), et le mot passe avant qu'on le lise.
  await eteindre()
  await rouvrir(page, '#/parents')
  await expect(phrase).toContainText('Pas encore prête sans réseau')
})

test('tant qu’on ne sait pas si elle est prête, rien n’est dit (#148)', async ({ page }) => {
  await page.goto(site)
  await servie(page)
  await page.addInitScript(() => Object.defineProperty(ServiceWorkerContainer.prototype, 'ready', { get: () => new Promise(() => undefined) }))
  await page.goto(`${site}#/parents`)
  await page.reload()
  await expect(page.getByText(/Le micro n'écoute que pendant un exercice/)).toHaveText(/^Le micro/)
})

test('sans service worker (navigation privée) : dit qu’il faut le réseau, sans conseiller d’attendre (#148)', async ({ page }) => {
  await page.addInitScript(() => delete (Navigator.prototype as { serviceWorker?: unknown }).serviceWorker)
  await page.goto(`${site}#/parents`)
  const phrase = page.getByText(/Le micro n'écoute que pendant un exercice/)
  await expect(phrase).toContainText('Dans ce navigateur, il faut du réseau pour ouvrir l’application.')
  await expect(phrase).not.toContainText('un moment')
})

test('installation coupée, sans retour annoncé du réseau : elle réessaie seule (#148)', async ({ page }) => {
  panne = false
  coupure = true
  await page.goto(`${site}#/parents`)
  const phrase = page.getByText(/Le micro n'écoute que pendant un exercice/)
  await expect(phrase).toContainText('Pas encore prête sans réseau')
  await expect.poll(() => coupe).toBe(true)
  await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), LE_TEMPS).toBe(0)
  coupure = coupe = false
  await expect(phrase).toContainText('Application prête sans réseau', { timeout: 25_000 })
})

test('deux versions servies tour à tour : « Recharger » montre le numéro de la nouvelle, avec et sans réseau (#155)', async ({ page }) => {
  panne = false
  await page.goto(site)
  await servie(page)
  const etiquette = page.locator('.version-appli summary')
  await expect(etiquette).toHaveText(/^Version \d/)
  await expect(etiquette).not.toHaveText(`Version ${NUMERO}`)
  deuxieme = true
  await page.evaluate(async () => void (await (await navigator.serviceWorker.ready).update()))
  await page.getByRole('button', { name: 'Recharger' }).click(LE_TEMPS)
  await expect(etiquette).toHaveText(`Version ${NUMERO}`, LE_TEMPS)
  await eteindre()
  await rouvrir(page)
  await expect(etiquette).toHaveText(`Version ${NUMERO}`)
})
