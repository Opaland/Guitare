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

for (const [largeur, hauteur] of [[360, 640], [640, 360], [320, 568]] as const) for (const taille of [100, 200]) for (const police of ['celle du poste', 'DejaVu Sans']) {
  test(`${largeur} × ${hauteur} à ${taille} %, ${police} : de zéro à mille étoiles, aucune ne déborde, aucun bouton ne bouge`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    for (const [route, jeu] of JEUX) {
      await ouvrir(page, route, '{}')
      await page.addStyleTag({ content: `html { font-size: ${taille}% !important } ${police === 'celle du poste' ? '' : `body { font-family: '${police}' !important }`}` })
      let vide: number[][] = []
      for (const nombre of [0, 1, 9, 10, 99, 1239]) {
        // Comme si un autre onglet les gagnait : la page reste, et rien ne doit y bouger.
        await page.evaluate(([c, g]) => {
          localStorage.setItem(c!, g!)
          window.dispatchEvent(new StorageEvent('storage', { key: c, newValue: g }))
        }, [CLE, JSON.stringify({ [jeu]: nombre })])
        await expect(etoiles(page)).toHaveAccessibleName(`${nombre} étoile${nombre > 1 ? 's' : ''}`)
        // Rien à lire dans la rangée : dix petites en font une grande, dix grandes au plus.
        expect(await etoiles(page).innerText()).toBe('')
        await expect(page.locator('.grandes svg')).toHaveCount(Math.min(10, Math.floor(nombre / 10)))
        await expect(page.locator('.petites svg')).toHaveCount(nombre % 10)
        const dehors = await etoiles(page).evaluate((rang) => {
          const boite = rang.getBoundingClientRect()
          return [...rang.querySelectorAll('svg')].filter((e) => {
            const r = e.getBoundingClientRect()
            return r.left < boite.left - 1 || r.right > boite.right + 1 || r.top < boite.top - 1 || r.bottom > boite.bottom + 1 || r.left < 0 || r.right > window.innerWidth
          }).length
        })
        expect(dehors, `${route}, ${nombre}`).toBe(0)
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur)
        if (nombre === 0) vide = await places(page)
        else memesPlaces(await places(page), vide)
      }
      // Avec toutes ces étoiles, on commence : le bouton et ce qu'on touche sont ensemble à l'écran.
      await commencer(page)
      // À 320 px et 200 %, les onglets et le jeu ne tiennent pas ensemble, avec ou sans étoiles.
      if (hauteur === 568 && taille === 200) continue
      await expect(page.getByRole('button', { name: 'Réécouter' })).toBeInViewport({ ratio: 1 })
      for (const b of await page.locator('.animal, .jeu-oreille .clavier button, .tambour').all()) await expect(b).toBeInViewport({ ratio: 0.98 })
    }
  })
}

test('le parent lit le nombre exact, et ce que vaut une grande étoile', async ({ page }) => {
  await ouvrir(page, 'oreille/echo')
  await expect(page.getByTestId('etoiles-en-clair')).toHaveCount(0)
  await ouvrir(page, 'oreille/echo', '{"echo":3}')
  await expect(page.getByTestId('etoiles-en-clair')).toHaveText('Votre enfant a 3 étoiles à ce jeu.')
  await ouvrir(page, 'oreille/echo', '{"echo":134}')
  await expect(page.getByTestId('etoiles-en-clair')).toHaveText('Votre enfant a 134 étoiles à ce jeu : une grande en vaut dix.')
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

test('l’écho réussi, retaper aussitôt ne montre pas l’oreille : il n’y a rien à écouter', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-10T10:00:00') })
  await ouvrir(page, 'oreille/echo')
  await page.clock.pauseAt(new Date('2027-01-10T10:05:00'))
  await commencer(page)
  await page.clock.runFor(8000)
  await aLui(page)
  const bonne = touche(page, /(Do|Mi|Sol) \(/.exec(await reponse(page).innerText())![1]!)
  await bonne.click()
  await expect(reponse(page)).toContainText('Oui !')
  await bonne.click({ force: true })
  await expect(oreille(page)).toBeHidden()
  await expect(etoiles(page)).toHaveAccessibleName('1 étoile')
})
