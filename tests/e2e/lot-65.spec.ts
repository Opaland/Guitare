import type { Page } from '@playwright/test'
import { expect, test } from './banc'

/** Lot 65 : « Il vous faut » en dessins, dans la séance et sur la carte de l'accueil (maquette validée par Cédric). */

async function famille(page: Page, { guitare = 'vraie', reperes = 'piano', faites = [1, 2] }: { guitare?: string; reperes?: string; faites?: number[] }) {
  await page.addInitScript(([g, r, f]) => {
    localStorage.setItem('doremi.guitare', g!)
    localStorage.setItem('doremi.reperes', r!)
    if (localStorage.getItem('doremi.seances') === null) localStorage.setItem('doremi.seances', f!)
  }, [guitare, reperes, JSON.stringify(faites)])
}
async function ouvrir(page: Page, route: string, largeur: number, hauteur: number, taille = 100) {
  await page.setViewportSize({ width: largeur, height: hauteur })
  await page.goto(`./#/${route}`)
  await page.addStyleTag({ content: `html { font-size: ${taille}% !important } body { font-family: 'DejaVu Sans' !important }` })
}
const debordement = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const choses = (page: Page) => page.getByRole('list', { name: 'Il vous faut' }).getByRole('listitem')

for (const [reperes, mi] of [['piano', 'lapin orange'], ['gommettes', 'jaune']] as const) {
  test(`séance 3, vraie guitare, repères ${reperes} : la guitare et les deux gommettes Mi, dont l’ours, dessinées comme on les colle`, async ({ page }) => {
    await famille(page, { reperes })
    await ouvrir(page, 'parents', 390, 844)
    await expect(choses(page)).toHaveCount(2)
    await expect(choses(page).nth(0)).toContainText('La guitare, accordée avant')
    await expect(choses(page).nth(0).locator('.dessin-guitare')).toBeVisible()
    await expect(choses(page).nth(1)).toContainText('Deux gommettes : sur l’une, dessinez deux oreilles')
    await expect(choses(page).nth(1).locator('.gommette')).toHaveCount(2)
    await expect(choses(page).nth(1).locator('.gommette.ours')).toHaveCount(1)
    // La couleur n'est que dans le dessin : il la dit au lecteur d'écran.
    await expect(choses(page).nth(1).getByRole('img')).toHaveAccessibleName(`Gommettes : ${mi}, à oreilles ; ${mi}`)
    await page.goto('./#/')
    await expect(page.getByTestId('annonce').getByRole('img')).toHaveAccessibleName('Il vous faut : la guitare, accordée avant ; deux gommettes : sur l’une, dessinez deux oreilles')
    await expect(page.getByTestId('annonce').locator('.gommette')).toHaveCount(2)
  })
}

test('séance 3, guitare-jouet : le téléphone et le jouet, rien à accorder ni à coller', async ({ page }) => {
  await famille(page, { guitare: 'jouet' })
  await ouvrir(page, 'parents', 390, 844)
  await expect(choses(page)).toHaveText(['Le téléphone ou la tablette', 'La guitare-jouet, comme elle est'])
  await expect(choses(page).locator('.gommette')).toHaveCount(0)
  await page.goto('./#/')
  await expect(page.getByTestId('annonce').getByRole('img')).toHaveAccessibleName('Il vous faut : le téléphone ou la tablette ; la guitare-jouet, comme elle est')
  await expect(page.getByTestId('annonce').locator('.gommette')).toHaveCount(0)
})

for (const [reperes, combien] of [['piano', 0], ['gommettes', 7]] as const) {
  test(`séance 2, repères ${reperes} : sur l’accueil, ${combien} gommettes à préparer`, async ({ page }) => {
    await famille(page, { reperes, faites: [1] })
    await ouvrir(page, '', 390, 844)
    await expect(page.getByTestId('annonce').locator('[data-objet="clavier"] path').first()).toBeVisible()
    await expect(page.getByTestId('annonce').locator('.gommette')).toHaveCount(combien)
  })
}

test('séances 7 et 8 : « le clavier ou l’écran », les deux dessins côte à côte', async ({ page }) => {
  await famille(page, { faites: [1, 2, 3, 4, 5, 6] })
  await ouvrir(page, 'parents', 360, 640)
  const [a, b] = await choses(page).nth(0).locator('[data-objet]').evaluateAll((l) => l.map((e) => e.getBoundingClientRect().top))
  expect(Math.abs(a! - b!)).toBeLessThanOrEqual(1)
})

test('séance 7 : la guitare est au choix, l’accueil n’envoie pas la chercher', async ({ page }) => {
  await famille(page, { faites: [1, 2, 3, 4, 5, 6] })
  await ouvrir(page, 'parents', 390, 844)
  await expect(choses(page).nth(1)).toContainText('si vous voulez essayer les accords')
  await page.goto('./#/')
  await expect(page.getByTestId('annonce').getByRole('img')).toHaveAccessibleName('Il vous faut : le clavier ou l’écran')
  await expect(page.getByTestId('annonce').locator('.dessin-guitare')).toHaveCount(0)
})

test('« à demain » : plus rien à aller chercher, les dessins s’en vont', async ({ page }) => {
  await famille(page, {})
  await ouvrir(page, 'parents', 390, 844)
  await page.getByRole('button', { name: "C'est fait pour aujourd'hui" }).click()
  await page.goto('./#/')
  await expect(page.getByTestId('annonce')).toContainText('à demain')
  await expect(page.getByTestId('annonce').getByRole('img')).toHaveCount(0)
})

// Séance par séance : aucun mot coupé, rien ne déborde, et l'accueil garde ses quatre jeux à l'écran.
for (const guitare of ['vraie', 'jouet']) for (const reperes of ['piano', 'gommettes']) for (const [largeur, hauteur, taille] of [[320, 568, 100], [360, 640, 100], [390, 844, 100], [360, 640, 200], [640, 360, 100]] as const) {
  test(`guitare ${guitare}, repères ${reperes}, ${largeur} × ${hauteur} à ${taille} % : les dessins des huit séances tiennent`, async ({ page }) => {
    await famille(page, { guitare, reperes, faites: [] })
    for (let n = 1; n <= 8; n++) {
      await page.addInitScript((f) => localStorage.setItem('doremi.seances', f), JSON.stringify(Array.from({ length: n - 1 }, (_, i) => i + 1)))
      await ouvrir(page, '', largeur, hauteur, taille)
      await page.reload()
      await page.addStyleTag({ content: `html { font-size: ${taille}% !important } body { font-family: 'DejaVu Sans' !important }` })
      const annonce = page.getByTestId('annonce')
      await expect(annonce).toContainText(`n° ${n}`)
      expect(await debordement(page), `accueil, séance ${n}`).toBeLessThanOrEqual(0)
      const carte = (await annonce.boundingBox())!
      const dessins = (await annonce.getByRole('img').boundingBox())!
      expect(dessins.x + dessins.width, `séance ${n}`).toBeLessThanOrEqual(carte.x + carte.width)
      // La barre du bas recouvre ce qui passe dessous : « à l'écran » ne suffit pas.
      if (taille === 100 && hauteur >= 640) {
        const bas = await page.locator('.tuile').last().evaluate((t) => t.getBoundingClientRect().bottom - document.querySelector('.barre')!.getBoundingClientRect().top)
        expect(bas, `séance ${n} : le dernier jeu et la barre`).toBeLessThanOrEqual(0)
      }
      await annonce.click()
      await expect(choses(page).first()).toBeVisible()
      expect(await debordement(page), `séance ${n}`).toBeLessThanOrEqual(0)
      for (const c of await choses(page).all()) {
        expect(await c.evaluate((e) => e.scrollWidth - e.clientWidth), `séance ${n}`).toBeLessThanOrEqual(0)
        const [b, d] = [(await c.boundingBox())!, (await c.locator('.dessin').boundingBox())!]
        expect(d.x, `séance ${n}`).toBeGreaterThanOrEqual(b.x)
        expect(d.x + d.width, `séance ${n}`).toBeLessThanOrEqual(b.x + b.width)
      }
    }
  })
}
