import type { Page } from '@playwright/test'
import { deplier, expect, test, vraieGuitare } from './banc'
import { fauxMicro, type NoteJouee } from './faux-micro'

/** Lot 52 : les dettes de l'accordeur (docs/LOTS.md, « Reporté » des lots 8, 20 et 43). */

test.beforeEach(({ page }) => vraieGuitare(page))

async function ecouter(page: Page, notes: NoteJouee[], { largeur = 360, hauteur = 640, taille = 100, police = '' } = {}) {
  await page.setViewportSize({ width: largeur, height: hauteur })
  await fauxMicro(page, notes)
  await page.goto('./#/guitare')
  await page.locator('h1').waitFor()
  await page.addStyleTag({ content: `html { font-size: ${taille}% !important; } ${police && `body { font-family: '${police}', sans-serif !important; }`}` })
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
}
const corde = (page: Page, n: number) => page.getByRole('button', { name: new RegExp(`^Corde ${n},`) })

/** Deux cordes à la fois : l'écran dit « Deux sons ? » à chaque pincement. */
const douteux = (debut: number, duree = 1.2): NoteJouee[] => [48, 55].map((midi) => ({ midi, debut, duree }))

test('« Deux sons ? » trois fois de suite : la question du jouet est posée, à l’écran, sans rien décider (Tonton Marc)', async ({ page }) => {
  await ecouter(page, [...douteux(1.5), ...douteux(4.5), ...douteux(7.5), { midi: 44.4, debut: 13, duree: 2 }])
  await corde(page, 5).click()
  const verdict = page.getByTestId('verdict')
  const question = verdict.getByRole('button', { name: 'Est-ce une guitare-jouet ?' })
  const issue = page.getByTestId('issue-jouet')
  const fige = page.locator('.cadran.fige')
  for (const fois of [1, 2]) {
    await expect(verdict.locator('.cadran:not(.fige)'), `pincement ${fois}`).toBeVisible({ timeout: 8000 })
    await expect(verdict).toContainText('Deux sons ?')
    await expect(fige).toBeVisible({ timeout: 8000 })
    await expect(question, `après ${fois}`).toHaveCount(0)
  }
  await expect(question).toBeVisible({ timeout: 8000 })
  await expect(fige).toBeVisible({ timeout: 8000 })
  // La consigne sans danger reste sous la question, entière : rien n'est décidé à la place du parent.
  await expect(question).toBeInViewport({ ratio: 1 })
  await expect(verdict.locator('.verdict-geste')).toHaveText(/^Ne tournez rien/)
  await expect(verdict.locator('.verdict-geste')).toBeInViewport({ ratio: 1 })
  await expect(issue).toContainText('Trois fois de suite, l’écran a cru entendre deux sons')
  await expect(issue).toContainText('Sur une vraie guitare, une autre corde qui résonne ou du bruit suffit')
  await expect(issue).not.toContainText('Trois cordes au moins')
  expect(await page.evaluate(() => localStorage.getItem('doremi.guitare'))).toBe('vraie')
  // Une note nette, et la question se retire.
  await expect(verdict).toContainText('Trop grave', { timeout: 8000 })
  await expect(issue.getByRole('heading')).toHaveText('Une guitare-jouet ?')
  await expect(question).toHaveCount(0)
})

test('une vraie guitare dont une voisine résonne deux fois : pas de question', async ({ page }) => {
  await ecouter(page, [...douteux(1.5), ...douteux(4.5), { midi: 44.4, debut: 7.5, duree: 1.2 }, ...douteux(10.5)])
  await corde(page, 5).click()
  const verdict = page.getByTestId('verdict')
  await expect(verdict).toContainText('Trop grave', { timeout: 12_000 })
  await expect(verdict).toContainText('Deux sons ?', { timeout: 8000 })
  await expect(page.locator('.cadran.fige')).toBeVisible({ timeout: 8000 })
  await expect(verdict.getByRole('button', { name: 'Est-ce une guitare-jouet ?' })).toHaveCount(0)
  await expect(page.getByTestId('issue-jouet').getByRole('heading')).toHaveText('Une guitare-jouet ?')
})

for (const [largeur, hauteur] of [[360, 640], [640, 360]] as const) for (const taille of [150, 200]) for (const police of ['', 'DejaVu Sans']) {
  test(`${largeur} × ${hauteur}, texte à ${taille} %, police ${police || 'du poste'} : ce que le micro entend se lit avec le verdict, sans bouger ni rien pousser (Mamie Odile)`, async ({ page }) => {
    await ecouter(page, [{ midi: 44.4, debut: 2, duree: 2 }, { midi: 0, souffle: true, debut: 6.5, duree: 2.5 }], { largeur, hauteur, taille, police })
    await corde(page, 5).click()
    const oreille = page.getByTestId('oreille')
    const titre = page.locator('.verdict-titre')
    const geste = page.locator('.verdict-geste')
    let place: { y: number; height: number } | null = null
    for (const mot of ['J’entends une note', 'Dernière mesure : repincez', 'Un son sans note : repincez']) {
      await expect(oreille).toHaveText(mot, { timeout: 8000 })
      await expect(oreille).toBeInViewport({ ratio: 1 })
      await expect(titre).toHaveText('Trop grave')
      await expect(titre).toBeInViewport({ ratio: 1 })
      // À 200 %, le geste est plus haut que l'écran : il commence sous le titre. À 150 %, il y tient, « arrêtez » compris.
      if (taille === 150) await expect(geste).toBeInViewport({ ratio: 1 })
      else await expect(geste).toBeInViewport()
      const boite = (await oreille.boundingBox())!
      place ??= boite
      expect(Math.abs(boite.y - place.y), mot).toBeLessThanOrEqual(1)
      expect(Math.abs(boite.height - place.height), mot).toBeLessThanOrEqual(1)
      // Aucun mot ne sort de sa ligne ni de l'écran.
      expect(await oreille.evaluate((e) => e.scrollWidth - e.clientWidth), mot).toBeLessThanOrEqual(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), mot).toBeLessThanOrEqual(0)
    }
  })
}

test('téléphone couché, texte à 150 %, « Stop ! » : le geste garde sa place, l’écoute ne la prend pas (règle 4)', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('doremi.la', '448'))
  await ecouter(page, [{ midi: 45.3, debut: 1 }], { largeur: 640, hauteur: 360, taille: 150 })
  await expect(page.locator('.verdict-titre')).toHaveText('Stop !', { timeout: 8000 })
  // Au demi-pixel près : le titre est amené tout en haut.
  await expect(page.locator('.verdict-titre')).toBeInViewport({ ratio: 0.99 })
  await expect(page.locator('.verdict-geste')).toBeInViewport({ ratio: 1 })
})

test('« Si vous êtes perdu » est replié ; ce qui dit d’arrêter reste sous les yeux (règle 4, revue du lot 20)', async ({ page }) => {
  await ecouter(page, [])
  const mecanique = page.getByText('Quelle mécanique tourner ?', { exact: true })
  await expect(page.getByRole('heading', { name: 'Si vous êtes perdu' })).toBeVisible()
  await expect(mecanique).toBeHidden()
  const securite = page.getByTestId('sans-casser')
  await expect(securite.getByText(/la corde est trop tendue et peut casser : détendez-la avant tout/)).toBeVisible()
  await expect(securite.getByText(/S'il ne dit rien après un quart de tour, arrêtez/)).toBeVisible()
  await expect(securite.getByText(/Tournez toujours doucement/)).toBeVisible()
  expect(await page.locator('#t-perdu').evaluate((e) => e.closest('summary')!.getBoundingClientRect().height)).toBeGreaterThanOrEqual(48)
  await deplier(page, 'perdu')
  await expect(mecanique).toBeVisible()
  await expect(page.getByText(/coque ou un autocollant/)).toBeVisible()
})

test('la note change de plus de 150 centièmes d’un pincement à l’autre : l’écran le dit et fait repincer, sans faire tendre', async ({ page }) => {
  await ecouter(page, [{ midi: 41.8, debut: 1.5, duree: 1.5 }, { midi: 43.8, debut: 5, duree: 1.5 }, { midi: 43.8, debut: 8.5, duree: 1.5 }])
  await corde(page, 5).click()
  const geste = page.locator('.verdict-geste')
  await expect(geste).toHaveText(/^Posez la main/, { timeout: 8000 })
  await expect(geste).toHaveText(/^La note a beaucoup changé.*Ne tournez rien.*repincez\.$/, { timeout: 8000 })
  await expect(page.locator('.cadran.fige')).toBeVisible()
  await expect(geste).toBeInViewport({ ratio: 1 })
  // Même note au pincement suivant : c'est bien elle, la consigne ordinaire revient avec sa condition.
  await expect(geste).toHaveText(/^Encore loin.*S'il ne le dit pas, arrêtez/, { timeout: 8000 })
})

for (const police of ['', 'DejaVu Sans']) {
  test(`« accordée sur votre clavier », 360 × 640, police ${police || 'du poste'} : « C’est la corde 5 » et tout le geste sont à l’écran (revue du lot 8)`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('doremi.la', '448'))
    await ecouter(page, [{ midi: 45.3, debut: 2 }], { police })
    // Du haut de la page, là où le bouton tombait sous l'écran.
    await page.evaluate(() => window.scrollTo(0, 0))
    const verdict = page.getByTestId('verdict')
    await expect(page.getByText(/Guitare accordée sur votre clavier/)).toBeAttached()
    await expect(verdict).toContainText('Stop !', { timeout: 8000 })
    await expect(verdict.getByRole('button', { name: 'C\'est la corde 5 que je pince' })).toBeInViewport({ ratio: 1 })
    await expect(verdict.locator('.verdict-titre')).toBeInViewport({ ratio: 1 })
    await expect(verdict.locator('.verdict-geste')).toBeInViewport({ ratio: 1 })
  })
}
