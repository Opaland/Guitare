import type { Page } from '@playwright/test'
import { deplier, expect, test, vraieGuitare } from './banc'
import { cacher, ecouterLesNotes } from './oreilles'

/** Lot 45 : l'écho muet pendant le modèle (#142), la fin de séance à l'écran (#143), la tuile des accords (#146). */

const clavier = (page: Page) => page.getByRole('group', { name: 'Le clavier à l\'écran' })
const tour = (page: Page) => page.getByTestId('echo').locator('.tour')
/** L'heure est tenue par le test : le modèle dure moins d'une seconde, une machine lente le manquerait. */
async function tenirLHeure(page: Page) {
  await page.clock.install({ time: new Date('2027-01-10T10:00:00') })
  await page.goto('./#/oreille/echo')
  await page.getByTestId('echo').waitFor()
  await page.clock.pauseAt(new Date('2027-01-10T10:05:00'))
}
/** Le modèle se joue jusqu'au bout : c'est à l'enfant. */
async function laisserJouer(page: Page) {
  await page.clock.runFor(8000)
  await expect(tour(page)).toHaveAttribute('data-tour', 'enfant')
}

/** Ce qui se voit d'une touche (le Ré n'est jamais montré) : le trait de son bord, la pâleur et la largeur de son dessin. */
const aspect = (page: Page, touche = clavier(page).getByRole('button', { name: /^Ré,/ })) =>
  touche.evaluate((t) => ({
    bord: getComputedStyle(t).borderBottomStyle,
    opacite: Number(getComputedStyle(t.querySelector('.gommette')!).opacity),
    dessin: Math.round(t.querySelector('.gommette')!.getBoundingClientRect().width),
    muette: t.getAttribute('aria-disabled'),
  }))
const places = (page: Page) => page.locator('.jeu-oreille button').evaluateAll((l) => l.map((b) => {
  const r = b.getBoundingClientRect()
  return [r.x, r.y, r.width, r.height].map(Math.round)
}))

test('l’écho : pendant le modèle, les touches sont muettes et en attente ; elles reviennent à son tour, après une réécoute ou un départ (#142)', async ({ page }) => {
  const { notes } = await ecouterLesNotes(page)
  await page.setViewportSize({ width: 360, height: 640 })
  await tenirLHeure(page)
  const re = clavier(page).getByRole('button', { name: /^Ré,/ })
  const libre = await aspect(page)
  expect(libre).toMatchObject({ bord: 'solid', opacite: 1, muette: null })
  const avant = await places(page)
  await page.getByRole('button', { name: 'Commencer : écouter' }).click()

  const enAttente = async () => {
    await expect(tour(page)).toHaveAttribute('data-tour', 'ecran')
    const vu = await aspect(page)
    expect(vu).toMatchObject({ bord: 'dashed', muette: 'true' })
    // Une différence de forme, qui se voit aussi quand on confond les couleurs.
    expect(vu.dessin).toBeLessThan(libre.dessin * 0.8)
    expect(vu.opacite).toBeLessThan(0.6)
    expect(await places(page)).toEqual(avant)
    await re.click({ force: true })
    await re.click({ force: true })
  }
  const aLui = async () => {
    await laisserJouer(page)
    expect(await aspect(page)).toEqual(libre)
    expect(await places(page)).toEqual(avant)
  }
  await enAttente()
  // La touche que l'écran montre, elle, garde son bord et son dessin entiers.
  await page.clock.runFor(400)
  const montree = clavier(page).locator('button.en-avant')
  await expect(montree).toHaveCount(1)
  expect(await aspect(page, montree)).toMatchObject({ bord: 'solid', opacite: 1 })
  await aLui()
  // Une seule note : celle du modèle.
  expect(await notes()).toHaveLength(1)

  await page.getByRole('button', { name: 'Réécouter' }).click()
  await enAttente()
  await aLui()
  expect(await notes()).toHaveLength(2)

  // Derrière une autre application au milieu du modèle, puis de retour : les touches sonnent.
  await page.getByRole('button', { name: 'Réécouter' }).click()
  await cacher(page, true)
  await cacher(page, false)
  await expect.poll(() => aspect(page)).toEqual(libre)
  const combien = (await notes()).length
  await re.click()
  expect(await notes()).toHaveLength(combien + 1)

  // Quitté au milieu du modèle, puis rouvert.
  await page.getByRole('button', { name: 'Commencer : écouter' }).click()
  await page.getByRole('link', { name: /L'ours/ }).click()
  await page.getByRole('link', { name: /L'écho/ }).click()
  await expect.poll(() => aspect(page)).toEqual(libre)
})

test('l’écho : après une suite raccourcie et réussie, la suivante n’est pas plus longue (#142)', async ({ page }) => {
  await tenirLHeure(page)
  const reponse = page.getByTestId('reponse')
  const suite = async () => {
    await laisserJouer(page)
    return [...(await reponse.innerText()).matchAll(/(Do|Mi|Sol) \(/g)].map((m) => m[1]!)
  }
  const jouer = async (noms: string[], etoiles: string) => {
    for (const n of noms) await clavier(page).getByRole('button', { name: new RegExp(`^${n},`) }).click()
    await expect(page.getByTestId('etoiles')).toHaveAccessibleName(etoiles)
    await expect(tour(page)).toHaveAttribute('data-tour', 'ecran')
  }
  await page.getByRole('button', { name: 'Commencer : écouter' }).click()
  await jouer(await suite(), '1 étoile')
  expect(await suite()).toHaveLength(2)
  // Deux erreurs : le Ré n'est jamais dans la suite.
  for (let i = 0; i < 2; i++) {
    await clavier(page).getByRole('button', { name: /^Ré,/ }).click()
    await expect(tour(page)).toHaveAttribute('data-tour', 'ecran')
    await suite()
  }
  // Raccourcie à une note, réussie : encore une note, trois fois du premier coup, puis deux.
  for (const etoiles of ['2 étoiles', '3 étoiles', '4 étoiles', '5 étoiles']) {
    const s = await suite()
    expect(s, etoiles).toHaveLength(1)
    await jouer(s, etoiles)
  }
  expect(await suite()).toHaveLength(2)
})

test('l’écho : retoucher la note gagnante aussitôt ne compte pas deux fois et ne lance qu’une suite (#142)', async ({ page }) => {
  const { notes } = await ecouterLesNotes(page)
  await tenirLHeure(page)
  await page.getByRole('button', { name: 'Commencer : écouter' }).click()
  await laisserJouer(page)
  const [, nom] = /(Do|Mi|Sol) \(/.exec(await page.getByTestId('reponse').innerText())!
  const touche = clavier(page).getByRole('button', { name: new RegExp(`^${nom},`) })
  await touche.click()
  await expect(tour(page)).toHaveAttribute('data-tour', 'ecran')
  await touche.click({ force: true })
  await page.clock.runFor(200)
  await touche.click({ force: true })
  await expect(page.getByTestId('etoiles')).toHaveAccessibleName('1 étoile')
  await laisserJouer(page)
  await expect(page.getByTestId('etoiles')).toHaveAccessibleName('1 étoile')
  // Le modèle, sa note, les trois de la fanfare, puis une seule suite de deux.
  expect(await notes()).toHaveLength(1 + 1 + 3 + 2)
})

test('l’écho : mis en veille pendant la suite raccourcie, il reprend à la longueur raccourcie (#142)', async ({ page }) => {
  await tenirLHeure(page)
  const suite = async () => {
    await laisserJouer(page)
    return [...(await page.getByTestId('reponse').innerText()).matchAll(/(Do|Mi|Sol) \(/g)].map((m) => m[1]!)
  }
  await page.getByRole('button', { name: 'Commencer : écouter' }).click()
  // 1, 2, 2 : la quatrième suite a trois notes.
  for (const longueur of [1, 2, 2]) {
    const s = await suite()
    expect(s).toHaveLength(longueur)
    for (const n of s) await clavier(page).getByRole('button', { name: new RegExp(`^${n},`) }).click()
    await expect(tour(page)).toHaveAttribute('data-tour', 'ecran')
  }
  expect(await suite()).toHaveLength(3)
  for (let i = 0; i < 2; i++) {
    await laisserJouer(page)
    await clavier(page).getByRole('button', { name: /^Ré,/ }).click()
    await expect(tour(page)).toHaveAttribute('data-tour', 'ecran')
  }
  await cacher(page, true)
  await cacher(page, false)
  await page.getByRole('button', { name: 'Commencer : écouter' }).click()
  expect(await suite()).toHaveLength(2)
})

test('l’écho : la phrase au parent dit la couleur double avec son dessin (#144)', async ({ page }) => {
  // Le tirage tombe toujours sur la dernière des trois touches : Sol.
  await page.addInitScript(() => void (Math.random = () => 0.99))
  await tenirLHeure(page)
  await page.getByRole('button', { name: 'Commencer : écouter' }).click()
  await expect(page.getByTestId('reponse')).toHaveText('Écoutez : Sol (rond vert).')
  await laisserJouer(page)
  await expect(page.getByTestId('reponse')).toHaveText('À lui de rejouer : Sol (rond vert).')
})

const fini = (page: Page) => page.getByRole('button', { name: 'C\'est fait pour aujourd\'hui' })
/** Entier à l'écran, au-dessus de la barre, sans que le parent ait fait défiler. */
async function auDessusDeLaBarre(page: Page, ou: string) {
  await expect(fini(page), ou).toBeInViewport({ ratio: 1 })
  const bouton = (await fini(page).boundingBox())!
  const barre = (await page.locator('.barre').boundingBox())!
  expect(bouton.y + bouton.height, ou).toBeLessThanOrEqual(barre.y)
}

test('séance 1 jouée jusqu’à « Bravo ! » : de retour, « C’est fait pour aujourd’hui » est à l’écran, et la dernière étape dit de le toucher (#143)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/parents')
  await page.getByRole('link', { name: 'Ouvrir « Coucou ! »' }).click()
  const bravo = page.getByTestId('bravo')
  for (let pas = 0; pas < 20 && !(await bravo.isVisible()); pas++) await page.locator('.touche.blanche.en-avant').click()
  await bravo.getByRole('link', { name: 'Revenir à la séance' }).click()
  await auDessusDeLaBarre(page, 'séance 1')
  await expect(page.locator('.etapes-seance li').last()).toContainText(/touchez «\sC’est fait pour aujourd’hui\s»/)
  await expect(page.locator('.etapes-seance li').last()).toBeInViewport()
  await fini(page).click()
  await expect(page.getByRole('heading', { name: /C'est noté/ })).toBeInViewport({ ratio: 1 })
})

for (const guitare of ['jouet', 'vraie'] as const) for (const police of ['', 'DejaVu Sans']) {
  // Après l'activité, il reste une étape à lire : la ronde, le concert ; et gratter la guitare-jouet.
  const resteALire = guitare === 'jouet' ? [5, 7, 8] : [7, 8]
  test(`360 × 640, guitare ${guitare}${police && `, police ${police}`} : au retour de la dernière activité de chaque séance, le bouton est au-dessus de la barre, sauf s’il reste à lire (#143)`, async ({ page }) => {
    test.slow()
    await page.setViewportSize({ width: 360, height: 640 })
    if (guitare === 'vraie') await vraieGuitare(page)
    await page.goto('./#/parents')
    // Les huit, puis la séance du jour d'après.
    for (let n = 1; n <= 9; n++) {
      await page.evaluate((f) => localStorage.setItem('doremi.seances', JSON.stringify(f)), Array.from({ length: n - 1 }, (_, i) => i + 1))
      // Par l'accueil : rechargée sur place, la page garderait son défilement.
      await page.goto('./#/')
      await page.reload()
      await page.getByTestId('annonce').click()
      const seance = page.getByTestId('seance-du-jour')
      await expect(seance).toContainText(n <= 8 ? `n° ${n} sur 8` : 'Un air connu')
      if (police) await page.addStyleTag({ content: `body { font-family: '${police}' !important; }` })
      expect(await page.evaluate(() => window.scrollY), `séance ${n} : on arrive en haut`).toBe(0)
      await seance.locator('.etapes-seance a:not([href*="parents/"])').last().click()
      await expect(page.locator('.etapes-seance')).toHaveCount(0)
      await page.getByRole('link', { name: 'Retour', exact: true }).click()
      if (resteALire.includes(n)) {
        await expect(seance.locator('.etapes-seance')).toBeVisible()
        expect(await page.evaluate(() => window.scrollY), `séance ${n} : le reste se lit depuis le haut`).toBe(0)
        await expect(seance.getByRole('heading')).toBeInViewport({ ratio: 1 })
        // Trouvable : la dernière étape le nomme, et il est juste dessous.
        await expect(seance.locator('.etapes-seance li').last()).toContainText('C’est fait pour aujourd’hui')
        await page.evaluate(() => window.scrollBy(0, window.innerHeight * 0.75))
      }
      await auDessusDeLaBarre(page, `séance ${n}`)
    }
  })
}

test('au retour d’une étape du milieu, ou en rouvrant la séance, on la lit depuis le haut (#143)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/parents')
  await deplier(page, 'seances')
  await page.getByRole('button', { name: /^Ouvrir la séance 4,/ }).click()
  const seance = page.getByTestId('seance-du-jour')
  for (const [lien, enHaut] of [['Ouvrir le morceau', true], ['Ouvrir « Coucou ! »', false], ['Ouvrir « Le tambour »', true]] as const) {
    await seance.getByRole('link', { name: lien }).click()
    await expect(seance).toHaveCount(0)
    await page.getByRole('link', { name: 'Retour', exact: true }).click()
    await expect(seance).toBeVisible()
    expect((await page.evaluate(() => window.scrollY)) === 0, lien).toBe(enHaut)
  }
  // Par l'accueil, après la dernière activité : la visite recommence.
  await seance.getByRole('link', { name: 'Ouvrir « Coucou ! »' }).click()
  await page.goto('./#/')
  await page.getByTestId('annonce').click()
  await expect(seance).toBeVisible()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

/** Le parent revient après avoir ouvert « Coucou ! » depuis la séance montrée. */
async function ouvrirCoucou(page: Page) {
  await page.getByTestId('seance-du-jour').getByRole('link', { name: 'Ouvrir « Coucou ! »' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Coucou !' })).toBeVisible()
}
async function revenirEnHaut(page: Page, titre: string) {
  await page.getByRole('link', { name: 'Retour', exact: true }).click()
  const seance = page.getByTestId('seance-du-jour')
  await expect(seance).toContainText(titre)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await expect(seance.getByRole('heading')).toBeInViewport({ ratio: 1 })
}

test('« Retour » le lendemain, ou sur une autre séance : elle se lit depuis le haut, rien n’y est joué (#143)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.clock.install({ time: new Date('2027-01-10T20:00:00') })
  await page.goto('./#/parents')
  await ouvrirCoucou(page)
  // Le téléphone reste verrouillé toute la nuit.
  await page.clock.setSystemTime(new Date('2027-01-11T08:00:00'))
  await revenirEnHaut(page, 'n° 1 sur 8')

  // Le même jour, la séance 1 a été cochée entre-temps : c'est la 2 qui s'affiche.
  await ouvrirCoucou(page)
  await page.evaluate(() => localStorage.setItem('doremi.seances', '[1]'))
  await revenirEnHaut(page, 'n° 2 sur 8')
})

test('une séance déjà faite puis rejouée : au retour, on reste en haut, et rien ne demande de la noter (#143)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.addInitScript(() => localStorage.setItem('doremi.seances', '[1]'))
  await page.goto('./#/parents')
  const etapes = page.locator('.etapes-seance')
  // La 2, à faire, demande de la noter ; la 1, faite, non.
  await expect(etapes).toContainText('Notez-le')
  await deplier(page, 'seances')
  await page.getByRole('button', { name: /^Ouvrir la séance 1,/ }).click()
  await expect(etapes).toContainText('À l’étoile, on applaudit')
  await expect(etapes).not.toContainText('Notez-le')
  await ouvrirCoucou(page)
  await revenirEnHaut(page, 'n° 1 sur 8')
  await expect(fini(page)).toHaveCount(0)
})

test('accueil : la tuile des accords ne promet pas d’accompagner les morceaux de la liste (#146)', async ({ page }) => {
  await page.goto('./')
  const tuile = page.getByRole('link', { name: /Accords magiques/ })
  await expect(tuile).toContainText('Quatre accords en boucle')
  await expect(tuile).not.toContainText(/accompagn|chanson|morceau/i)
})
