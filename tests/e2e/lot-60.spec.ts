import type { Page } from '@playwright/test'
import { deplier, expect, test } from './banc'
import { ecouterLesNotes } from './oreilles'

/** Lot 60 : les étoiles des trois jeux d'oreille sont gardées, et une tape pendant le modèle a une réponse (#178). */

const CLE = 'doremi.etoiles-jeux'
const etoiles = (page: Page) => page.getByTestId('etoiles')
const reponse = (page: Page) => page.getByTestId('reponse')
const tour = (page: Page) => page.locator('.tour')
const tambour = (page: Page) => page.getByRole('button', { name: 'Le tambour' })
const oreille = (page: Page) => page.getByTestId('ecoute-encore')
const commencer = (page: Page) => page.getByRole('button', { name: 'Commencer : écouter' }).click()
const aLui = (page: Page) => expect(tour(page)).toHaveAttribute('data-tour', 'enfant', { timeout: 8000 })
const touche = (page: Page, nom: string) => page.getByRole('group', { name: 'Le clavier à l\'écran' }).getByRole('button', { name: new RegExp(`^${nom},`) })

/** Une page neuve sur ce jeu, avec ce que l'appareil contient déjà. */
async function ouvrir(page: Page, route: string, garde?: string) {
  if (garde !== undefined) {
    if (page.url() === 'about:blank') await page.goto('./')
    await page.evaluate(([c, g]) => localStorage.setItem(c!, g!), [CLE, garde])
  }
  await page.goto('about:blank')
  await page.goto(`./#/${route}`)
  await expect(etoiles(page)).toHaveCount(1)
}

/** Le plus petit rythme (deux coups égaux), pour gagner sans dépendre du hasard. */
const rythmeSimple = (page: Page) => page.addInitScript(() => { Math.random = () => 0 })

const GAGNER = {
  oreille: async (page: Page) => {
    await commencer(page)
    await expect(reponse(page)).toContainText('La bonne réponse')
    await page.getByRole('button', { name: (await reponse(page).innerText()).includes('l’ours') ? /^l’ours/ : /^l’oiseau/ }).click()
  },
  'oreille/echo': async (page: Page) => {
    await commencer(page)
    await aLui(page)
    await touche(page, /(Do|Mi|Sol) \(/.exec(await reponse(page).innerText())![1]!).click()
  },
  'oreille/tambour': async (page: Page) => {
    await commencer(page)
    await aLui(page)
    await tambour(page).evaluate(async (e) => {
      const taper = () => e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      taper()
      await new Promise((s) => setTimeout(s, 500))
      taper()
    })
  },
}
const JEUX = [['oreille', 'voix'], ['oreille/echo', 'echo'], ['oreille/tambour', 'tambour']] as const

/** Plus aucune écriture ne passe, dans cette page. */
const remplir = (page: Page) =>
  page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException('plein', 'QuotaExceededError') }
  })

for (const [route, jeu] of JEUX) {
  test(`#/${route} : l’étoile gagnée se retrouve en revenant, et s’ajoute à celles d’avant`, async ({ page }) => {
    await rythmeSimple(page)
    await ouvrir(page, route)
    await expect(etoiles(page)).toHaveAccessibleName('0 étoile')
    await GAGNER[route](page)
    await expect(etoiles(page)).toHaveAccessibleName('1 étoile')
    await expect(page.getByTestId('rien-garde')).toHaveCount(0)
    await ouvrir(page, route)
    await expect(etoiles(page)).toHaveAccessibleName('1 étoile')
    await GAGNER[route](page)
    await expect(etoiles(page)).toHaveAccessibleName('2 étoiles')
    expect(JSON.parse((await page.evaluate((c) => localStorage.getItem(c), CLE))!)).toEqual({ [jeu]: 2 })
    // Chaque jeu a les siennes.
    await ouvrir(page, route === 'oreille' ? 'oreille/echo' : 'oreille')
    await expect(etoiles(page)).toHaveAccessibleName('0 étoile')
  })

  test(`#/${route} : l’appareil refuse, le parent l’apprend sous le jeu, rien ne bouge et le jeu continue`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await rythmeSimple(page)
    await ouvrir(page, route)
    const alerte = page.getByTestId('rien-garde')
    await expect(alerte).toHaveCount(0)
    await remplir(page)
    const avant = await places(page)
    await GAGNER[route](page)
    await expect(etoiles(page)).toHaveAccessibleName('1 étoile')
    await expect(alerte).toContainText('Étoiles pas gardées.')
    memesPlaces(await places(page), avant)
    // Le jeu enchaîne tout seul.
    await expect(reponse(page)).toContainText(/La bonne réponse|À lui/, { timeout: 8000 })
    await expect(etoiles(page)).toHaveAccessibleName('1 étoile')
    await alerte.getByRole('link', { name: 'Que faire ?' }).click()
    await expect(page.getByTestId('rien-garde')).toContainText('données de site')
    await page.getByRole('link', { name: 'Retour' }).click()
    await expect(etoiles(page)).toHaveAccessibleName('1 étoile')
  })
}

test('une donnée illisible ne casse rien : zéro étoile, et la suivante est gardée', async ({ page }) => {
  const pannes: string[] = []
  page.on('pageerror', (e) => pannes.push(e.message))
  await ouvrir(page, 'oreille', '{"voix":')
  await expect(etoiles(page)).toHaveAccessibleName('0 étoile')
  await GAGNER.oreille(page)
  await expect(etoiles(page)).toHaveAccessibleName('1 étoile')
  await ouvrir(page, 'oreille')
  await expect(etoiles(page)).toHaveAccessibleName('1 étoile')
  expect(pannes).toEqual([])
})

test('« Tout remettre à zéro » le dit, efface les étoiles des jeux, et l’autre onglet resté sur le jeu le voit', async ({ page, context }) => {
  await ouvrir(page, 'oreille/tambour', '{"voix":4,"echo":12,"tambour":3}')
  await expect(etoiles(page)).toHaveAccessibleName('3 étoiles')
  const parents = await context.newPage()
  await parents.goto('./#/parents')
  await deplier(parents, 'etoiles')
  await expect(parents.getByText('Efface les étoiles des morceaux et des jeux d\'oreille, et les séances cochées.')).toBeVisible()
  await parents.getByRole('button', { name: 'Tout remettre à zéro' }).click()
  await expect(parents.getByText('Les étoiles et les séances cochées sont effacées.')).toBeVisible()
  expect(await parents.evaluate((c) => localStorage.getItem(c), CLE)).toBeNull()
  await expect(etoiles(page)).toHaveAccessibleName('0 étoile')
  for (const [route] of JEUX) {
    await ouvrir(parents, route)
    await expect(etoiles(parents)).toHaveAccessibleName('0 étoile')
  }
})

// —— L'enfant ne lit pas : ses étoiles se voient, et ne poussent rien ——

/** Où sont les boutons et la rangée d'étoiles, dans la page. */
const places = (page: Page) => page.locator('.jeu-oreille button, .rang-etoiles').evaluateAll((l) => l.map((b) => {
  const r = b.getBoundingClientRect()
  return [r.x + window.scrollX, r.y + window.scrollY, r.width, r.height]
}))
function memesPlaces(apres: number[][], avant: number[][]) {
  expect(apres).toHaveLength(avant.length)
  apres.flat().forEach((v, i) => expect(Math.abs(v - avant.flat()[i]!), `mesure ${i}`).toBeLessThan(3))
}

// La police la plus large, celle de la CI ; le gros texte où il serre le plus. À 320 px et 200 %, les onglets et le jeu ne tiennent pas ensemble, avec ou sans étoiles.
for (const [largeur, hauteur, taille] of [[360, 640, 200], [640, 360, 200], [320, 568, 100]] as const) {
  test(`${largeur} × ${hauteur} à ${taille} % : de zéro à mille étoiles, aucune ne déborde, aucun bouton ne bouge`, async ({ page }) => {
    // Une grande qui naît bondit : on la mesure posée.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: largeur, height: hauteur })
    for (const [route, jeu] of JEUX) {
      await ouvrir(page, route, '{}')
      await page.addStyleTag({ content: `html { font-size: ${taille}% !important } body { font-family: 'DejaVu Sans' !important }` })
      let vide: number[][] = []
      for (const nombre of [0, 1, 9, 10, 99, 100, 110, 1239]) {
        // Comme si un autre onglet les gagnait : la page reste, et rien ne doit y bouger.
        await page.evaluate(([c, g]) => {
          localStorage.setItem(c!, g!)
          window.dispatchEvent(new StorageEvent('storage', { key: c, newValue: g }))
        }, [CLE, JSON.stringify({ [jeu]: nombre })])
        await expect(etoiles(page)).toHaveAccessibleName(`${nombre} étoile${nombre > 1 ? 's' : ''}`)
        // Rien à lire dans la rangée : dix petites en font une grande, dix grandes une cerclée.
        expect(await etoiles(page).innerText()).toBe('')
        await expect(page.locator('.grandes .cerclee svg')).toHaveCount(Math.floor(Math.min(nombre, 1099) / 100))
        await expect(page.locator('.grandes > span:not(.cerclee) svg')).toHaveCount(Math.floor(Math.min(nombre, 1099) / 10) % 10)
        await expect(page.locator('.petites svg')).toHaveCount(Math.min(nombre, 1099) % 10)
        const dehors = await etoiles(page).evaluate((rang) => {
          const boite = rang.getBoundingClientRect()
          return [...rang.querySelectorAll('svg')].filter((e) => {
            const r = e.getBoundingClientRect()
            return r.left < boite.left - 1 || r.right > boite.right + 1 || r.top < boite.top - 1 || r.bottom > boite.bottom + 1 || r.left < 0 || r.right > window.innerWidth
          }).length
        })
        expect(dehors, `${route}, ${nombre}`).toBe(0)
        // La cerclée reste un disque, même serrée (#187).
        for (const c of await page.locator('.cerclee svg').all()) {
          const r = (await c.boundingBox())!
          expect(Math.abs(r.width - r.height), `${nombre}`).toBeLessThanOrEqual(1)
          expect(await c.evaluate((e) => getComputedStyle(e).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)')
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur)
        if (nombre === 0) vide = await places(page)
        else memesPlaces(await places(page), vide)
      }
      // Avec toutes ces étoiles, on commence : le bouton et ce qu'on touche sont ensemble à l'écran.
      await commencer(page)
      await expect(page.getByRole('button', { name: 'Réécouter' })).toBeInViewport({ ratio: 1 })
      for (const b of await page.locator('.animal, .jeu-oreille .clavier button, .tambour').all()) await expect(b).toBeInViewport({ ratio: 0.98 })
    }
  })
}

/** Le côté dessiné d'une étoile de cette sorte. */
const cote = (page: Page, sorte: 'grandes' | 'petites') => page.locator(`.${sorte} svg`).first().evaluate((e) => e.getBoundingClientRect().width)

for (const [largeur, hauteur] of [[360, 640], [640, 360]] as const) {
  test(`${largeur} × ${hauteur} : une grande étoile est deux fois plus grosse qu’une petite, à 11, 19 et 99`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    for (const nombre of [11, 19, 99]) {
      await ouvrir(page, 'oreille', JSON.stringify({ voix: nombre }))
      const petite = await cote(page, 'petites')
      expect(petite, `${nombre}`).toBeGreaterThanOrEqual(19)
      expect(await cote(page, 'grandes') / petite, `${nombre}`).toBeGreaterThanOrEqual(1.95)
    }
  })
}

for (const mouvement of ['no-preference', 'reduce'] as const) {
  test(`la dixième étoile gagnée, animations ${mouvement} : une grande naît, deux fois plus grosse${mouvement === 'reduce' ? ', sans bouger' : ', et bondit une seule fois'}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: mouvement })
    await page.addInitScript(() => {
      const bonds: string[] = []
      Object.assign(window, { bonds })
      document.addEventListener('animationstart', (e) => { if ((e.target as Element).closest('.grandes')) bonds.push(e.animationName) })
    })
    const bonds = () => page.evaluate(() => (window as unknown as { bonds: string[] }).bonds)
    await rythmeSimple(page)
    await ouvrir(page, 'oreille', '{"voix":9}')
    const petite = await cote(page, 'petites')
    await GAGNER.oreille(page)
    await expect(etoiles(page)).toHaveAccessibleName('10 étoiles')
    await expect(page.locator('.petites svg')).toHaveCount(0)
    await expect(page.locator('.grandes svg')).toHaveCount(1)
    const attendus = mouvement === 'reduce' ? [] : ['saut']
    await expect.poll(bonds).toEqual(attendus)
    await expect.poll(() => cote(page, 'grandes')).toBeGreaterThanOrEqual(1.95 * petite)
    // La onzième ne la fait pas rebondir…
    await expect(reponse(page)).toContainText('La bonne réponse', { timeout: 8000 })
    await page.getByRole('button', { name: (await reponse(page).innerText()).includes('l’ours') ? /^l’ours/ : /^l’oiseau/ }).click()
    await expect(etoiles(page)).toHaveAccessibleName('11 étoiles')
    await page.waitForTimeout(200)
    expect(await bonds()).toEqual(attendus)
    // … et revenir sur le jeu non plus : elle était déjà là.
    await ouvrir(page, 'oreille')
    await expect(page.locator('.grandes svg')).toHaveCount(1)
    await page.waitForTimeout(200)
    expect(await bonds()).toEqual([])
  })
}

test('le parent lit le nombre exact, et ce que vaut une grande étoile', async ({ page }) => {
  await ouvrir(page, 'oreille/echo')
  await expect(page.getByTestId('etoiles-en-clair')).toHaveCount(0)
  await ouvrir(page, 'oreille/echo', '{"echo":3}')
  await expect(page.getByTestId('etoiles-en-clair')).toHaveText('Votre enfant a 3 étoiles à ce jeu.')
  await ouvrir(page, 'oreille/echo', '{"echo":134}')
  await expect(page.getByTestId('etoiles-en-clair')).toHaveText('Votre enfant a 134 étoiles à ce jeu : une grande en vaut dix, une cerclée en vaut cent.')
})

// —— Une tape pendant le modèle ——

for (const route of ['oreille/echo', 'oreille/tambour'] as const) for (const mouvement of ['no-preference', 'reduce'] as const) {
  test(`#/${route}, animations ${mouvement} : taper pendant le modèle montre l’oreille, sans un son, sans compter ; elle s’efface à son tour`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: mouvement })
    await page.addInitScript(() => { Math.random = () => 0.9 })
    const { departs } = await ecouterLesNotes(page)
    // L'heure est tenue par le test : une machine lente manquerait le modèle.
    await page.clock.install({ time: new Date('2027-01-10T10:00:00') })
    await ouvrir(page, route)
    await page.clock.pauseAt(new Date('2027-01-10T10:05:00'))
    const cible = route === 'oreille/echo' ? touche(page, 'Ré') : tambour(page)
    const doigt = page.locator('.a-toi')
    // Avant de commencer, taper joue : rien à écouter.
    await cible.click()
    await expect(oreille(page)).toBeHidden()
    await page.clock.runFor(1000)
    const avant = await departs()
    await commencer(page)
    await expect(oreille(page)).toBeHidden()
    await expect(doigt).toBeVisible()
    const boutons = await places(page)
    await page.clock.runFor(100)
    const partis = await departs()
    await cible.click({ force: true })
    await expect(oreille(page)).toBeVisible()
    expect(await oreille(page).evaluate((e) => getComputedStyle(e).opacity)).toBe('1')
    await expect(doigt).toBeHidden()
    memesPlaces(await places(page), boutons)
    expect(await departs()).toBe(partis)
    if (route === 'oreille/tambour') {
      // Le modèle dure : l'oreille s'en va d'elle-même, et revient à la tape suivante.
      await page.clock.runFor(1300)
      await expect(oreille(page)).toBeHidden()
      await cible.click({ force: true })
      await expect(oreille(page)).toBeVisible()
    }
    await page.clock.runFor(8000)
    await aLui(page)
    await expect(oreille(page)).toBeHidden()
    await expect(doigt).toBeVisible()
    // Seulement les notes du modèle ; ni erreur, ni coup déjà compté.
    expect((await departs()) - avant).toBe(route === 'oreille/echo' ? 1 : await page.locator('.coup').count())
    await expect(reponse(page)).toContainText(/^À lui/)
    await expect(reponse(page)).not.toContainText('déjà')
    await expect(page.locator('.coup.plein')).toHaveCount(0)
    await expect(etoiles(page)).toHaveAccessibleName('0 étoile')
  })
}

/** L'heure est tenue par le test, et la première manche est la plus courte. */
async function aLHeureDuTest(page: Page, route: string) {
  await rythmeSimple(page)
  await page.clock.install({ time: new Date('2027-01-10T10:00:00') })
  await ouvrir(page, route)
  await page.clock.pauseAt(new Date('2027-01-10T10:05:00'))
  await commencer(page)
}
const bonneTouche = async (page: Page) => touche(page, /(Do|Mi|Sol) \(/.exec(await reponse(page).innerText())![1]!)

for (const route of ['oreille/echo', 'oreille/tambour'] as const) {
  test(`#/${route} réussi, retaper aussitôt ne montre pas l’oreille : il n’y a rien à écouter`, async ({ page }) => {
    await aLHeureDuTest(page, route)
    await page.clock.runFor(8000)
    await aLui(page)
    const cible = route === 'oreille/echo' ? await bonneTouche(page) : tambour(page)
    await cible.click()
    if (route === 'oreille/tambour') {
      await page.clock.runFor(500)
      await cible.click()
      // Il a fini : l'écran juge.
      await page.clock.runFor(1000)
    }
    await expect(reponse(page)).toContainText('Oui !')
    await cible.click({ force: true })
    await expect(oreille(page)).toBeHidden()
    await expect(etoiles(page)).toHaveAccessibleName('1 étoile')
  })
}

test('l’écho : il tape à la fin du modèle puis réussit aussitôt, l’oreille ne revient pas à côté de « Oui ! »', async ({ page }) => {
  await aLHeureDuTest(page, 'oreille/echo')
  // Une seule note : elle part à 300 ms, son tour vient à 1100.
  await page.clock.runFor(1000)
  await touche(page, 'Ré').click({ force: true })
  await expect(oreille(page)).toBeVisible()
  await page.clock.runFor(150)
  await aLui(page)
  await expect(oreille(page)).toBeHidden()
  await (await bonneTouche(page)).click()
  await expect(reponse(page)).toContainText('Oui !')
  await expect(oreille(page)).toBeHidden()
})
