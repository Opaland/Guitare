import { existsSync, readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join } from 'node:path'
import type { Page } from '@playwright/test'
import { expect, test } from './banc'
import { instrumentsPrets } from './oreilles'

/** Lot 54 : ce qui est gardé, le hors-ligne, le son figé. La build est servie par un petit serveur dont on coupe le réseau. */
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json' }
/** Garder toute l'application prend du temps sur une machine chargée. */
const LE_TEMPS = { timeout: 15_000 }

let serveur: Server
let site = ''
let coupe = false
/** La version suivante est publiée : même contenu, un autre travailleur. */
let suivante = false
let demandes: string[] = []

test.beforeEach(async () => {
  coupe = suivante = false
  demandes = []
  serveur = createServer((q, r) => {
    if (coupe) return void q.socket.destroy()
    const chemin = new URL(q.url!, 'http://x').pathname.slice(1) || 'index.html'
    demandes.push(chemin)
    const fichier = join('dist', chemin)
    if (!existsSync(fichier)) return void r.writeHead(404).end()
    const octets = suivante && chemin === 'sw.js' ? readFileSync(fichier, 'utf8').replace(/doremi-[0-9a-f]{16}/, 'doremi-suivante') : readFileSync(fichier)
    // Rien dans le cache du navigateur : sans réseau, seul le travailleur peut répondre.
    r.writeHead(200, { 'content-type': TYPES[extname(chemin)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(octets)
  })
  await new Promise<void>((ok) => serveur.listen(0, ok))
  site = `http://localhost:${(serveur.address() as AddressInfo).port}/`
})
test.afterEach(async () => {
  serveur.closeAllConnections()
  await new Promise((ok) => serveur.close(ok))
})

const servie = (page: Page) =>
  page.evaluate(async () => {
    await navigator.serviceWorker.ready
    while (!navigator.serviceWorker.controller) await new Promise((r) => setTimeout(r, 50))
  })
const effacer = (page: Page, fin: string) =>
  page.evaluate(async (fin) => {
    const cache = await caches.open((await caches.keys())[0]!)
    return cache.delete((await cache.keys()).find((r) => r.url.endsWith(fin))!)
  }, fin)
const phrase = (page: Page) => page.getByText(/Le micro n'écoute que pendant un exercice/)

test('le téléphone efface le code de l’application : réparé à l’ouverture suivante, elle s’ouvre ensuite sans réseau', async ({ page }) => {
  await page.goto(site)
  await servie(page)
  expect(await effacer(page, '.js')).toBe(true)
  await page.goto(`${site}?ouverte#/parents`)
  await expect(phrase(page)).toContainText('Application prête sans réseau', LE_TEMPS)
  coupe = true
  await page.goto(`${site}?rouverte#/parents`)
  await expect(phrase(page)).toContainText('Application prête sans réseau')
})

test('effacé pendant que le réseau manque : réparé dès son retour, sans recharger, et une seule fois', async ({ page }) => {
  await page.goto(site)
  await servie(page)
  expect(await effacer(page, '.webmanifest')).toBe(true)
  coupe = true
  await page.goto(`${site}?coupee#/parents`)
  await expect(phrase(page)).toContainText('Pas encore prête sans réseau')
  coupe = false
  demandes = []
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect(phrase(page)).toContainText('Application prête sans réseau', LE_TEMPS)
  for (let i = 0; i < 5; i++) await page.evaluate(() => window.dispatchEvent(new Event('online')))
  expect(demandes.filter((d) => d === 'manifest.webmanifest')).toHaveLength(1)
  coupe = true
  await page.goto(`${site}?rouverte#/parents`)
  await expect(phrase(page)).toContainText('Application prête sans réseau')
})

test('mise à jour : étoiles, séances et réglages de la version d’avant sont tous là, avec et sans réseau', async ({ page }) => {
  // Tels que la version 0.37.0 les écrit.
  const AVANT = {
    'doremi.etoiles': '{"coucou":3,"mi-re-do":1}',
    'doremi.lignes': '{"frere-jacques":2}',
    'doremi.seances': '[1,2,7]',
    'doremi.seance-du-jour': '{"numero":7,"jour":"2026-12-29"}',
    'doremi.la': '445.0',
    'doremi.guitare': 'vraie',
  }
  await page.goto(site)
  await page.evaluate((a) => Object.entries(a).forEach(([c, v]) => localStorage.setItem(c, v)), AVANT)
  await servie(page)
  suivante = true
  await page.evaluate(async () => void (await (await navigator.serviceWorker.ready).update()))
  await page.getByRole('button', { name: 'Recharger' }).click(LE_TEMPS)
  await expect.poll(() => page.evaluate(() => caches.keys()), LE_TEMPS).toEqual(['doremi-suivante'])
  for (const adresse of ['?avec#/morceaux', '?sans#/morceaux']) {
    coupe = adresse.startsWith('?sans')
    await page.goto(`${site}${adresse}`)
    await expect(page.getByRole('link', { name: 'Coucou !, 3 étoiles' })).toBeVisible()
    expect(await page.evaluate((cles) => Object.fromEntries(cles.map((c) => [c, localStorage.getItem(c)])), Object.keys(AVANT))).toEqual(AVANT)
  }
})

for (const [qui, reserve, dit, pas] of [
  ['cookies bloqués : dit que ce navigateur ne garde pas l’application, et le geste', true, 'Ce navigateur ne garde pas l’application : il faut du réseau pour l’ouvrir. Pour qu’il la garde, autorisez les cookies', 'gardez-la ouverte'],
  ['page de connexion au wifi : la même erreur, mais il suffit d’attendre', false, 'Pas encore prête sans réseau : gardez-la ouverte un moment', 'cookies'],
] as const) {
  test(qui, async ({ page }) => {
    // Ce que répond un vrai Chromium aux cookies bloqués ; derrière un wifi à page de connexion, seule l'inscription échoue.
    await page.addInitScript((reserve) => {
      const non = () => Promise.reject(new DOMException('refusé', 'SecurityError'))
      ServiceWorkerContainer.prototype.register = non
      if (reserve) CacheStorage.prototype.keys = non
    }, reserve)
    await page.goto(`${site}#/parents`)
    await expect(phrase(page)).toContainText(dit)
    await expect(phrase(page)).not.toContainText(pas)
  })
}

/** Plus aucune écriture ne passe à partir de maintenant, dans cet onglet. */
const remplir = (page: Page) =>
  page.evaluate(() => {
    const vrai = Storage.prototype.setItem
    Storage.prototype.setItem = function (cle, valeur) {
      if (this === localStorage && !(window as { place?: boolean }).place) throw new DOMException('plein', 'QuotaExceededError')
      vrai.call(this, cle, valeur)
    }
  })
async function gagner(page: Page) {
  for (let i = 0; i < 7; i++) await page.locator('.touche.en-avant').click()
  await expect(page.getByTestId('bravo')).toBeVisible()
}

for (const [largeur, hauteur] of [[360, 640], [640, 360]] as const) for (const police of ['celle du poste', 'DejaVu Sans']) {
  test(`« Bravo ! » en ${largeur} × ${hauteur}, police ${police} : l’étoile refusée se dit au parent, la fête reste entière`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await page.goto('./#/morceaux/coucou')
    if (police !== 'celle du poste') await page.addStyleTag({ content: `body { font-family: '${police}' !important; }` })
    await remplir(page)
    await gagner(page)
    const alerte = page.getByTestId('rien-garde')
    await expect(alerte).toContainText('Étoiles pas gardées.')
    // Cet écran n'a pas de barre en bas.
    await expect(alerte).toBeInViewport({ ratio: 1 })
    // L'enfant garde tout : le mot, l'étoile et « Encore ! ».
    const encore = page.getByTestId('bravo').getByRole('button', { name: 'Encore' })
    await expect(encore).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('heading', { name: 'Bravo !' })).toBeInViewport({ ratio: 1 })
    expect((await encore.boundingBox())!.y).toBeLessThan((await alerte.boundingBox())!.y)
    const lien = (await alerte.getByRole('link', { name: 'Que faire ?' }).boundingBox())!
    expect(lien.height).toBeGreaterThanOrEqual(48)
    await encore.click()
    await expect(alerte).toHaveCount(0)
  })
}

for (const [essai, remede] of ['', '', '', '', '', '* { overflow-anchor: none !important }', '* { overflow-anchor: none !important }', '* { overflow-anchor: none !important }', '* { overflow-anchor: none !important }', '* { overflow-anchor: none !important }', '.pluie { animation: none !important }', '.pluie { animation: none !important }', '.pluie { animation: none !important }', '.pluie { animation: none !important }', '.pluie { animation: none !important }'].entries()) for (const [taille, ou] of [[100, 'bas de la touche'], [200, 'milieu de la touche']] as const) {
  test(`(${essai} ${remede}) « Bravo ! » en 360 × 640 à ${taille} %, joué au ${ou} : l’alerte ne déplace pas la fête, et se voit au retour à la liste`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    const fete = async (refusee: boolean) => {
      // Page neuve : rechargée, elle retrouverait un moment plus tard le défilement de la fête d'avant.
      await page.goto('about:blank')
      await page.goto('./#/morceaux/coucou')
      await page.addStyleTag({ content: `html { font-size: ${taille}% !important } ${remede}` })
      if (refusee) await remplir(page)
      const touche = page.locator('.touche.en-avant')
      let doigt = { x: 0, y: 0 }
      for (let i = 0; i < 7; i++) {
        const b = (await touche.boundingBox())!
        doigt = { x: b.x + b.width / 2, y: b.y + (ou === 'bas de la touche' ? b.height - 30 : b.height / 2) }
        await page.mouse.click(doigt.x, doigt.y)
      }
      await expect(page.getByTestId('bravo')).toBeVisible()
      await expect(page.getByTestId('rien-garde')).toHaveCount(refusee ? 1 : 0)
      // Sur WebKit, la page glisse encore quand la fête paraît : on la mesure quand elle ne bouge plus.
      // Une seconde entière : sur une machine chargée, deux mesures égales peuvent tomber avant le dernier glissement (vu une fois, 10 et 17 px, lot 61).
      let avant = NaN
      let calmes = 0
      await expect.poll(async () => {
        const y = (await page.getByTestId('bravo').boundingBox())!.y
        calmes = y === avant ? calmes + 1 : 0
        avant = y
        return calmes
      }, { intervals: [250] }).toBeGreaterThanOrEqual(4)
      const defile = await page.evaluate(() => ({ y: scrollY, haute: document.documentElement.scrollHeight }))
      return { defile, dernier: (await page.getByTestId('bravo').locator('.boutons > *').last().boundingBox())!, doigt, boite: (await page.getByTestId('bravo').boundingBox())!, encore: (await page.getByTestId('bravo').getByRole('button', { name: 'Encore' }).boundingBox())! }
    }
    const gardee = await fete(false)
    const refusee = await fete(true)
    // Le dernier bouton de la fête est entier à l'écran : c'est lui que la page est venue montrer.
    for (const f of [gardee, refusee]) expect(f.dernier.y + f.dernier.height, JSON.stringify({ gardee, refusee })).toBeLessThanOrEqual(641)
    // WebKit pose la page à deux ou trois pixels près, même sans alerte ; l'alerte, elle, la déplaçait de 56 à 200 px.
    expect(Math.abs(refusee.boite.y - gardee.boite.y), JSON.stringify({ gardee, refusee })).toBeLessThan(10)
    expect(refusee.boite.y).toBeGreaterThanOrEqual(0)
    if (taille === 100) {
      // Il retape au même endroit : la fête reste.
      expect(refusee.encore.y).toBeGreaterThan(refusee.doigt.y)
      await page.mouse.click(refusee.doigt.x, refusee.doigt.y)
      await expect(page.getByTestId('bravo')).toBeVisible()
    }
    await page.getByRole('link', { name: 'Retour' }).click()
    await expect(page.getByRole('heading', { name: 'Jouer un morceau' })).toBeVisible()
    await expect(page.getByTestId('rien-garde')).toContainText('Étoiles pas gardées.')
    await expect(page.getByTestId('rien-garde')).toBeInViewport({ ratio: 1 })
  })
}

test('le son se fige en cours de jeu : au toucher suivant il repart sur un contexte neuf, puis avec les vrais instruments', async ({ page }) => {
  await page.clock.install({ time: 0 })
  await page.addInitScript(() => {
    const w = window as unknown as { contextes: AudioContext[]; fige: number | null; partis: [number, string][] }
    w.contextes = []
    w.partis = []
    w.fige = null
    const temps = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime')!.get!
    // Le premier contexte se dit en marche, et son horloge n'avance plus.
    Object.defineProperty(BaseAudioContext.prototype, 'currentTime', { configurable: true, get(this: BaseAudioContext) { return this === w.contextes[0] && w.fige !== null ? w.fige : (temps.call(this) as number) } })
    const Vrai = window.AudioContext
    window.AudioContext = class extends Vrai { constructor(o?: AudioContextOptions) { super(o); w.contextes.push(this) } }
    for (const [quoi, Source] of [['enregistrement', AudioBufferSourceNode], ['note simple', OscillatorNode]] as const) {
      const partir = Source.prototype.start as (...a: number[]) => void
      Source.prototype.start = function (this: AudioScheduledSourceNode, ...a: number[]) {
        w.partis.push([w.contextes.indexOf(this.context as AudioContext), quoi])
        partir.apply(this, a)
      }
    }
  })
  await page.goto('./#/accords')
  const partis = () => page.evaluate(() => (window as unknown as { partis: [number, string][] }).partis.splice(0))
  const touche = page.locator('.clavier button').first()
  await touche.click()
  await instrumentsPrets(page)
  await expect.poll(() => page.evaluate(() => (window as unknown as { contextes: AudioContext[] }).contextes[0]!.state)).toBe('running')
  await touche.click()
  await expect.poll(partis).toContainEqual([0, 'enregistrement'])
  await page.evaluate(() => { const w = window as unknown as { contextes: AudioContext[]; fige: number }; w.fige = w.contextes[0]!.currentTime })
  await touche.click()
  await page.clock.fastForward(5000)
  await partis()
  await page.evaluate(() => delete document.documentElement.dataset.sons)
  await touche.click()
  expect(await partis()).toEqual([[1, 'note simple']])
  await expect.poll(() => page.evaluate(() => (window as unknown as { contextes: AudioContext[] }).contextes[0]!.state)).toBe('closed')
  await instrumentsPrets(page)
  await touche.click()
  await expect.poll(partis).toContainEqual([1, 'enregistrement'])
})

test('« Bravo ! » quand tout est gardé : aucune alerte', async ({ page }) => {
  await page.goto('./#/morceaux/coucou')
  await gagner(page)
  await expect(page.getByTestId('rien-garde')).toHaveCount(0)
})

test('appareil vide, étoile refusée ici, l’autre onglet en gagne une puis remet tout à zéro : celle d’ici ne revient pas', async ({ page, context }) => {
  await page.goto('./#/morceaux/coucou')
  await remplir(page)
  await gagner(page)
  const autre = await context.newPage()
  await autre.goto('./#/morceaux/coucou')
  await page.evaluate(() => {
    const w = window as unknown as { nouvelles: unknown[] }
    w.nouvelles = []
    window.addEventListener('storage', (e) => void (e.key === 'doremi.etoiles' && w.nouvelles.push(e.newValue)))
  })
  await gagner(autre)
  await autre.goto('./#/parents/etoiles')
  await autre.getByRole('button', { name: 'Tout remettre à zéro' }).click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { nouvelles: unknown[] }).nouvelles)).toEqual(['{"coucou":1}', null])
  // La place revient, puis un écran regarde : ce qui attendait s'écrirait maintenant.
  await page.evaluate(() => void ((window as { place?: boolean }).place = true))
  await page.goto('./#/morceaux')
  await expect(page.getByRole('link', { name: /^Coucou !$/ })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('doremi.etoiles'))).toBeNull()
})

test('séances 7 et 8 avec une vraie guitare : « Il vous faut » le clavier ou l’écran, et la liste le tient à 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.addInitScript(() => localStorage.setItem('doremi.guitare', 'vraie'))
  await page.goto('./#/parents/seances')
  for (const n of [7, 8]) {
    const ligne = page.getByRole('button', { name: new RegExp(`^Ouvrir la séance ${n},`) })
    await expect(ligne).toContainText('clavier ou écran, guitare')
    await ligne.click()
    await expect(page.getByTestId('seance-du-jour')).toContainText('Il vous faut : Le clavier ou l’écran')
  }
})
