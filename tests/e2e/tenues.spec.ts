import { expect, test, vraieGuitare } from './banc'
import { choisirLesGommettes } from './gommettes'
import { fauxMicro } from './faux-micro'
import { cacher, ecouterLesNotes } from './oreilles'
import { COULEURS } from '../../src/core/notes'
import { CORDES } from '../../src/core/guitare'

/** Lot 32 (#108) : des promesses qu'on pouvait casser sans qu'aucun test le voie. */

// L'accordeur est celui d'une vraie guitare, et les couleurs celles des sept gommettes :
// le piano de la famille a ses propres fonds, tenus dans reperes.spec.ts.
test.beforeEach(choisirLesGommettes)
test.beforeEach(({ page }) => vraieGuitare(page))

const rgb = (hexa: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hexa.slice(i, i + 2), 16)).join(', ')})`
const FONDS = Object.fromEntries(Object.entries(COULEURS).map(([n, c]) => [n, rgb(c.fond)]))

test('chaque dessin de note a le fond de SA note : clavier, pastilles, partition, cordes, doigts', async ({ page }) => {
  const vus = new Set<string>()
  for (const route of ['jouer', 'morceaux', 'morceaux/coucou', 'morceaux/petit-train', 'morceaux/grosse-voix-petite-voix', 'accords', 'accords/do/guitare']) {
    await page.goto(`./#/${route}`)
    await page.locator('h1').waitFor()
    const dessins = await page.evaluate(() =>
      [...document.querySelectorAll('.gommette, .pastille, .ronde, .doigt, .accord')].map((e) => {
        const doigt = e.classList.contains('doigt')
        // La note est écrite dans le dessin, ou dite au lecteur d'écran quand il est muet.
        const dit = (doigt ? e.nextElementSibling?.textContent : e.getAttribute('aria-label') || e.textContent) ?? ''
        const style = getComputedStyle(e)
        return { genre: e.classList[0]!, note: dit.trim().split(/[ ,]/)[0]!, fond: doigt ? style.fill : style.backgroundColor }
      }),
    )
    expect(dessins.length, route).toBeGreaterThan(0)
    for (const d of dessins) {
      expect(d.fond, `${route} : ${d.genre} ${d.note}`).toBe(FONDS[d.note])
      vus.add(d.genre)
    }
  }
  expect([...vus].sort()).toEqual(['accord', 'doigt', 'gommette', 'pastille', 'ronde'])
})

test('la ronde magique s’arrête quand l’application passe derrière une autre', async ({ page }) => {
  const { departs } = await ecouterLesNotes(page)
  await page.goto('./#/accords')
  await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
  await expect.poll(departs).toBeGreaterThan(0)
  await cacher(page, true)
  const avant = await departs()
  // Un accord toutes les quatre fois 0,85 s : deux auraient le temps de partir.
  await page.waitForTimeout(7500)
  expect(await departs()).toBe(avant)
  await cacher(page, false)
  await expect(page.getByRole('button', { name: 'Faire tourner la ronde' })).toBeVisible()
})

test('pendant et après l’écoute du micro, rien ne part sur le réseau et rien n’est gardé (règle 5)', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { sorties: string[]; guette: boolean }
    w.sorties = []
    const noter = (quoi: string) => {
      if (w.guette) w.sorties.push(quoi)
    }
    const guetter = (objet: object, nom: string) => {
      const cible = objet as Record<string, (...a: unknown[]) => unknown>
      const vrai = cible[nom]
      if (!vrai) return
      cible[nom] = function (this: unknown, ...a: unknown[]) {
        noter(`${nom} ${String(a[0])}`)
        return vrai.apply(this, a)
      }
    }
    guetter(window, 'fetch')
    guetter(XMLHttpRequest.prototype, 'send')
    guetter(Navigator.prototype, 'sendBeacon')
    guetter(WebSocket.prototype, 'send')
    guetter(Storage.prototype, 'setItem')
    guetter(IDBFactory.prototype, 'open')
    if ('caches' in window) guetter(CacheStorage.prototype, 'open')
    for (const nom of ['MediaRecorder', 'WebSocket', 'RTCPeerConnection']) {
      const Vrai = (window as unknown as Record<string, (new (...a: unknown[]) => object) | undefined>)[nom]
      if (!Vrai) continue
      ;(window as unknown as Record<string, unknown>)[nom] = new Proxy(Vrai, {
        construct(cible, a) {
          noter(`${nom} ${String(a[0])}`)
          return Reflect.construct(cible, a) as object
        },
      })
    }
  })
  const requetes: string[] = []
  await fauxMicro(page, [{ midi: 40 }])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).waitFor()
  await page.waitForLoadState('networkidle')
  page.on('request', (r) => requetes.push(`${r.method()} ${r.url()}`))
  await page.evaluate(() => ((window as unknown as { guette: boolean }).guette = true))
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await expect(page.getByTestId('verdict')).toContainText('Juste', { timeout: 10_000 })
  await page.waitForTimeout(1500)
  // L'écoute comprise, aucune requête ; on regarde avant de quitter, l'accueil charge ses icônes.
  expect(requetes).toEqual([])
  await page.getByRole('link', { name: 'Retour' }).click()
  await page.waitForTimeout(500)
  const sorties = await page.evaluate(() => (window as unknown as { sorties: string[] }).sorties)
  // L'accueil essaie seulement si l'appareil accepte de garder quelque chose (un essai aussitôt effacé).
  expect(sorties.filter((s) => s !== 'setItem doremi.sonde')).toEqual([])
})

const VERT = rgb('#1b7a3d')
const VERT_PALE = rgb('#dff5e5')

/** Un son à tant de centièmes de la note de la grosse corde. */
const ecart = (cents: number) => CORDES[0]!.midi + cents / 100

for (const [quoi, cents] of [['un peu grave', -15], ['un peu aiguë', 15], ['très grave', -150], ['très aiguë', 100], ['en danger', 400]] as const) {
  test(`accordeur : une corde ${quoi} n’est jamais peinte en « juste »`, async ({ page }) => {
    await fauxMicro(page, [{ midi: ecart(cents) }])
    await page.goto('./#/guitare')
    await page.getByRole('button', { name: 'Écouter la guitare' }).click()
    const titre = page.locator('.verdict-titre')
    await expect(titre).not.toHaveClass(/attente/)
    await expect(titre).not.toHaveText('Juste !')
    await expect(titre).not.toHaveCSS('color', VERT)
    await expect(page.getByTestId('verdict')).not.toHaveCSS('background-color', VERT_PALE)
    await expect(page.locator('.cadran-aiguille')).not.toHaveCSS('background-color', VERT)
  })
}

test('accordeur : la corde juste, elle, est verte', async ({ page }) => {
  await fauxMicro(page, [{ midi: ecart(0) }])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await expect(page.locator('.verdict-titre')).toHaveCSS('color', VERT)
  await expect(page.getByTestId('verdict')).toHaveCSS('background-color', VERT_PALE)
  await expect(page.locator('.cadran-aiguille')).toHaveCSS('background-color', VERT)
})

for (const [quoi, decalage, juste] of [['trop bas', -0.4, false], ['trop haut', 0.4, false], ['juste', 0, true]] as const) {
  test(`piano : une touche ${quoi} est peinte comme elle est`, async ({ page }) => {
    await fauxMicro(page, [{ midi: 69 + decalage }])
    await page.goto('./#/piano')
    await page.getByRole('button', { name: 'Écouter le clavier' }).click()
    const mot = page.locator('.note-mot')
    await expect(mot).toBeVisible()
    if (juste) await expect(mot).toHaveCSS('color', VERT)
    else await expect(mot).not.toHaveCSS('color', VERT)
    await expect(page.getByTestId('geste')).toHaveCount(juste ? 0 : 1)
  })
}
