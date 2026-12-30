/** Ce que le README et le journal promettent : une phrase, un test (AGENTS.md règle 10, issue 40). */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { morceau } from '../../src/core/morceaux'
import { midiDe } from '../../src/core/notes'
import { expect, test, unSonDeLApplication, vraieGuitare } from './banc'
import { etatDuFauxMicro, fauxMicro } from './faux-micro'

test.beforeEach(({ page }) => vraieGuitare(page))

async function compterLesVerrous(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { verrous: string[] }
    w.verrous = []
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request: async (type: string) => (w.verrous.push(`pris ${type}`), { release: async () => void w.verrous.push('rendu') }) },
    })
  })
  return () => page.evaluate(() => (window as unknown as { verrous: string[] }).verrous)
}

test('l’écran reste allumé pendant qu’on accorde, et le verrou est rendu en quittant', async ({ page }) => {
  const verrous = await compterLesVerrous(page)
  await fauxMicro(page, [{ midi: 40 }])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await expect.poll(verrous).toEqual(['pris screen'])
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect.poll(verrous).toEqual(['pris screen', 'rendu'])
})

for (const [nom, route, lancer] of [['la ronde', 'accords', 'Faire tourner la ronde'], ['« Écouter »', 'morceaux/petit-train', 'Écouter']] as const) {
  test(`l’écran reste allumé pendant ${nom} ; verrou rendu à « Stop », en quittant et application cachée (#149)`, async ({ page }) => {
    const verrous = await compterLesVerrous(page)
    await page.goto(`./#/${route}`)
    const bouton = page.getByRole('button', { name: lancer, exact: true })
    await bouton.click()
    await expect.poll(verrous).toEqual(['pris screen'])
    await page.getByRole('button', { name: 'Stop', exact: true }).click()
    await expect.poll(verrous).toEqual(['pris screen', 'rendu'])
    await bouton.click()
    await expect.poll(verrous).toHaveLength(3)
    await page.getByRole('link', { name: 'Retour' }).click()
    await expect.poll(verrous).toEqual(['pris screen', 'rendu', 'pris screen', 'rendu'])
    await page.goto(`./#/${route}`)
    await bouton.click()
    await expect.poll(verrous).toHaveLength(5)
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await expect.poll(verrous).toEqual(['pris screen', 'rendu', 'pris screen', 'rendu', 'pris screen', 'rendu'])
  })
}

test('« Écouter » arrivé au bout rend le verrou tout seul ; au micro, il n’en prend pas un second (#149)', async ({ page }) => {
  const verrous = await compterLesVerrous(page)
  await fauxMicro(page, [])
  await page.goto('./#/morceaux/coucou')
  const ecouter = page.getByRole('button', { name: 'Écouter', exact: true })
  await ecouter.click()
  await expect.poll(verrous).toEqual(['pris screen'])
  await expect(ecouter).toBeVisible({ timeout: 20_000 })
  await expect.poll(verrous).toEqual(['pris screen', 'rendu'])
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect.poll(verrous).toHaveLength(3)
  await ecouter.click()
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(ecouter).toBeVisible()
  expect(await verrous()).toEqual(['pris screen', 'rendu', 'pris screen'])
})

for (const [la, hz] of [[440, 329.63], [450, 337.12]] as const) test(`« Écouter la note juste » joue la note de la corde choisie, pour un La à ${la} Hz`, async ({ page }) => {
  await page.addInitScript((l) => localStorage.setItem('doremi.la', String(l)), la)
  await page.addInitScript(() => {
    const w = window as unknown as { joues: number[] }
    w.joues = []
    window.addEventListener('doremi:note', (e) => w.joues.push((e as CustomEvent<{ hz: number }>).detail.hz))
  })
  await fauxMicro(page, [])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await page.getByRole('button', { name: /^Corde 1, Mi/ }).click()
  // Le faux micro a ses propres oscillateurs : on ne regarde que ce qui vient après le clic.
  await page.evaluate(() => ((window as unknown as { joues: number[] }).joues.length = 0))
  await page.getByRole('button', { name: 'Écouter la note juste' }).click()
  const joues = await page.evaluate(() => (window as unknown as { joues: number[] }).joues)
  expect(Math.min(...joues)).toBeCloseTo(hz, 1)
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
  // Les sons de l'application finissent parfois d'arriver après le calme du réseau : demander l'un d'eux n'envoie rien.
  page.context().on('request', (r) => {
    if (r.method() !== 'GET' || !unSonDeLApplication(page, r.url())) requetes.push(`${r.method()} ${r.url()}`)
  })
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

// —— Lot 48 : six promesses dont les tests seraient restés verts si le code était devenu faux (#155).
// La première, « Recharger » et sa nouvelle version, est dans hors-ligne.spec.ts. ——

test('guitare accordée sur le clavier de la famille : sa corde de La, juste pour ce clavier, est « Juste ! » (#155)', async ({ page }) => {
  // Un clavier dont le La sonne à 450 Hz : la corde de La, deux octaves dessous, à 112,5 Hz. Pour un La à 440, elle serait trop haute.
  await page.addInitScript(() => localStorage.setItem('doremi.la', '450'))
  await fauxMicro(page, [{ midi: midiDe(112.5) }])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await page.getByRole('button', { name: /^Corde 5, La/ }).click()
  await expect(page.locator('.verdict-titre')).toHaveText('Juste !')
  await expect(page.getByRole('button', { name: /^Corde 5, La.*accordée$/ })).toBeVisible()
})

test('l’accordeur ne coche pas la corde sur son propre exemple, que le micro entend dans l’enceinte (#155)', async ({ page }) => {
  await fauxMicro(page, [])
  // Tout ce que l'application envoie à l'enceinte revient dans le micro, comme en vrai. L'enceinte est branchée
  // au premier toucher, avant ou après le micro : on relie quand les deux sont là.
  await page.addInitScript(() => {
    const w = window as unknown as { fauxContexte?: AudioContext; fauxSortie?: AudioNode; retour?: AnalyserNode; relier: () => void }
    const enceintes: MediaStreamAudioDestinationNode[] = []
    const brancher = AudioNode.prototype.connect as (this: AudioNode, ...a: unknown[]) => AudioNode
    w.relier = () => {
      if (!w.fauxContexte || !w.fauxSortie) return
      w.retour ??= w.fauxContexte.createAnalyser()
      for (const enceinte of enceintes.splice(0)) {
        const piece = w.fauxContexte.createMediaStreamSource(enceinte.stream)
        brancher.call(piece, w.retour)
        brancher.call(piece, w.fauxSortie)
      }
    }
    AudioNode.prototype.connect = function (this: AudioNode, ...a: unknown[]) {
      if (a[0] instanceof AudioDestinationNode && this.context instanceof AudioContext) {
        const enceinte = this.context.createMediaStreamDestination()
        brancher.call(this, enceinte)
        enceintes.push(enceinte)
        w.relier()
      }
      return brancher.apply(this, a)
    } as typeof AudioNode.prototype.connect
  })
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await page.getByRole('button', { name: /^Corde 5, La/ }).click()
  const oreille = page.getByTestId('oreille')
  await expect(oreille).toHaveText('J’écoute')
  await page.evaluate(() => (window as unknown as { relier: () => void }).relier())
  // L'exemple arrive bien jusqu'au micro : sans cela, ce parcours ne prouverait rien. Il ne dure que 2 s :
  // si la machine s'est figée tout ce temps, on le rejoue, comme le ferait un parent.
  await expect(async () => {
    await page.getByRole('button', { name: 'Écouter la note juste' }).click()
    await expect
      .poll(() =>
        page.evaluate(() => {
          const { retour } = window as unknown as { retour?: AnalyserNode }
          if (!retour) return 0
          const t = new Float32Array(retour.fftSize)
          retour.getFloatTimeDomainData(t)
          return Math.max(...t.map(Math.abs))
        }), { intervals: [50], timeout: 2500 })
      .toBeGreaterThan(0.02)
  }).toPass({ timeout: 20_000 })
  // Assez pour cocher la corde s'il s'écoutait lui-même : elle se coche en 0,6 s, l'exemple en dure 2.
  await page.waitForTimeout(3500)
  await expect(page.getByRole('button', { name: /accordée$/ })).toHaveCount(0)
  await expect(page.locator('.verdict-titre')).toHaveText('Pincez la corde 5')
  await expect(oreille).toHaveText('J’écoute')
})

test('le micro est demandé sans les traitements du téléphone, qui déforment une note (#155)', async ({ page }) => {
  await fauxMicro(page, [])
  await page.addInitScript(() => {
    const w = window as unknown as { demandes: unknown[] }
    w.demandes = []
    // Le faux micro peut se poser avant ou après : Playwright ne promet pas l'ordre des deux scripts.
    let ouvrir = MediaDevices.prototype.getUserMedia
    const noter = function (this: MediaDevices, demande?: MediaStreamConstraints) {
      w.demandes.push(demande)
      return ouvrir.call(this, demande)
    }
    Object.defineProperty(MediaDevices.prototype, 'getUserMedia', { configurable: true, get: () => noter, set: (f: typeof ouvrir) => void (ouvrir = f) })
  })
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await expect(page.getByTestId('oreille')).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { demandes: unknown[] }).demandes)).toEqual([
    { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } },
  ])
})

test('de l’ouverture à la fermeture, compte rendu copié : rien ne part, que des lectures de fichiers de ce site (#155)', async ({ page, baseURL }) => {
  const requetes: { methode: string; adresse: URL }[] = []
  const sockets: string[] = []
  page.context().on('request', (r) => requetes.push({ methode: r.method(), adresse: new URL(r.url()) }))
  page.on('websocket', (w) => sockets.push(w.url()))
  await page.addInitScript(() => {
    const w = window as unknown as { copie?: string }
    // Un signal d'adieu ne se voit pas toujours parmi les requêtes : il est compté à part, et gardé après la fermeture.
    navigator.sendBeacon = (adresse) => {
      localStorage.setItem('signaux-d-adieu', `${localStorage.getItem('signaux-d-adieu') ?? ''}${String(adresse)} `)
      return true
    }
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => void (w.copie = t) } })
  })
  await fauxMicro(page, [{ midi: 40, debut: 0.4, duree: 1.7 }])
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.goto('./#/parents/essai')
  await page.getByRole('button', { name: 'Mesurer les cordes' }).click()
  await expect(page.getByTestId('cordes-mesurees').getByRole('listitem')).toHaveCount(1, { timeout: 12_000 })
  await page.getByRole('button', { name: 'Moins de 5 minutes' }).click()
  await page.getByRole('button', { name: 'Copier le compte rendu' }).click()
  await expect(page.getByText('Copié.')).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { copie?: string }).copie)).toContain('Moins de 5 minutes')
  // Un envoi différé partirait un peu après ; un autre, en quittant la page.
  await page.waitForTimeout(2000)
  await page.goto('about:blank')
  await page.goto('./')
  await expect(page.getByRole('navigation', { name: 'Se repérer' })).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(requetes.length).toBeGreaterThan(3)
  // Une lecture peut emporter quelque chose dans son adresse : aucune n'a de question, et chacune demande un fichier publié.
  const publie = ({ pathname }: URL) => pathname === '/' || existsSync(join('dist', decodeURIComponent(pathname)))
  const suspectes = requetes.filter(({ methode, adresse }) => methode !== 'GET' || (adresse.protocol !== 'blob:' && adresse.protocol !== 'data:' && (adresse.origin !== new URL(baseURL!).origin || adresse.search !== '' || !publie(adresse))))
  expect(suspectes.map(({ methode, adresse }) => `${methode} ${adresse.href}`)).toEqual([])
  expect(sockets).toEqual([])
  expect(await page.evaluate(() => localStorage.getItem('signaux-d-adieu'))).toBeNull()
})

test('pas de micro sur l’appareil : l’écran le dit, sans parler de refus ni d’autorisation (#155)', async ({ page }) => {
  await page.addInitScript(() => {
    MediaDevices.prototype.getUserMedia = () => Promise.reject(new DOMException('aucun micro', 'NotFoundError'))
  })
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  const alerte = page.getByRole('alert')
  await expect(alerte.getByRole('heading')).toHaveText('Pas de micro trouvé')
  await expect(alerte).toContainText('Cet appareil n’a pas de micro')
  await expect(alerte).not.toContainText(/refusé|[Aa]utoris/)
  await expect(alerte.getByRole('button', { name: 'Réessayer' })).toBeVisible()
})
