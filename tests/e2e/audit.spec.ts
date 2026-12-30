import type { Page } from '@playwright/test'
import { expect, test, vraieGuitare } from './banc'
import { fauxMicro } from './faux-micro'
import { cacher, ecouterLesNotes } from './oreilles'
import { appuyerSurLesTouches, decalees, SEPT_TOUCHES } from './touches'

/** Audit de l'application entière (27/12/2026) : des défauts nés de la combinaison des lots. */

const refuserEcriture = (page: Page) =>
  page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('plein', 'QuotaExceededError')
    }
  })

test('stockage interdit par le navigateur : l’application s’ouvre et se joue quand même', async ({ page }) => {
  await page.addInitScript(() => {
    for (const nom of ['localStorage', 'sessionStorage']) {
      Object.defineProperty(window, nom, { get() { throw new DOMException('interdit', 'SecurityError') } })
    }
  })
  await page.goto('./')
  await expect(page.getByRole('heading', { level: 1, name: 'Do Ré Mi Couleurs' })).toBeVisible()
  for (const [route, titre] of [['morceaux/coucou', 'Coucou !'], ['parents', 'Coin des parents'], ['guitare', 'La guitare-jouet'], ['accords', 'Accords magiques'], ['piano', 'Vérifier le piano']]) {
    await page.goto(`./#/${route}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre!)
  }
  // Sans stockage, la guitare est jouet ; « c’est une vraie » tient le temps de la page, et l’écran le dit.
  await page.goto('./#/guitare')
  await page.locator('summary', { hasText: 'Un doute' }).click()
  await page.getByRole('button', { name: 'C\'est une vraie guitare : je veux l\'accorder' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Accorder la guitare')
  await expect(page.getByRole('alert')).toContainText('il faudra le redire à la prochaine ouverture')
  await page.goto('./#/morceaux/coucou')
  for (let i = 0; i < 7; i++) await page.locator('.touche.en-avant').click()
  await expect(page.getByTestId('bravo')).toBeVisible()
})

test('« Écouter » se tait quand on passe à une autre application', async ({ page }) => {
  const { coupures } = await ecouterLesNotes(page)
  await page.goto('./#/morceaux/a-la-claire-fontaine')
  await page.getByRole('button', { name: 'Écouter' }).click()
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible()
  await page.waitForTimeout(600)
  const avant = await coupures()
  await cacher(page, true)
  await expect(page.getByRole('button', { name: 'Écouter' })).toBeVisible()
  // Quarante notes étaient programmées d'avance, trois partiels chacune : toutes coupées.
  expect(await coupures() - avant).toBeGreaterThanOrEqual(30)
})

test('contrôle du clavier : une notification en route ne fait perdre ni les touches faites, ni le bilan', async ({ page }) => {
  await fauxMicro(page, [])
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await appuyerSurLesTouches(page, SEPT_TOUCHES.slice(0, 3))
  await expect(page.getByTestId('consigne')).toContainText('Appuyez sur le Fa', { timeout: 10_000 })
  await cacher(page, true)
  await cacher(page, false)
  await expect(page.getByRole('heading', { name: 'Encore 4 touches : on reprend où vous en étiez' })).toBeVisible()
  await page.getByRole('button', { name: 'Reprendre le contrôle' }).click()
  await expect(page.getByTestId('consigne')).toContainText('Appuyez sur le Fa')
})

test('contrôle terminé : le bilan reste à l’écran après un aller-retour, et « Recommencer » repart de zéro', async ({ page }) => {
  await fauxMicro(page, [])
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await appuyerSurLesTouches(page)
  const bilan = page.getByTestId('bilan')
  await expect(bilan).toBeVisible({ timeout: 20_000 })
  const titre = await bilan.getByRole('heading').innerText()
  await cacher(page, true)
  await cacher(page, false)
  await expect(bilan.getByRole('heading')).toHaveText(titre)
  await bilan.getByRole('button', { name: 'Recommencer' }).click()
  await expect(page.getByRole('heading', { name: 'Sept touches, une minute' })).toBeVisible()
})

test('nouveau contrôle : l’ancien accord sur le clavier est oublié, même si le clavier est encore décalé et la guitare un jouet', async ({ page }) => {
  await fauxMicro(page, [])
  await page.goto('./')
  await page.evaluate(() => { localStorage.setItem('doremi.la', '450'); localStorage.setItem('doremi.guitare', 'jouet') })
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await appuyerSurLesTouches(page, decalees(-0.3))
  await expect(page.getByTestId('bilan')).toContainText('un peu trop bas partout', { timeout: 20_000 })
  expect(await page.evaluate(() => localStorage.getItem('doremi.la'))).toBeNull()
})

test('mémoire refusée : la guitare s’accorde quand même sur le clavier, et l’écran dit que ce ne sera pas gardé', async ({ page }) => {
  await vraieGuitare(page)
  await refuserEcriture(page)
  await fauxMicro(page, [])
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await appuyerSurLesTouches(page, decalees(0.3))
  await page.getByRole('button', { name: 'Accorder la guitare sur ce clavier' }).click({ timeout: 20_000 })
  await expect(page.getByRole('alert')).toContainText('refuse de garder ce réglage')
  await page.getByRole('link', { name: 'C\'est noté : accorder la guitare' }).click()
  await expect(page.getByText(/qui sonne un peu plus haut que la normale/)).toBeVisible()
})

test('mémoire refusée : le clavier appris sert jusqu’à la fermeture, et l’écran le dit', async ({ page }) => {
  await refuserEcriture(page)
  // Sept touches un demi-ton trop haut : « Transpose », donc à apprendre.
  await fauxMicro(page, [])
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await appuyerSurLesTouches(page, decalees(1))
  const bilan = page.getByTestId('bilan')
  await bilan.getByRole('button', { name: /^Apprendre ce clavier/ }).click()
  await expect(bilan.getByRole('alert')).toContainText('il faudra refaire le contrôle à la prochaine ouverture')
  await page.getByRole('link', { name: 'Voir les morceaux' }).click()
  await page.goto('./#/morceaux/coucou')
  await expect(page.getByTestId('clavier-appris')).toBeVisible()
})

test('mémoire refusée : la guitare-jouet reste un jouet sur les écrans suivants', async ({ page }) => {
  await vraieGuitare(page)
  await refuserEcriture(page)
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'C\'est une guitare-jouet : ne plus l\'accorder' }).click()
  await page.goto('./#/morceaux/petit-train')
  await expect(page.getByTestId('guitare-jouet')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Jouer sur la vraie guitare' })).toHaveCount(0)
})

test('guitare-jouet : ni le titre de l’écran, ni le conseil du morceau ne parlent d’une vraie guitare', async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() => localStorage.setItem('doremi.guitare', 'jouet'))
  await page.goto('./#/guitare')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('La guitare-jouet')
  await page.goto('./#/morceaux/grosse-voix-petite-voix')
  await expect(page.getByText('Il les touche sur l’écran')).toBeVisible()
  await expect(page.getByText(/sur ses genoux/)).toHaveCount(0)
})

test('les cordes à l’écran répondent au clavier d’ordinateur, une seule fois par appui', async ({ page }) => {
  const { departs } = await ecouterLesNotes(page)
  await page.goto('./#/morceaux/petit-train')
  const faites = page.locator('.ronde-faite')
  await page.locator('.fil.en-avant').focus()
  await page.keyboard.press('Enter')
  await expect(faites).toHaveCount(1)
  // Une note = trois partiels : la corde n'a sonné qu'une fois.
  expect(await departs()).toBe(1)
  // Au doigt aussi : un appui, une note (le clic qui suit l'appui ne compte pas).
  await page.locator('.fil.en-avant').click()
  await expect(faites).toHaveCount(2)
  expect(await departs()).toBe(2)
})

test('quitter l’accordeur coupe « Écouter la note juste » et met tout le son en pause (règle 5)', async ({ page }) => {
  await vraieGuitare(page)
  await page.addInitScript(() => {
    const w = window as unknown as { contextes: AudioContext[] }
    w.contextes = []
    const Vrai = window.AudioContext
    window.AudioContext = class extends Vrai {
      constructor(o?: AudioContextOptions) {
        super(o)
        w.contextes.push(this)
      }
    }
  })
  await fauxMicro(page, [{ midi: 45, debut: 60 }])
  const { coupures } = await ecouterLesNotes(page)
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await page.getByRole('button', { name: 'Écouter la note juste' }).click()
  const avant = await coupures()
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect.poll(async () => (await coupures()) - avant).toBeGreaterThanOrEqual(1)
  // Le contexte du faux micro est l'instrument simulé : ce n'est pas l'application qui le tient.
  const enMarche = () => page.evaluate(() => {
    const w = window as unknown as { contextes: AudioContext[]; fauxContexte?: AudioContext }
    return w.contextes.filter((c) => c !== w.fauxContexte && c.state === 'running').length
  })
  await expect.poll(enMarche).toBe(0)
  // Et le son revient dès qu'on rejoue.
  await page.goto('./#/jouer')
  await page.getByRole('group', { name: 'Le clavier à l\'écran' }).getByRole('button').first().click()
  await expect.poll(enMarche).toBe(1)
})

test('guitare accordée sur le clavier : le Do sonne pareil dans les morceaux, le jeu libre et l’écho', async ({ page }) => {
  const { notes } = await ecouterLesNotes(page)
  await page.goto('./')
  await page.evaluate(() => localStorage.setItem('doremi.la', '450'))
  const dos: number[] = []
  for (const route of ['morceaux/au-clair-de-la-lune', 'jouer', 'oreille/echo']) {
    await page.goto(`./#/${route}`)
    await page.getByRole('group', { name: 'Le clavier à l\'écran' }).getByRole('button', { name: /^Do/ }).first().click()
    dos.push((await notes()).at(-1)!.hz)
  }
  for (const hz of dos) expect(hz).toBeCloseTo((261.6256 * 450) / 440, 1)
})

test('clavier très aigu appris : sa touche Fa fait avancer le morceau', async ({ page }) => {
  // Une gamme de Do deux octaves au-dessus : le Fa sonne à 1 430 Hz, là où l'écoute avait un trou.
  const hz = [1072, 1203, 1350, 1430, 1605, 1802, 1978]
  const midi = (f: number) => 69 + 12 * Math.log2(f / 440)
  // Ode à la joie : Mi Mi Fa.
  await fauxMicro(page, [2, 2, 3].map((t, i) => ({ midi: midi(hz[t]!), debut: 0.6 + i * 1.2, duree: 0.6 })))
  await page.goto('./')
  await page.evaluate((h) => localStorage.setItem('doremi.clavier', JSON.stringify({ hz: h })), hz)
  await page.goto('./#/morceaux/ode-a-la-joie')
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect(page.locator('.ronde-faite')).toHaveCount(3, { timeout: 10_000 })
})

test('contrôle du clavier : changer d’onglet repart de zéro', async ({ page }) => {
  await fauxMicro(page, [])
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await appuyerSurLesTouches(page, SEPT_TOUCHES.slice(0, 2))
  await expect(page.getByTestId('consigne')).toContainText('Appuyez sur le Mi', { timeout: 10_000 })
  await page.getByRole('link', { name: 'Quelle note je joue ?' }).click()
  await page.getByRole('link', { name: 'Contrôler le clavier' }).click()
  await expect(page.getByTestId('consigne')).toContainText('Appuyez sur le Do')
})
