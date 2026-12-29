import { readFileSync } from 'node:fs'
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

/** Les mots écrits sur deux lignes, coupés en leur milieu ; un trait d'union, lui, peut finir une ligne. */
const motsCoupes = (page: Page) =>
  page.locator('main').evaluate((main) => {
    const fautes: string[] = []
    const marche = document.createTreeWalker(main, NodeFilter.SHOW_TEXT)
    for (let t = marche.nextNode() as Text | null; t; t = marche.nextNode() as Text | null) {
      if (!t.parentElement!.checkVisibility()) continue
      for (const mot of t.data.matchAll(/[^\s-]+/g)) {
        const plage = document.createRange()
        plage.setStart(t, mot.index)
        plage.setEnd(t, mot.index + mot[0].length)
        const morceaux = [...plage.getClientRects()]
        if (new Set(morceaux.map((r) => Math.round(r.top))).size > 1) fautes.push(`${mot[0]} (${morceaux.map((r) => Math.round(r.width)).join(' + ')} px)`)
      }
    }
    return fautes
  })

// Chaque famille a ses titres et ses phrases : le piano seul ne montrait ni « gommettes », ni « l'accompagnez. ».
for (const reperes of ['piano', 'gommettes'] as const) {
  for (const guitare of ['jouet', 'vraie'] as const) {
    test(`320 px et texte à 200 % (${reperes}, guitare ${guitare}) : aucun mot coupé, carte pliée ou ouverte, à chaque séance`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 })
      if (reperes === 'gommettes') await choisirLesGommettes({ page })
      if (guitare === 'vraie') await vraieGuitare(page)
      await page.goto('./#/parents')
      await seance(page).waitFor()
      await agrandir(page, 200)
      // La police large d'un poste sans police arrondie (celle de la CI) : « gommettes » et « instruments » n'y tenaient pas.
      await page.addStyleTag({ content: "body { font-family: 'DejaVu Sans', sans-serif !important; }" })
      const verifier = async (ou: string) => {
        expect.soft(await motsCoupes(page), ou).toEqual([])
        expect(await page.evaluate(() => document.documentElement.scrollWidth), ou).toBeLessThanOrEqual(320)
      }
      await verifier('plié')
      for (const [id] of REGLAGES) await deplier(page, id)
      if (reperes === 'gommettes') await page.locator('.mes-couleurs > summary').click()
      await verifier('déplié')
      for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
        await page.getByRole('button', { name: new RegExp(`^Ouvrir la séance ${n},`) }).click()
        await expect(seance(page)).toContainText(`n° ${n} sur 8`)
        await verifier(`séance ${n}`)
      }
    })
  }
}

/** La ligne qui se lit sous le titre d'une carte pliée. */
const resume = (page: Page, id: string) => page.locator('summary', { has: page.locator(`#t-${id}`) }).locator('small')
/** Le texte exact, aux espaces insécables près. */
const seul = (texte: string) => new RegExp(`^${texte.replace(/[.?]/g, '\\$&').replace(/ /g, '\\s')}$`)

test('résumé des huit séances : le compte est juste, et après « à demain » il ne propose plus d’en choisir une autre', async ({ page }) => {
  await page.goto('./#/parents')
  const autre = 'Il vous manque du matériel ? Choisissez-en une autre.'
  await expect(resume(page, 'seances')).toHaveText(seul(autre))
  for (const [faites, compte] of [['[1]', '1 faite sur 8.'], ['[1,4,6]', '3 faites sur 8.'], ['[1,2,3,4,5,6,7,8]', '8 faites sur 8.']] as const) {
    await page.evaluate((f) => localStorage.setItem('doremi.seances', f), faites)
    await page.reload()
    await expect(resume(page, 'seances')).toHaveText(seul(`${compte} ${autre}`))
  }
  await page.evaluate(() => localStorage.setItem('doremi.seances', '[1,4]'))
  await page.reload()
  await seance(page).getByRole('button', { name: 'C\'est fait pour aujourd\'hui' }).click()
  await expect(seance(page)).toContainText('à demain')
  await expect(resume(page, 'seances')).toHaveText(seul('3 faites sur 8.'))
  // Une séance rouverte quand même : il peut de nouveau manquer du matériel.
  await seance(page).getByRole('button', { name: 'Voir la prochaine séance' }).click()
  await expect(resume(page, 'seances')).toHaveText(seul(`3 faites sur 8. ${autre}`))
})

test('résumé de « Repartir de zéro » : « effacées » seulement après l’effacement, et seulement ce qui l’est', async ({ page }) => {
  await page.goto('./#/parents')
  await page.evaluate(() => localStorage.setItem('doremi.seances', '[1]'))
  await page.reload()
  const carte = page.locator('details.repli', { has: page.locator('#t-etoiles') })
  await expect(resume(page, 'etoiles')).toBeVisible()
  await deplier(page, 'etoiles')
  await expect(carte).not.toContainText(/effacé/)
  // Le petit frère ou la petite sœur : dit une fois, pas dans le résumé et de nouveau dessous.
  expect((await carte.innerText()).match(/petit frère/g)).toHaveLength(1)
  await page.getByRole('button', { name: 'Tout remettre à zéro' }).click()
  await expect(resume(page, 'etoiles')).toHaveText(seul('Étoiles et séances effacées.'))
  // Les réglages, eux, restent : « tout » serait faux.
  await expect(carte).not.toContainText('Tout est effacé')
})

test('résumé de « Quoi de neuf ? » : le titre de la dernière version du journal', async ({ page }) => {
  await page.goto('./#/parents')
  const [, titre] = /^## \S+ — \S+ — (.+)$/m.exec(readFileSync('CHANGELOG.md', 'utf8'))!
  await expect(resume(page, 'neuf')).toBeVisible()
  expect((await resume(page, 'neuf').innerText()).replace(/\s/g, ' ')).toBe(titre)
})

test('sans déplier : l’auteur et la licence des sons, et l’installation à faire', async ({ page }) => {
  await page.goto('./#/parents')
  await expect(resume(page, 'sons')).toBeVisible()
  await expect(resume(page, 'sons')).toContainText('Nicholaus P. Brosowsky')
  await expect(resume(page, 'sons')).toContainText('CC BY 3.0')
  await expect(resume(page, 'installer')).toBeVisible()
  await expect(resume(page, 'installer')).toContainText('Installez-la')
  // Un compte écrit à la main ment dès qu'un conseil s'ajoute.
  await expect(resume(page, 'conseils')).toHaveText('Conseils courts, pour vous.')
})

test('iPhone, application installée : les étoiles de Safari ne suivent pas, lu sans déplier, avant et après l’effacement', async ({ browser, baseURL }) => {
  const contexte = await browser.newContext({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', baseURL })
  const page = await contexte.newPage()
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
  await page.goto('./#/parents')
  const ligne = resume(page, 'etoiles')
  await expect(page.locator('details.repli[open]')).toHaveCount(0)
  await expect(ligne).toBeVisible()
  await expect(ligne).toContainText(/étoiles gagnées dans Safari avant l'installation ne sont pas reprises/)
  await deplier(page, 'etoiles')
  await page.getByRole('button', { name: 'Tout remettre à zéro' }).click()
  await expect(ligne).toContainText(/^Étoiles et séances effacées\. Les étoiles gagnées dans Safari/)
  await contexte.close()
})
