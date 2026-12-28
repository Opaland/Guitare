import { expect, test, vraieGuitare } from './banc'
import { choisirLesGommettes } from './gommettes'
import { ecouterLesNotes } from './oreilles'

/** Lot 34 (#108, #109) : quatre promesses sans test, et les détails du piano de la famille. */

test('le manifeste est annoncé par la page : sans lui, l’application ne s’installe pas (#108)', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', './manifest.webmanifest')
})

test('une touche de l’écran se joue aussi au clavier d’ordinateur (#108)', async ({ page }) => {
  const { departs } = await ecouterLesNotes(page)
  await page.goto('./#/jouer')
  await page.getByRole('group', { name: 'Le clavier à l\'écran' }).getByRole('button').first().press('Enter')
  await expect.poll(departs).toBe(1)
})

for (const route of ['jouer', 'morceaux/coucou']) {
  test(`${route} : le bouton Retour fait au moins 48 px dans les deux sens (#108)`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await page.goto(`./#/${route}`)
    const boite = (await page.getByRole('link', { name: 'Retour' }).boundingBox())!
    expect(boite.width).toBeGreaterThanOrEqual(48)
    expect(boite.height).toBeGreaterThanOrEqual(48)
  })
}

test('l’instrument de l’enfant ne porte que des noms de notes, rien à lire (#108)', async ({ page }) => {
  await page.goto('./#/jouer')
  await page.locator('h1').waitFor()
  const lu = await page.locator('main > :not(header):not(.pour-le-parent)').allInnerTexts()
  const mots = lu.join(' ').split(/\s+/).filter(Boolean)
  expect(mots.length).toBeGreaterThan(0)
  expect(mots.filter((m) => !['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si'].includes(m))).toEqual([])
})

for (const [reglage, mot] of [['piano', 'dessins du piano'], ['gommettes', 'gommettes']] as const) {
  test(`l’accueil annonce « ${mot} » quand l’écran montre ${reglage === 'piano' ? 'le piano' : 'les gommettes'} (#109)`, async ({ page }) => {
    if (reglage === 'gommettes') await choisirLesGommettes({ page })
    await page.goto('./')
    await expect(page.getByRole('link', { name: /Coin des parents/ })).toContainText(`Séances, ${mot}, conseils`)
  })
}

test('un choix de repères que l’appareil refuse de garder est dit (#109)', async ({ page }) => {
  await vraieGuitare(page)
  await page.addInitScript(() => {
    const vrai = Storage.prototype.setItem
    Storage.prototype.setItem = function (cle: string, valeur: string) {
      if (cle === 'doremi.reperes') throw new DOMException('plein', 'QuotaExceededError')
      vrai.call(this, cle, valeur)
    }
  })
  await page.goto('./#/parents/gommettes')
  await expect(page.getByTestId('reperes-non-gardes')).toHaveCount(0)
  await page.getByRole('radio', { name: 'Sept gommettes' }).check()
  await expect(page.getByTestId('reperes-non-gardes')).toContainText('jusqu’à la fermeture')
})

for (const largeur of [320, 360, 1280]) {
  test(`à ${largeur} px, les onze repères ne laissent pas une touche seule sur sa ligne (#109)`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 800 })
    await page.goto('./#/parents/gommettes')
    const touches = page.getByRole('list', { name: 'Les touches blanches du piano' }).locator('li')
    await expect(touches).toHaveCount(11)
    const rangees = await touches.evaluateAll((l) => {
      const par = new Map<number, number>()
      for (const e of l) par.set((e as HTMLElement).offsetTop, (par.get((e as HTMLElement).offsetTop) ?? 0) + 1)
      return [...par.values()]
    })
    expect(rangees).toEqual([6, 5])
  })
}

test('« Il était une bergère » dit au parent quel est le Do aigu à l’écran (#109)', async ({ page }) => {
  await page.goto('./#/morceaux/il-etait-une-bergere')
  await expect(page.locator('main')).toContainText('À l’écran, le Do aigu est le rond rose.')
})

test('un choix bien gardé ne dit rien ; des couleurs refusées sont dites (#109)', async ({ page }) => {
  await page.goto('./#/parents/gommettes')
  await page.getByRole('radio', { name: 'Sept gommettes' }).check()
  await expect(page.getByTestId('reperes-non-gardes')).toHaveCount(0)
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('plein', 'QuotaExceededError')
    }
  })
  await page.locator('summary', { hasText: 'Mon piano a déjà ses couleurs' }).click()
  await page.getByRole('button', { name: /^Do.*orange/ }).click()
  await expect(page.getByTestId('reperes-non-gardes')).toBeVisible()
})

test('ni aux gommettes, ni sur un morceau sans Do aigu, on ne parle du rond rose (#109)', async ({ page }) => {
  await page.goto('./#/morceaux/coucou')
  await page.locator('#t-parent').waitFor()
  await expect(page.locator('main')).not.toContainText('le Do aigu est le rond')
  await choisirLesGommettes({ page })
  await page.evaluate(() => localStorage.setItem('doremi.reperes', 'gommettes'))
  await page.goto('./#/morceaux/il-etait-une-bergere')
  await page.reload()
  await page.locator('#t-parent').waitFor()
  await expect(page.locator('main')).not.toContainText('le Do aigu est le rond')
})

for (const [largeur, texte] of [[320, 100], [360, 150], [320, 200]] as const) {
  test(`à ${largeur} px et texte à ${texte} %, aucun nom de couleur n’est coupé au milieu (#109)`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 800 })
    await page.goto('./#/parents/gommettes')
    await page.addStyleTag({ content: `html { font-size: ${texte}% !important; }` })
    // Un mot dont les lettres tiennent sur deux lignes est coupé au milieu.
    const coupes = await page.getByRole('list', { name: 'Les touches blanches du piano' }).locator('small').evaluateAll((l) =>
      l.flatMap((e) => {
        const texte = e.firstChild!
        let debut = 0
        return (texte.textContent ?? '').split(' ').filter((mot) => {
          const r = document.createRange()
          r.setStart(texte, debut)
          r.setEnd(texte, debut + mot.length)
          debut += mot.length + 1
          return r.getClientRects().length > 1
        })
      }),
    )
    expect(coupes).toEqual([])
  })
}
