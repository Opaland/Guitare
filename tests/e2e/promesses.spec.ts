/** Ce que le README et le journal promettent : une phrase, un test (AGENTS.md règle 10, issue 40). */
import { morceau } from '../../src/core/morceaux'
import { expect, test } from './banc'
import { etatDuFauxMicro, fauxMicro } from './faux-micro'

test('l’écran reste allumé pendant qu’on accorde, et le verrou est rendu en quittant', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { verrous: string[] }
    w.verrous = []
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request: async (type: string) => (w.verrous.push(`pris ${type}`), { release: async () => void w.verrous.push('rendu') }) },
    })
  })
  await fauxMicro(page, [{ midi: 40 }])
  await page.goto('./#/guitare')
  const verrous = () => page.evaluate(() => (window as unknown as { verrous: string[] }).verrous)
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await expect.poll(verrous).toEqual(['pris screen'])
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect.poll(verrous).toEqual(['pris screen', 'rendu'])
})

test('« Écouter la note juste » joue la note de la corde choisie', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { joues: number[] }
    w.joues = []
    const demarrer = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (quand?: number) {
      w.joues.push(this.frequency.value)
      demarrer.call(this, quand)
    }
  })
  await fauxMicro(page, [])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await page.getByRole('button', { name: /^Corde 1, Mi/ }).click()
  // Le faux micro a ses propres oscillateurs : on ne regarde que ce qui vient après le clic.
  await page.evaluate(() => ((window as unknown as { joues: number[] }).joues.length = 0))
  await page.getByRole('button', { name: 'Écouter la note juste' }).click()
  const joues = await page.evaluate(() => (window as unknown as { joues: number[] }).joues)
  expect(Math.min(...joues)).toBeCloseTo(329.63, 1)
})

test('pendant l’écoute, rien n’est envoyé ni enregistré', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { enregistreurs: number; MediaRecorder: unknown }
    w.enregistreurs = 0
    w.MediaRecorder = class {
      constructor() {
        w.enregistreurs++
      }
    }
  })
  await fauxMicro(page, [{ midi: 45 }])
  // Les WebSockets ne passent pas par les requêtes : on les compte à part.
  const sockets: string[] = []
  page.on('websocket', (w) => sockets.push(w.url()))
  await page.goto('./#/guitare')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForLoadState('networkidle')
  const requetes: string[] = []
  page.context().on('request', (r) => requetes.push(`${r.method()} ${r.url()}`))
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await expect(page.getByTestId('verdict')).toContainText('Stop')
  await page.waitForTimeout(1500)
  expect(requetes).toEqual([])
  expect(sockets).toEqual([])
  expect(await page.evaluate(() => (window as unknown as { enregistreurs: number }).enregistreurs)).toBe(0)
})

test('application cachée (appel, autre application) : le micro est rendu', async ({ page }) => {
  await fauxMicro(page, [{ midi: 40 }])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await expect(page.getByTestId('verdict')).toBeVisible()
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect.poll(() => etatDuFauxMicro(page)).toBe('ended')
  await expect(page.getByRole('button', { name: 'Écouter la guitare' })).toBeVisible()
})

test('un morceau de guitare se joue au micro jusqu’au « Bravo ! »', async ({ page }) => {
  test.slow()
  const notes = morceau('petit-train')!.lignes.flatMap((l) => l.map((n) => n.midi))
  await fauxMicro(page, notes.map((midi, i) => ({ midi, debut: 0.5 + i * 1.1, duree: 0.8 })))
  await page.goto('./#/morceaux/petit-train')
  await page.getByRole('button', { name: 'Jouer sur la vraie guitare' }).click()
  await expect(page.getByTestId('bravo')).toContainText('Bravo !', { timeout: notes.length * 1100 + 15_000 })
})

test('sans réseau, toutes les pages s’ouvrent', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    while (!navigator.serviceWorker.controller) await new Promise((r) => setTimeout(r, 50))
  })
  await context.setOffline(true)
  // Le titre propre à chaque page : une route inconnue retombe sur l'accueil, qui a lui aussi un titre.
  const pages: [string, string][] = [
    ['', 'Do Ré Mi Couleurs'],
    ['parents', 'Coin des parents'],
    ['parents/gommettes', 'Coin des parents'],
    ['morceaux', 'Jouer un morceau'],
    ['morceaux/petit-train', 'Le petit train'],
    ['piano', 'Vérifier le piano'],
    ['piano/controle', 'Vérifier le piano'],
    ['guitare', 'Accorder la guitare'],
    ['accords', 'Accords magiques'],
    ['accords/fa/guitare', 'Accords magiques'],
    ['jouer', 'Jouer librement'],
    ['oreille', 'Jeux d\'oreille'],
    ['oreille/echo', 'Jeux d\'oreille'],
    ['oreille/tambour', 'Jeux d\'oreille'],
    ['parents/essai', 'L\'essai en famille'],
    ['morceaux/frere-jacques/ligne/2', 'Frère Jacques'],
  ]
  for (const [route, titre] of pages) {
    await page.goto(`./#/${route}`)
    await page.reload()
    await expect(page.getByRole('heading', { level: 1 }), route || 'accueil').toHaveText(titre)
  }
})
