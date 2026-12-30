import type { Page } from '@playwright/test'
import { deplier, expect, test, vraieGuitare } from './banc'
import { fauxMicro, jouer, type NoteJouee } from './faux-micro'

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

/** La question se pose à trois : un pincement compté de trop par erreur la ferait venir. */
const pasDeQuestion = async (page: Page) => {
  await expect(page.getByTestId('oreille')).toHaveText('J’entends une note', { timeout: 8000 })
  await expect(page.getByTestId('verdict')).toContainText('Deux sons ?')
  // Le temps qu'un doute s'établisse (400 ms), et de la marge.
  await page.waitForTimeout(1200)
  await expect(page.getByTestId('verdict').getByRole('button', { name: 'Est-ce une guitare-jouet ?' })).toHaveCount(0)
}

test('« Écouter la note juste » pendant un son douteux : le micro sourd n’en fait pas un pincement de plus', async ({ page }) => {
  await ecouter(page, douteux(1, 60))
  await corde(page, 5).click()
  await pasDeQuestion(page)
  for (let fois = 0; fois < 2; fois++) {
    await page.getByRole('button', { name: 'Écouter la note juste' }).click()
    await expect(page.getByTestId('oreille')).toHaveText('Écoutez : le micro attend')
    await pasDeQuestion(page)
  }
})

test('un son douteux qui traîne d’une corde à l’autre ne compte qu’une fois', async ({ page }) => {
  // La 5 prise pour la 6, puis deux pincements douteux ; le second sonne encore quand on change de corde.
  await ecouter(page, [{ midi: 45, debut: 1, duree: 3 }, ...douteux(6), ...douteux(9, 60)])
  const verdict = page.getByTestId('verdict')
  await verdict.getByRole('button', { name: 'C\'est la corde 5 que je pince' }).click({ timeout: 8000 })
  await expect(verdict).toContainText('Deux sons ?', { timeout: 8000 })
  await expect(page.locator('.cadran.fige')).toBeVisible({ timeout: 8000 })
  await pasDeQuestion(page)
  await page.getByRole('button', { name: 'Vérifier la corde 6' }).click()
  await expect(verdict).toContainText('Attendez que le son s\'arrête')
  await page.waitForTimeout(600)
  await corde(page, 5).click()
  await pasDeQuestion(page)
})

for (const police of ['', 'DejaVu Sans']) test(`« Non, continuer » ramène au verdict et ne décide de rien (Cédric)${police && `, ${police}`}`, async ({ page }) => {
  await ecouter(page, [...douteux(1.5), ...douteux(4.5), ...douteux(7.5)])
  // La police de la CI, plus large : la carte y dépasse l'écran, ses boutons d'abord.
  if (police) await page.addStyleTag({ content: `body { font-family: '${police}' !important }` })
  await corde(page, 5).click()
  const issue = page.getByTestId('issue-jouet')
  const non = issue.getByRole('button', { name: 'Non, continuer' })
  // Tant que rien n'est demandé, il n'y a rien à refuser.
  await expect(non).toHaveCount(0)
  const question = page.getByTestId('verdict').getByRole('button', { name: 'Est-ce une guitare-jouet ?' })
  await question.click({ timeout: 15_000 })
  await expect(page.locator('.verdict-titre')).not.toBeInViewport()
  await expect(non).toBeInViewport({ ratio: 1 })
  expect((await non.boundingBox())!.height).toBeGreaterThanOrEqual(48)
  await non.click()
  // Le focus revient au verdict avec la page, pas sur un bouton hors de l'écran (Inès).
  await expect(page.locator('.verdict-titre')).toBeFocused()
  await expect(page.locator('.verdict-titre')).toBeInViewport({ ratio: 0.99 })
  await expect(page.locator('.verdict-geste')).toBeInViewport({ ratio: 1 })
  // Ni choix gardé, ni question retirée : c'est la prochaine note nette qui la retire.
  expect(await page.evaluate(() => localStorage.getItem('doremi.guitare'))).toBe('vraie')
  await expect(question).toBeVisible()
  await expect(page.getByTestId('oreille')).toBeVisible()
})

for (const [largeur, hauteur, taille] of [[360, 640, 150], [640, 360, 150], [360, 640, 200], [640, 360, 200], [320, 568, 150], [320, 568, 200]] as const) for (const police of ['', 'DejaVu Sans']) {
  const ensemble = taille === 150 && largeur > 320
  test(`${largeur} × ${hauteur}, texte à ${taille} %, police ${police || 'du poste'} : ${ensemble ? 'ce que le micro entend se lit avec le verdict et tout le geste' : 'tout ne tient pas, le geste passe avant la ligne du micro'} (Mamie Odile, Gaspard)`, async ({ page }) => {
    await ecouter(page, [{ midi: 44.4, debut: 2, duree: 2 }, { midi: 0, souffle: true, debut: 6.5, duree: 2.5 }], { largeur, hauteur, taille, police })
    await corde(page, 5).click()
    const oreille = page.getByTestId('oreille')
    const titre = page.locator('.verdict-titre')
    const geste = page.locator('.verdict-geste')
    let place: { y: number; height: number } | null = null
    for (const mot of ['J’entends une note', 'Dernière mesure : repincez', 'Un son sans note : repincez']) {
      await expect(oreille).toHaveText(mot, { timeout: 8000 })
      await expect(titre).toHaveText('Trop grave')
      // Au demi-pixel près : le titre peut être amené tout en haut.
      await expect(titre).toBeInViewport({ ratio: 0.99 })
      const boite = (await oreille.boundingBox())!
      if (ensemble) {
        await expect(oreille).toBeInViewport({ ratio: 1 })
        await expect(geste).toBeInViewport({ ratio: 1 })
      } else {
        // Le titre tout en haut, le geste a tout le reste de l'écran. La ligne du micro est juste au-dessus, hors de vue.
        expect(Math.abs((await titre.boundingBox())!.y), mot).toBeLessThanOrEqual(1)
        await expect(geste).toBeInViewport()
        await expect(oreille).not.toBeInViewport({ ratio: 0.5 })
      }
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

for (const police of ['', 'DejaVu Sans']) test(`la note change de plus de 150 centièmes d’un pincement à l’autre, police ${police || 'du poste'} : l’écran fait repincer la corde, puis dit dans quel sens elle est allée (Cédric)`, async ({ page }) => {
  await ecouter(page, [], { police })
  await corde(page, 5).click()
  const geste = page.locator('.verdict-geste')
  await jouer(page, { midi: 41.8, duree: 1.5 })
  await expect(geste).toHaveText(/^Posez la main/, { timeout: 8000 })
  await expect(page.locator('.cadran.fige')).toBeVisible()
  await jouer(page, { midi: 43.6, duree: 1.5 })
  await expect(geste).toHaveText(/^La note a beaucoup changé.*Ne tournez rien.*repincez la corde 5, la 2e en partant de la grosse\.$/, { timeout: 8000 })
  await expect(page.locator('.cadran.fige')).toBeVisible()
  await expect(geste).toBeInViewport({ ratio: 1 })
  // Même note au pincement suivant : ce qui a changé se dit, sans jurer que c'est la bonne corde, et la consigne garde sa condition.
  await jouer(page, { midi: 43.6, duree: 1.5 })
  await expect(geste).toHaveText(/^Si vous pincez la corde 5 depuis le début, elle a monté\. Encore loin.*S'il ne le dit pas, arrêtez/, { timeout: 8000 })
  await expect(page.locator('.cadran.fige')).toBeVisible()
  await expect(geste).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.verdict-titre')).toBeInViewport({ ratio: 1 })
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
