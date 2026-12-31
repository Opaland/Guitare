import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join } from 'node:path'
import type { Page } from '@playwright/test'
import { expect, test } from './banc'

/** Lot 56 (#174) : le téléphone a effacé le code de l'application. Un petit serveur, dont on coupe le réseau. */
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json' }
const LE_TEMPS = { timeout: 15_000 }
const NUMERO = '99.0.0'

let serveur: Server
let site = ''
let coupe = false
/** Connecté, mais rien ne répond jamais. */
let muet = false
/** La version suivante est publiée : son code a un autre nom, l'ancien n'existe plus. */
let deuxieme = false
/** Le travailleur de la version suivante n'arrive pas : elle ne s'installe pas. */
let sansTravailleur = false
/** Le code met ce temps à venir. */
let lenteur = 0
/** L'hébergeur ajoute son propre script à la page, et ce script ne se charge pas. */
let retouche = false
let pages = 0

const code = () => readdirSync('dist/assets').find((f) => f.endsWith('.js'))!
const empreinte = (octets: Buffer | string) => createHash('sha256').update(octets).digest('hex')

function servir(chemin: string): Buffer | string | null {
  const fichier = join('dist', chemin)
  if (chemin === 'sw.js' && sansTravailleur) return null
  if (deuxieme) {
    const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }
    const js = () => readFileSync(join('dist/assets', code()), 'utf8').replaceAll(version, NUMERO)
    const page = () => readFileSync('dist/index.html', 'utf8').replaceAll(code(), 'suivante.js')
    if (chemin === `assets/${code()}`) return null
    if (chemin === 'assets/suivante.js') return js()
    if (chemin === 'index.html') return page()
    if (chemin === 'sw.js')
      return readFileSync(fichier, 'utf8')
        .replaceAll(code(), 'suivante.js')
        .replace(/doremi-[0-9a-f]{16}/, 'doremi-suivante')
        .replaceAll(empreinte(readFileSync(join('dist/assets', code()))), empreinte(js()))
        .replaceAll(empreinte(readFileSync('dist/index.html')), empreinte(page()))
  }
  if (!existsSync(fichier)) return null
  if (retouche && chemin === 'index.html') return readFileSync(fichier, 'utf8').replace('</body>', '<script src="./mesure-de-l-hebergeur.js"></script></body>')
  return readFileSync(fichier)
}

test.beforeEach(async () => {
  coupe = muet = deuxieme = sansTravailleur = retouche = false
  lenteur = pages = 0
  serveur = createServer((q, r) => {
    if (coupe) return void q.socket.destroy()
    if (muet) return
    const chemin = new URL(q.url!, 'http://x').pathname.slice(1) || 'index.html'
    if (chemin === 'index.html') pages++
    const octets = servir(chemin)
    if (octets === null) return void r.writeHead(404).end()
    // Rien dans le cache du navigateur : sans réseau, seul le travailleur peut répondre.
    const repondre = () => r.writeHead(200, { 'content-type': TYPES[extname(chemin)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(octets)
    if (lenteur && chemin.startsWith('assets/')) setTimeout(repondre, lenteur)
    else repondre()
  })
  await new Promise<void>((ok) => serveur.listen(0, ok))
  site = `http://localhost:${(serveur.address() as AddressInfo).port}/`
})
test.afterEach(async () => {
  serveur.closeAllConnections()
  await new Promise((ok) => serveur.close(ok))
})

const message = (page: Page) => page.getByRole('alert').filter({ hasText: 'Il manque une partie de l’application' })
const accueil = (page: Page) => page.getByRole('heading', { level: 1, name: 'Do Ré Mi Couleurs' })
const reessayer = (page: Page) => message(page).getByRole('button', { name: 'Réessayer' })
const ETOILES = '{"coucou":3}'

/** Ouverte une fois, entièrement gardée, une étoile gagnée ; puis le téléphone efface ces fichiers. */
async function effacer(page: Page, ...fins: string[]) {
  await page.goto(site)
  await page.evaluate(async (etoiles) => {
    localStorage.setItem('doremi.etoiles', etoiles)
    await navigator.serviceWorker.ready
    while (!navigator.serviceWorker.controller) await new Promise((r) => setTimeout(r, 50))
  }, ETOILES)
  const effaces = await page.evaluate(async (fins) => {
    const cache = await caches.open((await caches.keys())[0]!)
    const cibles = (await cache.keys()).filter((r) => fins.some((f) => r.url.endsWith(f)))
    return (await Promise.all(cibles.map((r) => cache.delete(r)))).filter(Boolean).length
  }, fins)
  expect(effaces).toBe(fins.length)
}
const etoiles = (page: Page) => page.evaluate(() => localStorage.getItem('doremi.etoiles'))

for (const [quoi, fins] of [['le code', ['.js']], ['les styles', ['.css']], ['le code et les styles', ['.js', '.css']]] as const) {
  test(`${quoi} en moins et pas de réseau : un message pour le parent ; réseau revenu, l’application s’ouvre et se répare`, async ({ page }) => {
    await effacer(page, ...fins)
    coupe = true
    await page.goto(`${site}?coupee`)
    await expect(message(page)).toBeVisible()
    await expect(message(page)).toHaveCount(1)
    await expect(message(page)).toContainText('Connectez-vous à internet')
    // Sans ses styles, l'application ne se montre pas en vrac sous le message.
    await expect(accueil(page)).toBeHidden()
    coupe = false
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await expect(accueil(page)).toBeVisible(LE_TEMPS)
    await expect(message(page)).toHaveCount(0)
    expect(await etoiles(page)).toBe(ETOILES)
    await page.goto(`${site}?reparee#/parents`)
    await expect(page.getByText(/Le micro n'écoute que pendant un exercice/)).toContainText('Application prête sans réseau', LE_TEMPS)
    coupe = true
    await page.goto(`${site}?rouverte`)
    await expect(accueil(page)).toBeVisible()
    await expect(message(page)).toHaveCount(0)
  })
}

test('code effacé et réseau qui ne répond jamais : le message finit par venir ; réseau revenu, l’application s’ouvre', async ({ page }) => {
  test.slow()
  await effacer(page, '.js')
  muet = true
  // Dix secondes pour la page, dix pour le code.
  await page.goto(`${site}?muette`, { waitUntil: 'commit', timeout: 30_000 })
  await expect(message(page)).toBeVisible({ timeout: 30_000 })
  muet = false
  // Les demandes restées sans réponse tombent avec l'ancien réseau ; sinon elles occupent les six places du navigateur.
  serveur.closeAllConnections()
  await reessayer(page).click()
  await expect(accueil(page)).toBeVisible(LE_TEMPS)
  await expect(message(page)).toHaveCount(0)
  expect(await etoiles(page)).toBe(ETOILES)
})

test('« Réessayer » : sans réseau le message revient ; avec, l’application s’ouvre', async ({ page }) => {
  await effacer(page, '.js')
  coupe = true
  await page.goto(`${site}?coupee`)
  await expect(reessayer(page)).toBeVisible()
  await Promise.all([page.waitForEvent('load'), reessayer(page).click()])
  await expect(reessayer(page)).toBeVisible()
  coupe = false
  await reessayer(page).click()
  await expect(accueil(page)).toBeVisible(LE_TEMPS)
  await expect(message(page)).toHaveCount(0)
})

test('le parent va allumer le wifi et revient : l’application s’ouvre sans autre geste', async ({ page }) => {
  await effacer(page, '.js')
  coupe = true
  await page.goto(`${site}?coupee`)
  await expect(message(page)).toBeVisible()
  coupe = false
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(accueil(page)).toBeVisible(LE_TEMPS)
})

for (const installable of [true, false]) {
  test(`code effacé et nouvelle version publiée${installable ? '' : ', qui n’arrive pas à s’installer'} : « Réessayer » ouvre la nouvelle, sans boucle`, async ({ page }) => {
    await effacer(page, '.js')
    coupe = true
    await page.goto(`${site}?coupee`)
    await expect(message(page)).toBeVisible()
    coupe = false
    deuxieme = true
    sansTravailleur = !installable
    pages = 0
    await reessayer(page).click()
    await expect(page.locator('.version-appli summary')).toHaveText(`Version ${NUMERO}`, LE_TEMPS)
    await expect(message(page)).toHaveCount(0)
    expect(await etoiles(page)).toBe(ETOILES)
    if (installable) {
      await expect.poll(() => page.evaluate(() => caches.keys()), LE_TEMPS).toEqual(['doremi-suivante'])
      coupe = true
      await page.goto(`${site}?rouverte`)
      await expect(page.locator('.version-appli summary')).toHaveText(`Version ${NUMERO}`)
    }
    // La page elle-même, et au plus les deux copies que l'installation garde.
    expect(pages).toBeLessThanOrEqual(3)
  })
}

test('serveur joignable mais code introuvable : le message reste là, la page ne se recharge pas d’elle-même', async ({ page }) => {
  await effacer(page, '.js')
  deuxieme = true
  // La page de l'ancienne version, encore servie par un intermédiaire.
  const ancienne = readFileSync('dist/index.html')
  await page.route(/\?intermediaire/, (route) => route.fulfill({ body: ancienne, contentType: 'text/html' }))
  sansTravailleur = true
  let chargements = 0
  page.on('load', () => chargements++)
  await page.addInitScript(() => delete (Navigator.prototype as { serviceWorker?: unknown }).serviceWorker)
  await page.evaluate(async () => { for (const i of await navigator.serviceWorker.getRegistrations()) await i.unregister() })
  await page.goto('about:blank')
  chargements = 0
  await page.goto(`${site}?intermediaire`)
  await expect(message(page)).toBeVisible()
  await page.waitForTimeout(1500)
  expect(chargements).toBe(1)
})

test('démarrage très lent : rien ne s’affiche ni ne s’annonce avant l’application', async ({ page }) => {
  lenteur = 3000
  await page.addInitScript(() => {
    const w = window as unknown as { vus: number }
    w.vus = 0
    new MutationObserver(() => { if (document.querySelector('[role="alert"], #manque')) w.vus++ }).observe(document, { childList: true, subtree: true })
  })
  await page.goto(site, { waitUntil: 'commit' })
  await page.waitForTimeout(1500)
  await expect(accueil(page)).toHaveCount(0)
  expect((await page.locator('body').innerText()).trim()).toBe('')
  await expect(accueil(page)).toBeVisible(LE_TEMPS)
  expect(await page.evaluate(() => (window as unknown as { vus: number }).vus)).toBe(0)
})

test('page retouchée par l’hébergeur, dont le script ne se charge pas : aucun message, et prête sans réseau', async ({ page }) => {
  retouche = true
  await page.goto(`${site}#/parents`)
  await expect(page.getByText(/Le micro n'écoute que pendant un exercice/)).toContainText('Application prête sans réseau', LE_TEMPS)
  await expect(page.locator('#manque')).toHaveCount(0)
  coupe = true
  await page.goto(`${site}?rouverte`)
  await expect(accueil(page)).toBeVisible()
  await expect(page.locator('#manque')).toHaveCount(0)
})

for (const police of ['celle du poste', 'DejaVu Sans']) for (const [largeur, hauteur, taille] of [[360, 640, 100], [640, 360, 100], [320, 640, 200]] as const) {
  test(`le message tient en ${largeur} × ${hauteur} à ${taille} %, police ${police}`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await effacer(page, '.js', '.css')
    coupe = true
    await page.goto(`${site}?coupee`)
    await expect(message(page)).toBeVisible()
    await page.addStyleTag({ content: `html { font-size: ${taille}% !important } ${police === 'celle du poste' ? '' : `body, body * { font-family: '${police}' !important }`}` })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur)
    const bouton = (await reessayer(page).boundingBox())!
    expect(bouton.height).toBeGreaterThanOrEqual(48)
    // Sans défiler, à taille normale.
    if (taille === 100) expect(bouton.y + bouton.height).toBeLessThan(hauteur - 8)
  })
}

for (const [quoi, installee, simuler] of [
  ['installée sur iPhone', true, () => Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true })],
  ['installée sur Android ou ordinateur', true, () => {
    const vrai = window.matchMedia.bind(window)
    window.matchMedia = (q: string) => (q === '(display-mode: standalone)' ? ({ matches: true } as MediaQueryList) : vrai(q))
  }],
  ['ouverte dans le navigateur', false, () => undefined],
] as const) {
  test(`application ${quoi} : les étoiles ${installee ? 'sont' : 'ne sont pas'} évoquées (#180)`, async ({ page }) => {
    await page.addInitScript(simuler)
    await effacer(page, '.js')
    coupe = true
    await page.goto(`${site}?coupee`)
    await expect(message(page)).toBeVisible()
    await expect(message(page).getByText(/Ne la désinstallez pas/)).toBeVisible({ visible: installee })
  })
}

test('code effacé puis version publiée : la page venue du serveur est la nouvelle, sans « Il y a du nouveau » (#180)', async ({ page }) => {
  await effacer(page, '.js')
  deuxieme = true
  await page.goto(`${site}?apres`)
  await expect(page.locator('.version-appli summary')).toHaveText(`Version ${NUMERO}`, LE_TEMPS)
  await expect.poll(() => page.evaluate(() => caches.keys()), LE_TEMPS).toEqual(['doremi-suivante'])
  await page.waitForTimeout(1500)
  await expect(page.locator('.nouveaute')).toHaveCount(0)
})
