import { existsSync, readFileSync } from 'node:fs'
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

test.beforeEach(async () => {
  panne = true
  serveur = createServer((q, r) => {
    const chemin = new URL(q.url!, 'http://x').pathname.slice(1) || 'index.html'
    const fichier = join('dist', chemin)
    if ((panne && chemin === MANQUE) || !existsSync(fichier)) return void r.writeHead(503).end()
    r.writeHead(200, { 'content-type': TYPES[extname(chemin)] ?? 'application/octet-stream' }).end(readFileSync(fichier))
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

const gardes = (page: Page) =>
  page.evaluate(async () => {
    const liste: string[] = []
    for (const nom of await caches.keys()) for (const r of await (await caches.open(nom)).keys()) if (r.url.endsWith('.mp3')) liste.push(new URL(r.url).pathname.slice(1))
    return liste.sort()
  })

test('un son manqué à l’installation : l’application s’ouvre sans réseau, et la note simple sonne (#124)', async ({ page }) => {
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
  await expect.poll(() => gardes(page)).toEqual(SONS.filter((s) => s !== MANQUE).sort())
  await eteindre()
  await page.goto(`${site}#/accords`)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Accords magiques' })).toBeVisible()
  await page.getByRole('button', { name: /^Do majeur/ }).click()
  expect(await page.evaluate(() => (window as unknown as { simples: number }).simples)).toBeGreaterThan(0)
  await expect(page.locator('html')).not.toHaveAttribute('data-sons', 'prets')
})

test('le son manqué est gardé à la visite suivante : sans réseau, les vrais instruments sonnent (#124)', async ({ page }) => {
  await page.goto(site)
  await servie(page)
  await expect.poll(() => gardes(page)).toHaveLength(SONS.length - 1)
  panne = false
  await page.reload()
  await expect.poll(() => gardes(page)).toEqual([...SONS].sort())
  await eteindre()
  await page.reload()
  await instrumentsPrets(page)
})
