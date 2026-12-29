import { expect, test, vraieGuitare } from './banc'
import { choisirLesGommettes } from './gommettes'

test('l’accueil mène au coin des parents, et le retour ramène à l’accueil', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { level: 1, name: 'Do Ré Mi Couleurs' })).toBeVisible()
  await page.getByRole('navigation', { name: 'Se repérer' }).getByRole('link', { name: 'Parents' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Coin des parents' })).toBeVisible()
  // Les gommettes sont pliées (lot 23) : un geste les ouvre.
  await page.locator('#t-gommettes').click()
  await expect(page.getByRole('img', { name: 'Do, rouge' }).first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Quoi de neuf ?' })).toBeVisible()
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Do Ré Mi Couleurs' })).toBeVisible()
})

test('tout ce qui se touche fait au moins 48 px de haut', async ({ page }) => {
  await vraieGuitare(page)
  // Un clavier appris : les morceaux portent alors des liens dans leurs phrases.
  await page.goto('./')
  await page.evaluate(() => localStorage.setItem('doremi.clavier', '{"hz":[277.2,307.6,343.2,370,420.1,468.9,520.3]}'))
  for (const route of ['', '#/instruments', '#/parents', '#/parents/essai', '#/morceaux', '#/piano', '#/guitare', '#/accords', '#/jouer', '#/oreille', '#/oreille/echo', '#/oreille/tambour', '#/morceaux/coucou']) {
    await page.goto(`./${route}`)
    await page.locator('h1').waitFor()
    await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true }))
    const cibles = page.locator('a, button, summary')
    for (let i = 0; i < (await cibles.count()); i++) {
      const boite = await cibles.nth(i).boundingBox()
      if (!boite) continue
      expect(boite.height, `${route} · ${await cibles.nth(i).innerText()}`).toBeGreaterThanOrEqual(48)
    }
  }
})

test('rien ne dépasse en largeur sur l’écran', async ({ page }) => {
  await vraieGuitare(page)
  for (const route of ['', '#/instruments', '#/parents', '#/parents/essai', '#/morceaux', '#/piano', '#/guitare', '#/accords', '#/jouer', '#/oreille', '#/oreille/echo', '#/oreille/tambour']) {
    await page.goto(`./${route}`)
    await page.locator('h1').waitFor()
    await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true }))
    // Comparé à la largeur demandée : sur un téléphone, `innerWidth` s'élargit avec ce qui dépasse.
    expect(await page.evaluate(() => document.documentElement.scrollWidth), route).toBeLessThanOrEqual(page.viewportSize()!.width)
  }
})

test('l’application s’installe : manifeste, icônes et service worker', async ({ page, request }) => {
  await page.goto('./')
  const manifeste = await (await request.get('./manifest.webmanifest')).json()
  expect(manifeste.display).toBe('standalone')
  for (const icone of manifeste.icons) expect((await request.get(`./${icone.src}`)).ok(), icone.src).toBe(true)
  await page.evaluate(() => navigator.serviceWorker.ready)
})

test('une fois ouverte, elle marche sans réseau', async ({ page, context }) => {
  await choisirLesGommettes({ page })
  await page.goto('./')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    // Le premier chargement n'est pas encore servi par le service worker.
    while (!navigator.serviceWorker.controller) await new Promise((r) => setTimeout(r, 50))
  })
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Do Ré Mi Couleurs' })).toBeVisible()
  await page.getByRole('navigation', { name: 'Se repérer' }).getByRole('link', { name: 'Parents' }).click()
  await expect(page.getByRole('heading', { name: 'Les gommettes' })).toBeVisible()
})

// Texte agrandi à 200 % (revue globale, M1).
const ROUTES_GRAND_TEXTE = ['', '#/instruments', '#/parents', '#/parents/essai', '#/parents/gommettes', '#/morceaux', '#/morceaux/coucou', '#/morceaux/petit-train', '#/piano', '#/piano/controle', '#/guitare', '#/accords', '#/accords/fa/guitare', '#/accords/sol/guitare', '#/jouer', '#/oreille', '#/oreille/echo', '#/oreille/tambour']

test('texte agrandi à 200 % (320 px) : aucune page ne dépasse en largeur, aucun texte ne sort de sa gommette', async ({ page }) => {
  await vraieGuitare(page)
  test.slow()
  await page.setViewportSize({ width: 320, height: 740 })
  const fautes: string[] = []
  for (const route of ROUTES_GRAND_TEXTE) {
    await page.goto(`./${route}`)
    await page.locator('h1').waitFor()
    await page.addStyleTag({ content: 'html { font-size: 32px; }' })
    // Tout déplié : une carte fermée cacherait ses propres débordements (lot 23).
    await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true }))
    fautes.push(
      ...(await page.evaluate((r) => {
        const out: string[] = []
        if (document.documentElement.scrollWidth > 320) {
          const large = [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > 321).slice(0, 4)
          out.push(`${r} : ${document.documentElement.scrollWidth} px (${large.map((e) => `${e.tagName}.${e.className}`).join(', ')})`)
        }
        const ronde = document.querySelector('.ronde-magique')
        if (ronde && ronde.scrollWidth > ronde.clientWidth + 1) out.push(`${r} : la ronde sort de sa carte`)
        for (const g of document.querySelectorAll('.gommette, .pastille, .ronde')) {
          if (g.scrollWidth > g.clientWidth + 1 || g.scrollHeight > g.clientHeight + 1) out.push(`${r} : texte hors de ${g.className} ${g.textContent}`)
        }
        return out
      }, route)),
    )
  }
  expect(fautes).toEqual([])
})

test('un lien suivi avant que l’écran soit prêt n’est pas perdu (CI du lot 22)', async ({ page }) => {
  // L'adresse change dès que le premier écran est dessiné, avant que quoi que ce soit d'autre ne tourne.
  await page.addInitScript(() => {
    if (location.hash !== '#/') return
    const guetteur = new MutationObserver(() => {
      if (!document.querySelector('h1')) return
      guetteur.disconnect()
      location.hash = '#/morceaux'
      // Le message du navigateur part tout de suite ici ; sur iPhone, il a devancé l'abonnement de l'écran.
      window.dispatchEvent(new HashChangeEvent('hashchange'))
      window.addEventListener('hashchange', (e) => e.stopImmediatePropagation(), { capture: true, once: true })
    })
    guetteur.observe(document, { childList: true, subtree: true })
  })
  await page.goto('./#/')
  await expect(page).toHaveURL(/#\/morceaux$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Jouer un morceau' })).toBeVisible()
})
