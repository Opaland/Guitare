import type { Page } from '@playwright/test'
import { expect, test } from './banc'
import { etatDuFauxMicro, fauxMicro, microRefuse, type NoteJouee } from './faux-micro'

async function ouvrir(page: Page, notes: NoteJouee[]) {
  await fauxMicro(page, notes)
  await page.goto('./')
  await page.getByRole('link', { name: /Accorder la guitare/ }).click()
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
}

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
  await expect(page.getByRole('heading', { level: 1, name: 'Do Ré Mi Couleurs' })).toBeVisible()
  expect(await etatDuFauxMicro(page)).toBe('ended')
})

test('quitter l’écran pendant que le micro démarre : il est rendu dès qu’il arrive', async ({ page }) => {
  await fauxMicro(page, [{ midi: 45 }], 800)
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Do Ré Mi Couleurs' })).toBeVisible()
  // Le micro répond après le départ : la piste doit être coupée aussitôt, pas laissée ouverte.
  await page.waitForFunction(() => 'fauxFlux' in window)
  await expect.poll(() => etatDuFauxMicro(page), { timeout: 2000 }).toBe('ended')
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
  // Le temps du contexte audio est gelé tant que `window.gele` est vrai : il se dit en marche, mais n'avance pas.
  await page.addInitScript(() => {
    const vrai = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime')!
    ;(window as unknown as { gele: boolean }).gele = true
    Object.defineProperty(BaseAudioContext.prototype, 'currentTime', {
      configurable: true,
      get(this: BaseAudioContext) {
        return (window as unknown as { gele: boolean }).gele ? 0 : (vrai.get!.call(this) as number)
      },
    })
  })
  await ouvrir(page, [{ midi: 45 }])
  const alerte = page.getByRole('alert')
  await expect(alerte).toContainText('Le micro est ouvert, mais rien n’arrive', { timeout: 8000 })
  expect(await etatDuFauxMicro(page)).toBe('ended')
  await page.evaluate(() => ((window as unknown as { gele: boolean }).gele = false))
  await alerte.getByRole('button', { name: 'Réessayer' }).click()
  await page.getByRole('button', { name: /^Corde 5, La/ }).click()
  await expect(page.getByTestId('verdict')).toContainText('Juste !')
})

test('écouter, revenir, écouter encore : le micro redémarre dans la même page', async ({ page }) => {
  await ouvrir(page, [{ midi: 45 }])
  await page.getByRole('button', { name: /^Corde 5, La/ }).click()
  await expect(page.getByTestId('verdict')).toContainText('Juste !')
  for (const tour of [2, 3]) {
    await page.getByRole('link', { name: 'Retour' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Do Ré Mi Couleurs' })).toBeVisible()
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
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('micro refusé : l’aide vaut aussi pour l’application installée (sans barre d’adresse)', async ({ page }) => {
  await microRefuse(page)
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await expect(page.getByRole('alert')).toContainText('Réglages du téléphone')
})

test('pincer la corde voisine ne décoche pas la corde qui était juste', async ({ page }) => {
  // Mi grave juste 2 s, puis on pince la corde de La sans l'avoir choisie.
  await ouvrir(page, [{ midi: 40, duree: 2 }, { midi: 45, debut: 2.6 }])
  await expect(page.getByRole('button', { name: /^Corde 6, Mi.*accordée$/ })).toBeVisible()
  await expect(page.getByTestId('verdict')).toContainText('Ou bien vous pincez la corde 5')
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
