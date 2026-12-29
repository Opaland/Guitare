import type { Page } from '@playwright/test'
import { deplier, expect, test, vraieGuitare } from './banc'
import { choisirLesGommettes } from './gommettes'

/** Lot 41 (#123) : au coin des parents, l'essentiel d'abord ; le détail se déplie, rien ne se perd. */

const seance = (page: Page) => page.getByTestId('seance-du-jour')
const agrandir = (page: Page, texte: number) => page.addStyleTag({ content: `html { font-size: ${texte}% !important; }` })
/** Les mots qui se lisent vraiment : `innerText` saute ce qui est plié. */
const mots = (e: HTMLElement) => (e.innerText.match(/\S*[\p{L}\d]\S*/gu) ?? []).length

// Avant le lot 41 : 388 mots ; 3144, 3290 et 9495 px. Un tiers de mots en moins fait 258.
for (const [largeur, hauteur, texte, haut] of [[390, 844, 100, 2100], [360, 640, 100, 2200], [360, 640, 200, 6000]] as const) {
  test(`à l’ouverture (${largeur} × ${hauteur}, texte à ${texte} %) : un tiers de mots en moins, et une page bien plus courte`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await page.goto('./#/parents')
    await expect(seance(page)).toBeVisible()
    await agrandir(page, texte)
    const lus = await page.locator('main').evaluate(mots)
    // Une page vide serait courte aussi : la séance du jour, elle, se lit en entier.
    expect(lus).toBeGreaterThan(150)
    expect(lus).toBeLessThanOrEqual(258)
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(haut)
  })
}

test('hors de la séance du jour, le coin des parents tient en 150 mots, quelle que soit la famille', async ({ page }) => {
  await vraieGuitare(page)
  await choisirLesGommettes({ page })
  await page.goto('./#/parents')
  for (const faites of ['[]', '[1,2]', '[1,2,3,4,5,6,7,8]']) {
    await page.evaluate((f) => localStorage.setItem('doremi.seances', f), faites)
    await page.reload()
    await expect(seance(page)).toBeVisible()
    expect((await page.locator('main').evaluate(mots)) - (await seance(page).evaluate(mots)), faites).toBeLessThanOrEqual(150)
  }
})

test('la séance du jour reste en premier et entière, sans rien déplier : matériel, étapes, « C’est fait »', async ({ page }) => {
  await page.goto('./#/parents')
  await expect(page.locator('main .carte').first()).toHaveAttribute('data-testid', 'seance-du-jour')
  await expect(seance(page).getByText('Il vous faut')).toBeVisible()
  await expect(seance(page).locator('.etapes-seance li')).toHaveCount(3)
  for (const etape of await seance(page).locator('.etapes-seance li').all()) await expect(etape).toBeVisible()
  await expect(seance(page).getByRole('button', { name: 'C\'est fait pour aujourd\'hui' })).toBeVisible()
  await expect(seance(page).locator('details')).toHaveCount(0)
  // Il manque du matériel : la carte juste après dit où en choisir une autre (critère de Samia).
  const suivante = page.locator('main .carte').nth(1)
  await expect(suivante.getByRole('heading', { name: 'Les huit séances' })).toBeVisible()
  await expect(suivante.getByText(/Il vous manque du matériel/)).toBeVisible()
})

/** Chaque carte pliée, et tout ce qu'on y règle ou ouvre. */
const REGLAGES: readonly [string, readonly string[]][] = [
  ['seances', ['Ouvrir la séance 1, Coucou !', 'Ouvrir la séance 8, Le concert', 'Séance 1, Coucou ! : à faire', 'Séance 8, Le concert : à faire']],
  ['gommettes', ['Mon piano : ronds et lapins', 'Sept gommettes', 'Mon piano a déjà ses couleurs']],
  ['essai', ['Faire l\'essai']],
  ['conseils', []],
  ['installer', []],
  ['etoiles', ['Tout remettre à zéro']],
  ['neuf', ['Les versions précédentes']],
  ['sons', ['tonejs-instruments', 'CC BY 3.0']],
]
const reglage = (page: Page, nom: string) =>
  page.locator('button, a, summary, label').and(page.getByLabel(nom, { exact: true }).or(page.getByText(nom, { exact: true })))

test('au toucher, chaque réglage est à un geste : la carte s’ouvre, et il se touche', async ({ page }) => {
  await choisirLesGommettes({ page })
  await page.goto('./#/parents')
  await seance(page).waitFor()
  // Une carte ajoutée un jour doit entrer dans la liste.
  expect(await page.locator('details.repli h2').evaluateAll((l) => l.map((h) => h.id.slice(2)))).toEqual(REGLAGES.map(([id]) => id))
  for (const [id, noms] of REGLAGES) {
    const dedans = page.locator('details.repli', { has: page.locator(`#t-${id}`) }).locator('.dedans')
    await expect(dedans, id).toBeHidden()
    await deplier(page, id)
    await expect(dedans, id).toBeVisible()
    for (const nom of noms) await reglage(page, nom).click({ trial: true })
  }
})

test('au clavier aussi : Entrée ouvre chaque carte, Tab atteint chaque réglage', async ({ page, browserName }) => {
  await choisirLesGommettes({ page })
  await page.goto('./#/parents')
  await seance(page).waitFor()
  const atteints = new Set<string>()
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press('Tab')
    const { noms, pliee, fin } = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement
      const texte = (n: Element | null | undefined) => (n?.textContent ?? '').replace(/\s+/g, ' ').trim()
      return {
        noms: [e.getAttribute('aria-label') ?? '', texte(e), texte(e.closest('label')), e.querySelector('h2')?.id ?? ''],
        pliee: e.matches('.repli:not([open]) > summary'),
        fin: Boolean(e.closest('.barre')),
      }
    })
    if (fin) break
    for (const n of noms) atteints.add(n)
    if (pliee) await page.keyboard.press('Enter')
  }
  // Safari ne passe pas sur les liens avec Tab, sauf réglage du téléphone ou de l'ordinateur.
  const liens = ['Faire l\'essai', 'tonejs-instruments', 'CC BY 3.0']
  // Un groupe de choix ne prend qu'un Tab : les flèches vont de l'un à l'autre.
  const attendus = REGLAGES.flatMap(([id, noms]) => [`t-${id}`, ...noms]).filter((n) => n !== 'Mon piano : ronds et lapins' && !(browserName === 'webkit' && liens.includes(n)))
  expect(attendus.filter((n) => !atteints.has(n))).toEqual([])
  await page.getByRole('radio', { name: 'Sept gommettes' }).focus()
  await page.keyboard.press('ArrowUp')
  await expect(page.getByRole('radio', { name: /Mon piano/ })).toBeChecked()
})

test('un lien profond n’ouvre que la carte demandée', async ({ page }) => {
  await vraieGuitare(page)
  for (const route of ['parents/gommettes', 'parents/gommettes-guitare', 'parents/gommettes?de=morceaux']) {
    await page.goto('./')
    await page.getByTestId('annonce').waitFor()
    await page.goto(`./#/${route}`)
    await expect(page.locator(route.includes('guitare') ? '#t-gommettes-guitare' : '#t-gommettes'), route).toBeInViewport()
    expect(await page.locator('details.repli[open] > summary h2').evaluateAll((l) => l.map((h) => h.id)), route).toEqual(['t-gommettes'])
  }
})

test('un choix qui n’a pas pu être gardé se lit sans rien déplier de plus', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('plein', 'QuotaExceededError') }
  })
  await page.goto('./#/parents')
  await expect(page.getByTestId('rien-garde')).toBeVisible()
  await deplier(page, 'gommettes')
  await page.getByRole('radio', { name: 'Sept gommettes' }).click()
  await expect(page.getByTestId('reperes-non-gardes')).toBeVisible()
})

test('320 px et texte à 200 % : aucun mot coupé, carte pliée ou ouverte, et rien ne dépasse', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./#/parents')
  await seance(page).waitFor()
  await agrandir(page, 200)
  const coupes = () =>
    page.locator('main').evaluate((main) => {
      const fautes: string[] = []
      const marche = document.createTreeWalker(main, NodeFilter.SHOW_TEXT)
      for (let t = marche.nextNode() as Text | null; t; t = marche.nextNode() as Text | null) {
        if (!t.parentElement!.checkVisibility()) continue
        for (const mot of t.data.matchAll(/[^\s-]+/g)) {
          const plage = document.createRange()
          plage.setStart(t, mot.index)
          plage.setEnd(t, mot.index + mot[0].length)
          if (new Set([...plage.getClientRects()].map((r) => Math.round(r.top))).size > 1) fautes.push(mot[0])
        }
      }
      return fautes
    })
  const depasse = () => page.evaluate(() => document.documentElement.scrollWidth)
  expect(await coupes()).toEqual([])
  expect(await depasse()).toBeLessThanOrEqual(320)
  for (const [id] of REGLAGES) await deplier(page, id)
  expect(await coupes()).toEqual([])
  expect(await depasse()).toBeLessThanOrEqual(320)
})
