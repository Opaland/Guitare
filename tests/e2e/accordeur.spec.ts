import type { Page } from '@playwright/test'
import { expect, test, vraieGuitare } from './banc'
import { etatDuFauxMicro, fauxMicro, microRefuse, type NoteJouee } from './faux-micro'

async function ouvrir(page: Page, notes: NoteJouee[]) {
  await fauxMicro(page, notes)
  await page.goto('./#/instruments')
  await page.getByRole('link', { name: /Accorder la guitare/ }).click()
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
}

/** Le temps du contexte audio se gèle tant que `window.gele` est vrai ; les fermetures de contexte sont comptées. */
async function horlogeGelable(page: Page, geleAuDepart: boolean) {
  await page.addInitScript((gele) => {
    const w = window as unknown as { gele: boolean; fermes: number }
    const vrai = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime')!
    w.gele = gele
    w.fermes = 0
    let fige: number | undefined
    Object.defineProperty(BaseAudioContext.prototype, 'currentTime', {
      configurable: true,
      get(this: BaseAudioContext) {
        const t = vrai.get!.call(this) as number
        if (!w.gele) return (fige = undefined), t
        return (fige ??= t)
      },
    })
    const fermer = AudioContext.prototype.close
    AudioContext.prototype.close = function () {
      w.fermes++
      return fermer.call(this)
    }
  }, geleAuDepart)
}

/** Les contextes audio de l'application (pas celui du faux micro), rangés dans `window.contextesApp`. */
async function suivreLesContextes(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { contextesApp: AudioContext[]; reprises: string[]; fauxContexte?: AudioContext; interrompu?: boolean }
    w.contextesApp = []
    w.reprises = []
    const reprendre = AudioContext.prototype.resume
    AudioContext.prototype.resume = function () {
      if (this !== w.fauxContexte) {
        if (!w.contextesApp.includes(this)) w.contextesApp.push(this)
        w.reprises.push(this.state)
      }
      return reprendre.call(this)
    }
    const etat = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'state')!
    Object.defineProperty(BaseAudioContext.prototype, 'state', {
      configurable: true,
      get(this: BaseAudioContext) {
        return w.interrompu && this !== w.fauxContexte ? 'interrupted' : etat.get!.call(this)
      },
    })
  })
}
const etatsDesContextes = (page: Page) => page.evaluate(() => (window as unknown as { contextesApp: AudioContext[] }).contextesApp.map((c) => c.state))

test.beforeEach(({ page }) => vraieGuitare(page))

test('corde de La juste : l’écran dit « Juste ! », coche la corde et propose la suivante', async ({ page }) => {
  await ouvrir(page, [{ midi: 45 }])
  await page.getByRole('button', { name: /^Corde 5, La/ }).click()
  const verdict = page.getByTestId('verdict')
  await expect(verdict).toContainText('Juste !')
  await expect(verdict).toContainText('Ne touchez plus à cette corde')
  await expect(page.getByRole('button', { name: /^Corde 5, La.*accordée$/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Corde suivante : 6 \(Mi\)/ })).toBeVisible()
})

test('corde de La trop grave : l’écran dit de tendre, sans cocher la corde', async ({ page }) => {
  await ouvrir(page, [{ midi: 44.6 }])
  await page.getByRole('button', { name: /^Corde 5, La/ }).click()
  const verdict = page.getByTestId('verdict')
  await expect(verdict).toContainText('Trop grave')
  await expect(verdict).toContainText('Tendez la corde')
  await expect(page.getByRole('button', { name: /accordée$/ })).toHaveCount(0)
})

test('corde de Mi aigu montée beaucoup trop haut : « Stop ! », détendre', async ({ page }) => {
  await ouvrir(page, [{ midi: 67.5 }])
  await page.getByRole('button', { name: /^Corde 1, Mi/ }).click()
  const verdict = page.getByTestId('verdict')
  await expect(verdict).toContainText('Stop !')
  await expect(verdict).toContainText('Détendez-la tout de suite')
})

test('si on a choisi une autre corde, l’écran le dit au lieu de faire tendre', async ({ page }) => {
  await ouvrir(page, [{ midi: 45 }])
  await page.getByRole('button', { name: /^Corde 3, Sol/ }).click()
  const verdict = page.getByTestId('verdict')
  await expect(verdict).toContainText('Une autre corde ?')
  await expect(verdict).toContainText('corde 5')
  await expect(verdict).not.toContainText('Tende')
})

test('quand la corde s’éteint, le dernier verdict reste lisible', async ({ page }) => {
  await ouvrir(page, [{ midi: 39.5, duree: 1.5 }])
  const verdict = page.getByTestId('verdict')
  await expect(verdict).toContainText('Trop grave')
  await page.waitForTimeout(2500)
  await expect(verdict).toContainText('Trop grave')
  await expect(verdict.locator('.cadran.fige')).toBeVisible()
})

test('les six cordes se touchent : au moins 48 px de large et 64 px de haut', async ({ page }) => {
  await ouvrir(page, [])
  const cordes = page.getByRole('group', { name: /six cordes/ }).getByRole('button')
  await expect(cordes).toHaveCount(6)
  for (let i = 0; i < 6; i++) {
    const b = (await cordes.nth(i).boundingBox())!
    expect(b.width).toBeGreaterThanOrEqual(48)
    expect(b.height).toBeGreaterThanOrEqual(64)
  }
})

test('micro refusé : l’explication est en français et on peut réessayer', async ({ page }) => {
  await microRefuse(page)
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await expect(page.getByRole('alert')).toContainText('Le micro est refusé')
  await expect(page.getByRole('alert')).toContainText('Autoriser')
  await expect(page.getByRole('button', { name: 'Réessayer' })).toBeVisible()
})

test('quitter l’écran rend le micro', async ({ page }) => {
  await ouvrir(page, [{ midi: 45 }])
  await expect(page.getByTestId('verdict')).toContainText('Stop')
  expect(await etatDuFauxMicro(page)).toBe('live')
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Instruments' })).toBeVisible()
  expect(await etatDuFauxMicro(page)).toBe('ended')
})

test('quitter l’écran pendant que le micro démarre : il est rendu dès qu’il arrive', async ({ page }) => {
  await suivreLesContextes(page)
  await fauxMicro(page, [{ midi: 45 }], 800)
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Instruments' })).toBeVisible()
  // Le micro répond après le départ : la piste doit être coupée aussitôt, pas laissée ouverte.
  await page.waitForFunction(() => 'fauxFlux' in window)
  await expect.poll(() => etatDuFauxMicro(page), { timeout: 2000 }).toBe('ended')
  // Et le contexte audio, réveillé pour rien, est remis en pause (règle 5).
  await expect.poll(() => etatsDesContextes(page), { timeout: 2000 }).toEqual(['suspended'])
})

test('cacher l’application pendant que le micro démarre : le bouton redevient libre, le micro est rendu', async ({ page }) => {
  await suivreLesContextes(page)
  await fauxMicro(page, [{ midi: 45 }], 800)
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await expect(page.getByRole('button', { name: 'Autorisez le micro…' })).toBeDisabled()
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(page.getByRole('button', { name: 'Écouter la guitare' })).toBeEnabled()
  await page.waitForFunction(() => 'fauxFlux' in window)
  await expect.poll(() => etatDuFauxMicro(page), { timeout: 2000 }).toBe('ended')
  await expect.poll(() => etatsDesContextes(page), { timeout: 2000 }).toEqual(['suspended'])
  await expect(page.getByRole('button', { name: 'Écouter la guitare' })).toBeEnabled()
})

test('un démarrage périmé qui répond tard ne coupe pas l’écoute suivante', async ({ page }) => {
  // Premier micro : 1,5 s pour répondre, et on est déjà reparti. Second : 0,2 s. Le La n'arrive qu'après le retour du premier.
  await fauxMicro(page, [{ midi: 45, debut: 2.2 }], [1500, 200])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await page.getByRole('link', { name: 'Retour' }).click()
  await page.getByRole('link', { name: /Accorder la guitare/ }).click()
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await page.getByRole('button', { name: /^Corde 5, La/ }).click()
  await expect(page.getByTestId('verdict')).toContainText('Pincez la corde 5')
  await expect(page.getByTestId('verdict')).toContainText('Juste !', { timeout: 8000 })
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('contexte audio qui n’avance pas (iPhone après un appel) : l’écran le dit, rend le micro, et « Réessayer » repart', async ({ page }) => {
  await horlogeGelable(page, true)
  await ouvrir(page, [{ midi: 45 }])
  const alerte = page.getByRole('alert')
  await expect(alerte).toContainText('Le micro est ouvert, mais rien n’arrive', { timeout: 8000 })
  expect(await etatDuFauxMicro(page)).toBe('ended')
  // Le contexte figé est fermé : « Réessayer » en ouvre un neuf.
  expect(await page.evaluate(() => (window as unknown as { fermes: number }).fermes)).toBe(1)
  await page.evaluate(() => ((window as unknown as { gele: boolean }).gele = false))
  await alerte.getByRole('button', { name: 'Réessayer' }).click()
  await page.getByRole('button', { name: /^Corde 5, La/ }).click()
  await expect(page.getByTestId('verdict')).toContainText('Juste !')
})

test('contexte audio qui se fige en cours d’écoute : l’écran le dit aussi, et rend le micro', async ({ page }) => {
  await horlogeGelable(page, false)
  await ouvrir(page, [{ midi: 45 }])
  await page.getByRole('button', { name: /^Corde 5, La/ }).click()
  await expect(page.getByTestId('verdict')).toContainText('Juste !')
  await page.evaluate(() => ((window as unknown as { gele: boolean }).gele = true))
  await expect(page.getByRole('alert')).toContainText('Le micro est ouvert, mais rien n’arrive', { timeout: 8000 })
  expect(await etatDuFauxMicro(page)).toBe('ended')
})

test('contexte « interrompu » quand le micro arrive (iPhone) : on le reprend, et l’écoute marche', async ({ page }) => {
  await suivreLesContextes(page)
  await page.addInitScript(() => ((window as unknown as { interrompu: boolean }).interrompu = true))
  await ouvrir(page, [{ midi: 45 }])
  await page.getByRole('button', { name: /^Corde 5, La/ }).click()
  await expect(page.getByTestId('verdict')).toContainText('Juste !')
  // Une reprise au geste, une seconde une fois le micro accordé : sans elle, un iPhone interrompu reste sourd.
  expect(await page.evaluate(() => (window as unknown as { reprises: string[] }).reprises)).toEqual(['interrupted', 'interrupted'])
})

test('écouter, revenir, écouter encore : le micro redémarre dans la même page', async ({ page }) => {
  await ouvrir(page, [{ midi: 45 }])
  await page.getByRole('button', { name: /^Corde 5, La/ }).click()
  await expect(page.getByTestId('verdict')).toContainText('Juste !')
  for (const tour of [2, 3]) {
    await page.getByRole('link', { name: 'Retour' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Instruments' })).toBeVisible()
    expect(await etatDuFauxMicro(page), `micro rendu avant l'écoute n° ${tour}`).toBe('ended')
    await page.getByRole('link', { name: /Accorder la guitare/ }).click()
    await page.getByRole('button', { name: 'Écouter la guitare' }).click()
    await page.getByRole('button', { name: /^Corde 5, La/ }).click()
    await expect(page.getByTestId('verdict'), `écoute n° ${tour}`).toContainText('Juste !')
    expect(await etatDuFauxMicro(page)).toBe('live')
  }
})

test('une corde cochée qui redevient fausse est décochée', async ({ page }) => {
  // La juste pendant 2 s, puis 40 centièmes trop grave.
  await ouvrir(page, [{ midi: 45, duree: 2 }, { midi: 44.6, debut: 2.6 }])
  await page.getByRole('button', { name: /^Corde 5, La/ }).click()
  await expect(page.getByRole('button', { name: /^Corde 5, La.*accordée$/ })).toBeVisible()
  await expect(page.getByTestId('verdict')).toContainText('Trop grave')
  await expect(page.getByRole('button', { name: /accordée$/ })).toHaveCount(0)
})

test('sur un petit téléphone (360 px), les six cordes font encore 48 px de large', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await ouvrir(page, [])
  const cordes = page.getByRole('group', { name: /six cordes/ }).getByRole('button')
  for (let i = 0; i < 6; i++) expect((await cordes.nth(i).boundingBox())!.width).toBeGreaterThanOrEqual(48)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
})

test('micro refusé : le chemin des réglages de l’appareil est donné en secours', async ({ page }) => {
  await microRefuse(page)
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await expect(page.getByRole('alert')).toContainText('Réglages de l’appareil')
})

test('pincer la corde voisine ne décoche pas la corde qui était juste', async ({ page }) => {
  // Mi grave juste 2 s, puis on pince la corde de La sans l'avoir choisie.
  await ouvrir(page, [{ midi: 40, duree: 2 }, { midi: 45, debut: 2.6 }])
  await expect(page.getByRole('button', { name: /^Corde 6, Mi.*accordée$/ })).toBeVisible()
  await expect(page.getByTestId('verdict')).toContainText('j\'entends la 5.')
  await page.waitForTimeout(1500)
  await expect(page.getByRole('button', { name: /^Corde 6, Mi.*accordée$/ })).toBeVisible()
})

test('deux notes justes très brèves séparées d’un silence ne cochent pas la corde', async ({ page }) => {
  await ouvrir(page, [
    { midi: 40, duree: 0.45 },
    { midi: 40, debut: 1.6, duree: 0.45 },
    { midi: 40, debut: 3.2, duree: 0.45 },
  ])
  await expect(page.getByTestId('verdict')).toContainText('Juste')
  await page.waitForTimeout(4500)
  await expect(page.getByRole('button', { name: /accordée$/ })).toHaveCount(0)
})

test('corde 6 choisie par défaut, on pince le La : vérifier d’abord, et un bouton choisit la corde entendue (revue globale, C1)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await fauxMicro(page, [{ midi: 45, duree: 5 }, { midi: 45, debut: 8, duree: 4 }])
  await page.goto('./#/guitare')
  // La consigne d'entrée dit de toucher la corde à l'écran avant de la pincer.
  await expect(page.getByText(/Touchez à l'écran la corde que vous allez pincer/)).toBeVisible()
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  const verdict = page.getByTestId('verdict')
  await expect(verdict).toContainText('Stop !')
  await expect(verdict.locator('.verdict-geste')).toHaveText(/^Vérifiez d'abord que vous pincez bien la corde 6/)
  // Le bouton est à l'écran sans défiler, avec « Stop ! » : une main tient la guitare (revue du lot 7, C1).
  await expect(verdict.getByRole('button', { name: 'C\'est la corde 5 que je pince' })).toBeInViewport({ ratio: 1 })
  await expect(verdict.getByText('Stop !')).toBeInViewport({ ratio: 1 })
  // Tout le geste qui protège la corde se voit, pas seulement son début (issue 58).
  await expect(verdict.locator('.verdict-geste')).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await verdict.getByRole('button', { name: 'C\'est la corde 5 que je pince' }).click()
  await expect(page.getByRole('button', { name: /^Corde 5, La/ })).toHaveAttribute('aria-pressed', 'true')
  // Le son qui traîne ne valide rien : on repince, en regardant laquelle (lot 19).
  await expect(verdict).toContainText('Pincez la corde 5')
  await expect(verdict.locator('.verdict-geste')).toContainText('la 2e en partant de la grosse')
  await page.waitForTimeout(1000)
  await expect(verdict).not.toContainText('Juste')
  await expect(page.getByRole('button', { name: /accordée$/ })).toHaveCount(0)
  await expect(verdict).toContainText('Juste !', { timeout: 10_000 })
  // Et l'autre corde reste à vérifier, tout de suite.
  await expect(verdict.locator('.verdict-geste')).toContainText('vérifiez maintenant la corde 6')
  await expect(page.getByRole('button', { name: /^Corde suivante : 6/ })).toBeVisible()
})

test('corde 6 vraiment tendue jusqu’au La : le bouton ne la fait pas passer pour la 5, et la 5 est à revérifier (lot 19)', async ({ page }) => {
  await ouvrir(page, [
    { midi: 45, duree: 3 }, // la 6, montée au La
    { midi: 45, debut: 5, duree: 3 }, // encore elle, sous le nom de la 5
    { midi: 45, debut: 10, duree: 3 }, // choisie comme 6
    { midi: 40, debut: 14, duree: 3 }, // détendue
  ])
  const verdict = page.getByTestId('verdict')
  const corde = (n: number) => page.getByRole('button', { name: new RegExp(`^Corde ${n},.*accordée$`) })
  await verdict.getByRole('button', { name: 'C\'est la corde 5 que je pince' }).click()
  await page.getByRole('button', { name: /^Corde suivante : 6/ }).click({ timeout: 10_000 })
  // La vraie corde 5 sonne peut-être encore : on attend un nouveau pincement avant de crier au danger.
  await expect(verdict).toContainText('Pincez la corde 6')
  await expect(verdict.locator('.verdict-geste')).toContainText('Si c\'est bien la corde 6, la plus grosse, elle est beaucoup trop tendue', { timeout: 10_000 })
  await expect(verdict).toContainText('Stop !')
  await expect(verdict.locator('.verdict-geste')).toContainText('détendez-la tout de suite')
  // Jamais « est-ce le même son ? » : le parent n'a pas l'oreille (règle 3).
  await expect(verdict.locator('.verdict-geste')).not.toContainText('même son')
  await expect(verdict.getByRole('button', { name: /que je pince/ })).toHaveCount(0)
  await expect(corde(5)).toHaveCount(0)
  await expect(corde(6)).toBeVisible({ timeout: 10_000 })
  await expect(page.getByRole('button', { name: /^Corde suivante : 5/ })).toBeVisible()
})

test('« C’est la corde 5 que je pince » touché une fois le son éteint : le pincement suivant compte (revue du lot 19)', async ({ page }) => {
  await ouvrir(page, [{ midi: 45, duree: 1.5 }, { midi: 45, debut: 6, duree: 3 }])
  const verdict = page.getByTestId('verdict')
  await expect(verdict).toContainText('Stop !')
  await expect(page.locator('.cadran.fige')).toBeVisible()
  await page.waitForTimeout(600)
  await verdict.getByRole('button', { name: 'C\'est la corde 5 que je pince' }).click()
  // Rien ne sonne plus : pas de consigne d'attendre.
  await expect(verdict.locator('.verdict-geste')).not.toContainText('Attendez')
  await expect(verdict).toContainText('Juste !', { timeout: 8000 })
})

test('corde 2 tendue jusqu’au Mi : la corde suivante est la 2, pas la plus grosse (lot 19)', async ({ page }) => {
  await ouvrir(page, [{ midi: 64, debut: 2, duree: 4 }, { midi: 64, debut: 8, duree: 3 }])
  await page.getByRole('button', { name: /^Corde 2,/ }).click()
  await page.getByRole('button', { name: 'C\'est la corde 1 que je pince' }).click({ timeout: 10_000 })
  await expect(page.getByRole('button', { name: /^Corde suivante : 2/ })).toBeVisible({ timeout: 12_000 })
})

test('petit téléphone, corde trop haute de 45 centièmes : tout le geste se lit sans faire défiler, « si elle ne bouge pas » compris (revue globale, C3)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await fauxMicro(page, [{ midi: 40.45 }])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  const geste = page.getByTestId('verdict').locator('.verdict-geste')
  await expect(geste).toContainText('Si elle ne bouge pas, arrêtez : ce n’est pas la bonne mécanique.')
  await expect(geste).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

test('les six cordes justes : l’écran rappelle que des cordes neuves se détendent une à deux semaines', async ({ page }) => {
  test.slow()
  const midis = [40, 45, 50, 55, 59, 64]
  await ouvrir(page, [...midis.map((midi, i) => ({ midi, debut: i * 3, duree: 2.8 })), { midi: 53.6, debut: 20, duree: 3 }])
  for (let i = 0; i < 6; i++) {
    await page.getByRole('button', { name: new RegExp(`^Corde ${6 - i},`) }).click()
    await expect(page.getByRole('button', { name: new RegExp(`^Corde ${6 - i},.*accordée$`) })).toBeVisible({ timeout: 10_000 })
  }
  await expect(page.getByText(/La guitare est accordée/)).toBeVisible()
  await expect(page.getByText(/Des cordes neuves se détendent pendant une à deux semaines/)).toBeVisible()
  // La 1 retombe de dix demi-tons. Les cinq autres sont justes, aucune ne sonne là : c'est elle, elle est décochée (lot 43).
  await expect(page.getByRole('button', { name: /^Corde 1,.*accordée$/ })).toHaveCount(0, { timeout: 10_000 })
  await expect(page.getByText(/La guitare est accordée/)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /accordée$/ })).toHaveCount(5)
})

test('clavier qui sonne plus bas : l’accordeur le dit dans ce sens', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('doremi.la', '432'))
  await page.goto('./#/guitare')
  await expect(page.getByText(/qui sonne un peu plus bas que la normale/)).toBeVisible()
  await page.addInitScript(() => localStorage.setItem('doremi.la', '448'))
  await page.reload()
  await expect(page.getByText(/qui sonne un peu plus haut que la normale/)).toBeVisible()
})

test('piano : le contexte audio qui n’avance pas est dit là aussi, et le micro rendu (dette du lot 6)', async ({ page }) => {
  await horlogeGelable(page, true)
  await fauxMicro(page, [{ midi: 60 }])
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await expect(page.getByRole('alert')).toContainText('Le micro est ouvert, mais rien n’arrive', { timeout: 8000 })
  expect(await etatDuFauxMicro(page)).toBe('ended')
})

test('micro refusé après qu’on a quitté l’écran : le contexte audio est remis en pause (règle 5, dette du lot 6)', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { pauses: number; refuse: boolean }
    w.pauses = 0
    w.refuse = false
    const suspendre = AudioContext.prototype.suspend
    AudioContext.prototype.suspend = function (this: AudioContext) {
      w.pauses++
      return suspendre.call(this)
    }
    MediaDevices.prototype.getUserMedia = () =>
      new Promise((_, refuser) => setTimeout(() => ((w.refuse = true), refuser(new DOMException('refus', 'NotAllowedError'))), 1500))
  })
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await page.getByRole('link', { name: 'Retour' }).click()
  await page.waitForFunction(() => (window as unknown as { refuse: boolean }).refuse)
  await expect.poll(() => page.evaluate(() => (window as unknown as { pauses: number }).pauses)).toBeGreaterThan(0)
  await expect(page.getByRole('alert')).toHaveCount(0)
})

for (const [largeur, hauteur] of [[320, 568], [360, 640]] as const) {
  test(`« Une autre corde ? » à ${largeur} × ${hauteur} : le geste, avec « arrêtez », se lit d’un seul tenant (règle 4, revue du lot 16)`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await fauxMicro(page, [{ midi: 55, debut: 0.3 }])
    await page.goto('./#/guitare')
    await page.getByRole('button', { name: 'Écouter la guitare' }).click()
    await page.getByRole('button', { name: /^Corde 1,/ }).click()
    const geste = page.locator('.verdict-geste')
    await expect(geste).toContainText('arrêtez', { timeout: 6000 })
    // Du titre à la condition d'arrêt : tout se lit sans refaire défiler.
    const titre = page.locator('.verdict-titre')
    await titre.evaluate((e) => window.scrollBy(0, Math.floor(e.getBoundingClientRect().top) - 2))
    await expect(titre).toBeInViewport({ ratio: 1 })
    await expect(geste).toBeInViewport({ ratio: 1 })
  })
}

test('dans le doute, une note un peu basse : vérifier l’autre corde avant de tendre (relecture du lot 19)', async ({ page }) => {
  await ouvrir(page, [{ midi: 44.4, duree: 2 }, { midi: 44.4, debut: 5, duree: 3 }, { midi: 44.4, debut: 10, duree: 3 }])
  const verdict = page.getByTestId('verdict')
  await verdict.getByRole('button', { name: 'C\'est la corde 5 que je pince' }).click()
  await expect(verdict).toContainText('Trop grave', { timeout: 8000 })
  await expect(verdict.locator('.verdict-geste')).toContainText('Ne tendez rien pour l\'instant')
  await page.getByRole('button', { name: 'Vérifier la corde 6' }).click()
  await expect(verdict).toContainText('Stop !', { timeout: 8000 })
})

test('dans le doute, « Écouter la note juste » ne fait pas passer le son en cours pour un nouveau pincement (relecture du lot 19)', async ({ page }) => {
  await ouvrir(page, [{ midi: 45, duree: 9 }])
  await page.getByRole('button', { name: 'C\'est la corde 5 que je pince' }).click()
  await page.getByRole('button', { name: 'Écouter la note juste' }).click()
  await page.waitForTimeout(3800)
  await expect(page.getByTestId('verdict')).not.toContainText('Juste')
  await expect(page.getByRole('button', { name: /accordée$/ })).toHaveCount(0)
})

test('doute sur une corde déjà cochée : elle est décochée ; une corde choisie à la main lève le doute (relecture du lot 19)', async ({ page }) => {
  await ouvrir(page, [{ midi: 45, debut: 1.5, duree: 2.5 }, { midi: 50, debut: 6, duree: 2 }, { midi: 50, debut: 10, duree: 3 }, { midi: 55, debut: 15, duree: 4 }])
  await page.getByRole('button', { name: /^Corde 5,/ }).click()
  await expect(page.getByRole('button', { name: /^Corde 5,.*accordée$/ })).toBeVisible({ timeout: 6000 })
  await page.getByRole('button', { name: 'C\'est la corde 4 que je pince' }).click({ timeout: 8000 })
  await expect(page.getByRole('button', { name: /^Corde 5,.*accordée$/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Corde suivante : 5/ })).toBeVisible({ timeout: 8000 })
  await page.getByRole('button', { name: /^Corde 3,/ }).click()
  await expect(page.locator('.verdict-geste')).toHaveText('Ne touchez plus à cette corde.', { timeout: 10_000 })
})

// Deux cordes à la fois : le détecteur rend leur période commune, neuf demi-tons sous la corde 5 (#131).
test('corde 5 trop tendue pendant que la 3 sonne : jamais « Tendez », la main sur les autres cordes ; seule, « Stop ! » (#131)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await fauxMicro(page, [{ midi: 48, debut: 1, duree: 2.5 }, { midi: 55, debut: 1, duree: 2.5 }, { midi: 48, debut: 5, duree: 3 }])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await page.getByRole('button', { name: /^Corde 5,/ }).click()
  // Tout ce que le geste a dit, du premier mot au dernier.
  await page.evaluate(() => {
    const w = window as unknown as { gestes: string[] }
    w.gestes = []
    const lire = () => w.gestes.push(document.querySelector('.verdict-geste')?.textContent ?? '')
    new MutationObserver(lire).observe(document.querySelector('[data-testid=verdict]')!, { subtree: true, childList: true, characterData: true })
  })
  const verdict = page.getByTestId('verdict')
  await expect(verdict).toContainText('Deux sons ?', { timeout: 8000 })
  await expect(verdict.locator('.verdict-geste')).toContainText('Posez la main sur les autres cordes')
  await expect(verdict.locator('.verdict-geste')).toBeInViewport({ ratio: 1 })
  // Pas d'aiguille : elle montrerait une note que personne n'a jouée.
  await expect(verdict.locator('.cadran-aiguille')).toHaveCount(0)
  await expect(verdict).toContainText('Stop !', { timeout: 8000 })
  const gestes = await page.evaluate(() => (window as unknown as { gestes: string[] }).gestes)
  expect(gestes.filter((g) => /(?<![Dd]é)[Tt]endez/.test(g))).toEqual([])
})

test('le doute ne coche ni ne décoche : la corde 5 reste accordée quand la 3 sonne avec elle (#131)', async ({ page }) => {
  await ouvrir(page, [{ midi: 45, debut: 1, duree: 2 }, { midi: 48, debut: 4, duree: 2.5 }, { midi: 55, debut: 4, duree: 2.5 }])
  await page.getByRole('button', { name: /^Corde 5,/ }).click()
  const cochee = page.getByRole('button', { name: /^Corde 5,.*accordée$/ })
  await expect(cochee).toBeVisible({ timeout: 8000 })
  await expect(page.getByTestId('verdict')).toContainText('Deux sons ?', { timeout: 8000 })
  await page.waitForTimeout(1200)
  await expect(cochee).toBeVisible()
})

/** Garde, dans l'ordre et sans répétition, tout ce que le verdict a affiché : « ce que l'oreille dit | le titre ». */
async function suivreLeVerdict(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { suite: string[] }
    w.suite = []
    const lire = () => {
      const mot = (c: string) => document.querySelector(c)?.textContent ?? ''
      const vu = `${mot('.verdict-oreille')} | ${mot('.verdict-titre')}`
      if (w.suite.at(-1) !== vu) w.suite.push(vu)
    }
    lire()
    new MutationObserver(lire).observe(document.querySelector('[data-testid=verdict]')!, { subtree: true, childList: true, characterData: true })
  })
  return () => page.evaluate(() => (window as unknown as { suite: string[] }).suite)
}

test('deux cordes, un silence, puis une seule : le vieux doute ne revient pas, et rien n’est pris pour du bruit (#131, #133)', async ({ page }) => {
  await ouvrir(page, [{ midi: 48, debut: 1.5, duree: 1.5 }, { midi: 55, debut: 1.5, duree: 1.5 }, { midi: 44, debut: 5, duree: 1.5 }])
  await page.getByRole('button', { name: /^Corde 5,/ }).click()
  const suite = await suivreLeVerdict(page)
  await expect(page.locator('.verdict-titre')).toHaveText('Trop grave', { timeout: 10_000 })
  await expect(page.locator('.cadran.fige')).toBeVisible()
  // À l'attaque, le doute demande deux trames : selon l'instant de l'analyse, « Une autre corde ? » passe
  // parfois avant lui, une fois. Sa consigne est sans danger (la main d'abord) ; tout le reste est exact.
  const vus = await suite()
  if (vus[1] === 'J’entends une note | Une autre corde ?') vus.splice(1, 1)
  expect(vus).toEqual([
    'J’écoute | Pincez la corde 5',
    'J’entends une note | Deux sons ?',
    'Dernière mesure : repincez | Deux sons ?',
    'J’entends une note | Trop grave',
    'Dernière mesure : repincez | Trop grave',
  ])
})

test('« Écouter la note juste » : l’écran dit que le micro attend, pas de repincer ; puis il n’a rien gardé d’avant (#131, #133)', async ({ page }) => {
  await ouvrir(page, [{ midi: 48, debut: 1.5, duree: 2 }, { midi: 55, debut: 1.5, duree: 2 }, { midi: 44, debut: 3.7, duree: 9 }])
  await page.getByRole('button', { name: /^Corde 5,/ }).click()
  const oreille = page.getByTestId('oreille')
  await expect(page.getByTestId('verdict')).toContainText('Deux sons ?', { timeout: 8000 })
  await page.getByRole('button', { name: 'Écouter la note juste' }).click()
  await expect(oreille).toHaveText('Écoutez : le micro attend')
  const suite = await suivreLeVerdict(page)
  await expect(page.locator('.verdict-titre')).toHaveText('Trop grave', { timeout: 8000 })
  expect(await suite()).toEqual(['Écoutez : le micro attend | Deux sons ?', 'J’entends une note | Trop grave'])
})

test('la corde s’éteint dans un ronflement : le bon verdict reste, sans finir en « Deux sons ? » (#131)', async ({ page }) => {
  // 100 Hz, le double du secteur, trop faible pour s'entendre seul.
  await ouvrir(page, [{ midi: 43.35, volume: 0.02 }, { midi: 63.3, debut: 1.5, duree: 5, extinction: 0.7 }])
  await page.getByRole('button', { name: /^Corde 1,/ }).click()
  const suite = await suivreLeVerdict(page)
  await expect(page.locator('.verdict-titre')).toHaveText('Trop grave', { timeout: 8000 })
  await expect(page.locator('.cadran.fige')).toBeVisible({ timeout: 8000 })
  expect((await suite()).filter((v) => v.includes('Deux sons'))).toEqual([])
  await expect(page.locator('.verdict-titre')).toHaveText('Trop grave')
})

test('très bas : le progrès se dit, la condition reste, et la corde juste n’est pas décochée sur un doute (règle 4)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await ouvrir(page, [{ midi: 45, debut: 1, duree: 1.5 }, { midi: 34.6, debut: 4, duree: 1.5 }, { midi: 35.4, debut: 7, duree: 1.5 }])
  await page.getByRole('button', { name: /^Corde 5,/ }).click()
  const cochee = page.getByRole('button', { name: /^Corde 5,.*accordée$/ })
  await expect(cochee).toBeVisible({ timeout: 8000 })
  const geste = page.getByTestId('verdict').locator('.verdict-geste')
  // De juste à dix demi-tons plus bas : la corde a lâché, ou c'en est une autre. On ne fait pas tendre là-dessus (lot 52).
  await expect(geste).toHaveText(/^La note a beaucoup changé.*Ne tournez rien/, { timeout: 8000 })
  await expect(geste).toHaveText(/^Ça monte\. Posez la main sur les autres cordes.*Si c'est bien elle, seule/, { timeout: 8000 })
  await expect(page.locator('.cadran.fige')).toBeVisible()
  // La phrase s'est allongée : sa fin, qui dit d'arrêter, est à l'écran.
  await expect(geste).toBeInViewport({ ratio: 1 })
  await expect(cochee).toBeVisible()
})

test('une autre corde pincée par erreur, une note qui glisse, un changement de corde : le progrès ne s’y trompe pas (#132)', async ({ page }) => {
  await ouvrir(page, [
    { midi: 43.8, debut: 1, duree: 1.5 },
    { midi: 50, debut: 4, duree: 1.5 }, // la 4, par erreur
    { midi: 44, debut: 7, duree: 1.8, glisseVers: 43.86 }, // 20 centièmes de mieux au départ, 6 à la fin
    { midi: 48.6, debut: 13, duree: 1.5 }, // sur la 4
  ])
  await page.getByRole('button', { name: /^Corde 5,/ }).click()
  const verdict = page.getByTestId('verdict')
  const geste = verdict.locator('.verdict-geste')
  await expect(verdict).toContainText('Stop !', { timeout: 8000 })
  await expect(geste).toContainText('Ça monte, vous approchez', { timeout: 8000 })
  await expect(page.locator('.cadran.fige')).toBeVisible()
  await expect(geste).toContainText('Ça monte, vous approchez')
  await page.getByRole('button', { name: /^Corde 4,/ }).click()
  // Première mesure de la 4 : rien à comparer avec la 5.
  await expect(verdict).toContainText('Trop grave', { timeout: 8000 })
  await expect(geste).toHaveText(/^Encore loin/)
  await expect(page.locator('.cadran.fige')).toBeVisible()
  await expect(geste).toHaveText(/^Encore loin/)
})

test('loin de la note, d’un pincement à l’autre : « ça monte », puis « ça descend » (#132)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await fauxMicro(page, [{ midi: 43.7, debut: 1, duree: 1.5 }, { midi: 43.9, debut: 4, duree: 1.5 }, { midi: 43.6, debut: 7, duree: 1.5 }])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await page.getByRole('button', { name: /^Corde 5,/ }).click()
  const geste = page.getByTestId('verdict').locator('.verdict-geste')
  // Une fois le son éteint, plus rien ne bouge : la mesure se fait une fois, sans compter sur la phrase suivante.
  const toutEntier = async () => {
    await expect(page.locator('.cadran.fige')).toBeVisible()
    const boite = (await geste.boundingBox())!
    expect(boite.y).toBeGreaterThanOrEqual(0)
    expect(boite.y + boite.height).toBeLessThanOrEqual(640)
  }
  await expect(geste).toContainText('l\'écran dit si ça monte', { timeout: 8000 })
  await toutEntier()
  await expect(geste).toContainText('Ça monte, vous approchez de la note', { timeout: 8000 })
  await toutEntier()
  // Le son s'est tu : la phrase reste, elle n'est pas remise en cause par le silence.
  await expect(page.locator('.cadran.fige')).toBeVisible()
  await expect(geste).toContainText('Ça monte')
  await expect(geste).toContainText('Ça descend, vous vous éloignez de la note', { timeout: 8000 })
  await toutEntier()
})

test('note, silence, bruit : un mot près du verdict dit à chaque fois ce que le micro entend (#133)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await fauxMicro(page, [{ midi: 44.4, debut: 1.5, duree: 2 }, { midi: 0, souffle: true, debut: 6, duree: 3 }])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await page.getByRole('button', { name: /^Corde 5,/ }).click()
  const oreille = page.getByTestId('oreille')
  const titre = page.locator('.verdict-titre')
  await expect(oreille).toHaveText('J’écoute')
  for (const mot of ['J’entends une note', 'Dernière mesure : repincez', 'Un son sans note : repincez', 'Dernière mesure : repincez']) {
    await expect(oreille).toHaveText(mot, { timeout: 8000 })
    await expect(oreille).toBeInViewport({ ratio: 1 })
    await expect(titre).toHaveText('Trop grave')
    await expect(titre).toBeInViewport({ ratio: 1 })
  }
  await expect(oreille).toHaveAttribute('aria-live', 'off')
})
