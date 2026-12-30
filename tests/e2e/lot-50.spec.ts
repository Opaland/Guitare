import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { MORCEAUX } from '../../src/core/morceaux'
import { deplier, expect, test, vraieGuitare } from './banc'
import { fauxMicro, microRefuse } from './faux-micro'
import { allongerLeSilence, ecouterLesAnnonces } from './lecteur'
import { appuyerSurLesTouches } from './touches'

const APPLI = 'Do Ré Mi Couleurs'
const UNE_LIGNE = 'morceaux/frere-jacques/ligne/2'

/** Tous les écrans, et leur titre de page attendu. */
const ECRANS: Record<string, string> = {
  '': APPLI,
  instruments: `Instruments · ${APPLI}`,
  guitare: `Accorder la guitare · ${APPLI}`,
  piano: `Quelle note je joue ? · Vérifier le piano · ${APPLI}`,
  'piano/controle': `Contrôler le clavier · Vérifier le piano · ${APPLI}`,
  jouer: `Jouer librement · ${APPLI}`,
  accords: `Accords magiques · ${APPLI}`,
  oreille: `L'ours et l'oiseau · Jeux d'oreille · ${APPLI}`,
  'oreille/echo': `L'écho · Jeux d'oreille · ${APPLI}`,
  'oreille/tambour': `Le tambour · Jeux d'oreille · ${APPLI}`,
  morceaux: `Jouer un morceau · ${APPLI}`,
  ...Object.fromEntries(MORCEAUX.map((m) => [`morceaux/${m.id}`, `${m.titre} · ${APPLI}`])),
  [UNE_LIGNE]: `Ligne 2 · Frère Jacques · ${APPLI}`,
  parents: `Coin des parents · ${APPLI}`,
  'parents/essai': `L'essai en famille · ${APPLI}`,
}

const enFocus = (page: Page) => page.locator(':focus')

/** Chaque focus reçu : ce qui est lu, et si une zone qui parle toute seule autour le dirait aussi. */
async function ecouterLeFocus(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { focus_: { texte: string; parle: boolean }[] }
    w.focus_ = []
    document.addEventListener('focusin', ({ target }) => {
      const e = target as HTMLElement
      // Un bouton qu'on atteint soi-même dans la zone n'est pas une annonce.
      if (e.getAttribute('tabindex') !== '-1') return
      const zone = e.closest('[aria-live], [role="status"], [role="alert"]')
      w.focus_.push({ texte: (e.textContent ?? '').trim(), parle: zone !== null && zone.getAttribute('aria-live') !== 'off' })
    })
  })
  return () => page.evaluate(() => (window as unknown as { focus_: { texte: string; parle: boolean }[] }).focus_)
}

test('la liste des écrans de ce fichier est entière', () => {
  const routes = [...readFileSync('src/App.tsx', 'utf8').matchAll(/route (?:===|!==) '([^']*)'/g)].map((m) => m[1]!)
  expect(routes.length).toBeGreaterThan(8)
  expect(routes.filter((r) => !(r in ECRANS))).toEqual([])
})

test('chaque écran a son titre de page, et le focus va à son h1 (#158)', async ({ page }) => {
  await vraieGuitare(page)
  await page.goto('./#/instruments')
  await expect(page.locator('h1')).toBeVisible()
  const vus = new Set<string>()
  for (const [route, titre] of Object.entries(ECRANS).sort(([a], [b]) => (a === 'instruments' ? 1 : b === 'instruments' ? -1 : 0))) {
    await page.evaluate((r) => { location.hash = `#/${r}` }, route)
    await expect(page, route).toHaveTitle(titre)
    await expect(page.locator('h1'), route).toBeFocused()
    expect(await page.evaluate(() => window.scrollY), route).toBe(0)
    vus.add(await page.title())
  }
  expect(vus.size).toBe(Object.keys(ECRANS).length)
})

test('à l’ouverture de l’application, le focus reste au navigateur (#158)', async ({ page }) => {
  for (const [route, attendu] of [['', APPLI], ['guitare', `La guitare-jouet · ${APPLI}`], ['parents/gommettes', `Coin des parents · ${APPLI}`]] as const) {
    await page.goto('about:blank')
    await page.goto(`./#/${route}`)
    await expect(page).toHaveTitle(attendu)
    await expect(page.locator('h1')).toBeVisible()
    await expect(enFocus(page)).toHaveCount(0)
  }
})

test('un lien suivi au clavier, puis « retour » du navigateur : le titre a le focus, son contour se voit, la page est en haut (#158)', async ({ page }) => {
  await page.goto('./')
  const lien = page.getByRole('link', { name: /Jouer un morceau/ })
  await lien.focus()
  await page.keyboard.press('Enter')
  const h1 = page.locator('h1')
  await expect(h1).toHaveText('Jouer un morceau')
  await expect(h1).toBeFocused()
  await expect(h1).toHaveCSS('outline-style', 'solid')
  await page.evaluate(() => window.scrollTo(0, 300))
  await page.goBack()
  await expect(h1).toHaveText(APPLI)
  await expect(h1).toBeFocused()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

test('un lien suivi au doigt : le titre a le focus, sans contour (#158)', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: /Jouer un morceau/ }).click()
  await expect(page.locator('h1')).toHaveText('Jouer un morceau')
  await expect(page.locator('h1')).toBeFocused()
  await expect(page.locator('h1')).toHaveCSS('outline-style', 'none')
})

test('un lien vers une carte du coin des parents : le focus va à cette carte, pas au haut de la page (#158)', async ({ page }) => {
  await page.goto('./#/instruments')
  await page.getByRole('link', { name: /Les dessins du piano/ }).click()
  await expect(page.locator('summary', { has: page.locator('#t-gommettes') })).toBeFocused()
  await expect(page.locator('#t-gommettes')).toBeInViewport()
})

for (const geste of ['au clavier', 'au doigt'] as const) {
  /** Active un bouton comme qui joue au clavier (ou au lecteur d'écran), ou comme un doigt. */
  const activer = async (page: Page, nom: string | RegExp) => {
    const bouton = page.getByRole('button', { name: nom })
    if (geste === 'au doigt') return bouton.click()
    await bouton.focus()
    await page.keyboard.press('Enter')
  }
  const muets = async (lire: () => Promise<{ texte: string; parle: boolean }[]>) => expect((await lire()).filter((f) => f.parle)).toEqual([])

  test(`${geste}, dernière note d’un morceau : le focus va à « Bravo ! », puis « Encore » le ramène à la partition (#158)`, async ({ page }) => {
    const lire = await ecouterLeFocus(page)
    await page.goto('./#/morceaux/coucou')
    const bravo = page.getByTestId('bravo')
    for (let i = 0; i < 60 && !(await bravo.isVisible()); i++) {
      const touche = page.locator('.touche.en-avant')
      if (geste === 'au doigt') await touche.click()
      else {
        await touche.focus()
        await page.keyboard.press('Enter')
      }
    }
    await expect(enFocus(page)).toHaveText('Bravo !')
    await expect(bravo).not.toHaveAttribute('aria-live', 'off')
    if (geste === 'au doigt') await expect(enFocus(page)).toHaveCSS('outline-style', 'none')
    await activer(page, /Encore/)
    await expect(page.getByTestId('partition')).toBeFocused()
    await muets(lire)
  })

  test(`${geste}, « C’est fait pour aujourd’hui » : le focus va à « C’est noté » (#158)`, async ({ page }) => {
    const lire = await ecouterLeFocus(page)
    await page.goto('./#/parents')
    await activer(page, 'C\'est fait pour aujourd\'hui')
    await expect(enFocus(page)).toHaveText(/C'est noté, à demain/)
    await expect(enFocus(page)).toBeInViewport()
    await activer(page, 'Voir la prochaine séance')
    await expect(page.locator('#t-seance')).toBeFocused()
    await muets(lire)
  })

  test(`${geste}, « C’est une vraie guitare », « Écouter la guitare », « Corde suivante » : le focus suit la consigne (#158)`, async ({ page }) => {
    const lire = await ecouterLeFocus(page)
    await fauxMicro(page, [{ midi: 40, debut: 0.6, duree: 1.6 }])
    await page.goto('./#/guitare')
    await page.locator('summary', { hasText: 'Un doute' }).click()
    await activer(page, /^C'est une vraie guitare/)
    await expect(enFocus(page)).toHaveText('Pas besoin d\'avoir l\'oreille')
    await expect(page).toHaveTitle(`Accorder la guitare · ${APPLI}`)
    await activer(page, 'Écouter la guitare')
    await expect(page.locator('.verdict-titre')).toBeFocused()
    const suivante = page.getByRole('button', { name: /^Corde suivante/ })
    await expect(suivante).toBeVisible()
    // La corde s'est tue : plus aucun verdict n'arrive, qui viendrait de lui-même à l'écran (#104).
    await expect(page.getByTestId('oreille')).toHaveText('Dernière mesure : repincez')
    await suivante.scrollIntoViewIfNeeded()
    await suivante.focus()
    // Plus bas dans la page, la consigne est au-dessus de l'écran : le focus ne doit pas y ramener qui voit.
    await page.locator('.page').evaluate((e) => { e.style.paddingBottom = '100vh' })
    await page.locator('.verdict-titre').evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().bottom + 120))
    await expect(page.locator('.verdict-titre')).not.toBeInViewport()
    await page.evaluate((doigt) => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent!.startsWith('Corde suivante'))!
      if (doigt) b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true }))
      b.click()
    }, geste === 'au doigt')
    await expect(page.locator('.corde-courante')).toContainText('Corde 5')
    await expect(enFocus(page)).toHaveClass(/verdict-titre/)
    await expect(page.locator('.verdict-titre')).not.toBeInViewport()
    await muets(lire)
    // La zone reparle aussitôt : le verdict suivant s'annonce tout seul.
    await expect(page.getByTestId('verdict')).toHaveAttribute('aria-live', 'polite')
  })

  test(`${geste}, « Écouter le clavier » : le focus va à la consigne, et y reste quand la note arrive (#158)`, async ({ page }) => {
    const lire = await ecouterLeFocus(page)
    await fauxMicro(page, [{ midi: 60, debut: 1.5 }])
    await page.goto('./#/piano')
    await activer(page, 'Écouter le clavier')
    await expect(page.getByTestId('note')).toBeFocused()
    await expect(page.getByTestId('note')).toHaveAccessibleName('Appuyez sur une touche')
    await expect(page.locator('.note-mot')).toBeVisible()
    await expect(page.getByTestId('note')).toBeFocused()
    await expect(page.getByTestId('note')).toHaveAttribute('aria-live', 'polite')
    await muets(lire)
  })
}

// Safari, à la fin de l'appui qui a fait disparaître la touche, rend le focus à la page. Imité ici pour les autres navigateurs.
test('le navigateur reprend le focus à la fin de l’appui : il est rendu à « Bravo ! », une fois, et l’appui suivant est libre (#158)', async ({ page }) => {
  await page.goto('./#/morceaux/coucou')
  await page.evaluate(() => {
    document.addEventListener('focusin', ({ target }) => queueMicrotask(() => (target as HTMLElement).blur()), { once: true })
  })
  const bravo = page.getByTestId('bravo')
  // Le clic de synthèse ne donne pas le focus à la touche : le premier « focusin » est celui de « Bravo ! ».
  for (let i = 0; i < 60 && !(await bravo.isVisible()); i++) {
    await page.locator('.touche.en-avant').evaluate((t: HTMLElement) => {
      t.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true }))
    })
  }
  await expect(enFocus(page)).toHaveText('Bravo !')
  await page.locator('h1').click()
  await expect(enFocus(page)).toHaveCount(0)
})

test('contrôle du clavier : le focus va de la consigne au bilan, puis revient à la consigne (#158)', async ({ page }) => {
  await fauxMicro(page, [])
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await expect(page.locator('p.consigne')).toBeFocused()
  await appuyerSurLesTouches(page)
  await expect(page.getByTestId('bilan').getByRole('heading', { level: 2 })).toBeFocused({ timeout: 15000 })
  await page.getByRole('button', { name: 'Recommencer' }).click()
  await expect(enFocus(page)).toHaveText('Sept touches, une minute')
})

test('micro refusé : le focus va à l’explication, puis reste au bouton pendant la demande (#158)', async ({ page }) => {
  await microRefuse(page)
  await page.goto('./#/piano')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await expect(enFocus(page)).toHaveText('Le micro est refusé')
  await page.evaluate(() => {
    MediaDevices.prototype.getUserMedia = () => new Promise(() => undefined)
  })
  await page.getByRole('button', { name: 'Réessayer' }).click()
  await expect(enFocus(page)).toHaveText('Autorisez le micro…')
})

test('l’essai et « Tout remettre à zéro » : le focus ne retombe pas sur la page (#158)', async ({ page }) => {
  await fauxMicro(page, [])
  await page.goto('./#/parents/essai')
  await page.getByRole('button', { name: 'Mesurer les cordes' }).click()
  await expect(page.getByTestId('corde-demandee')).toBeFocused()
  await page.getByRole('button', { name: 'Arrêter l\'écoute' }).click()
  await expect(page.locator('#t-cordes')).toBeFocused()
  await page.goto('./#/parents')
  await deplier(page, 'etoiles')
  await page.getByRole('button', { name: 'Tout remettre à zéro' }).click()
  await expect(enFocus(page)).toHaveText('Tout remettre à zéro')
  await expect(page.getByRole('status').filter({ hasText: 'Les étoiles et les séances cochées sont effacées.' })).toBeVisible()
})

test('au clavier d’ordinateur, la corde qu’on joue garde le focus d’une note à l’autre (#158)', async ({ page }) => {
  await page.goto('./#/morceaux/petit-train')
  // Un rappel d'abord : le doigt à côté de la corde, qui fait signe.
  await page.locator('.fil.muet').first().click()
  await expect(page.locator('.fil.en-avant')).toHaveAttribute('data-rappel', '1')
  const faites = page.locator('.ronde-faite')
  for (let i = 1; i <= 5; i++) {
    const corde = page.locator('.fil.en-avant')
    await corde.focus()
    const nom = await corde.getAttribute('aria-label')
    await page.keyboard.press('Enter')
    await expect(faites).toHaveCount(i)
    await expect(enFocus(page)).toHaveAttribute('aria-label', nom!)
  }
})

// —— Ce qui change pendant que la zone se tait (revue du passage, Inès) ——

test('la corde trop haute sonne déjà quand on touche « Écouter la guitare » : « Stop ! » se dit aussitôt, sans attendre que la zone reparle (règle 4)', async ({ page }) => {
  await vraieGuitare(page)
  // La zone ne reparlera pas de tout le test : ce qui se dit ne vient pas d'elle.
  await allongerLeSilence(page, 60_000)
  const { dites } = await ecouterLesAnnonces(page)
  await fauxMicro(page, [{ midi: 43, debut: 0 }])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await expect(page.locator('.verdict-titre')).toHaveText('Stop !', { timeout: 8000 })
  await expect.poll(async () => (await dites())[0]).toMatch(/^Stop ! .*[Dd]étendez-la tout de suite/)
  await expect(page.getByTestId('verdict')).toHaveAttribute('aria-live', 'off')
})

for (const [quoi, route, bouton, midi, dite] of [
  ['« Juste ! »', 'guitare', 'Écouter la guitare', 40, /^Juste ! .*Ne touchez plus à cette corde/],
  ['« Do, Juste »', 'piano', 'Écouter le clavier', 60, /^Do.* Juste/],
] as const) test(`${quoi} arrivé pendant que la zone se tait : redit une fois à son réveil`, async ({ page }) => {
  await vraieGuitare(page)
  await allongerLeSilence(page, 3000)
  const { dites } = await ecouterLesAnnonces(page)
  await fauxMicro(page, [{ midi, debut: 0 }])
  await page.goto(`./#/${route}`)
  await page.getByRole('button', { name: bouton }).click()
  await expect.poll(async () => (await dites()).filter((d) => dite.test(d)), { timeout: 10_000 }).toHaveLength(1)
  await page.waitForTimeout(800)
  expect((await dites()).filter((d) => dite.test(d))).toHaveLength(1)
})

test('rien de neuf pendant le silence : rien n’est redit', async ({ page }) => {
  await vraieGuitare(page)
  const { dites, titres } = await ecouterLesAnnonces(page)
  await fauxMicro(page, [])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await expect.poll(titres).toEqual(['Pincez la corde 6'])
  await expect(page.getByTestId('verdict')).toHaveAttribute('aria-live', 'polite')
  await page.waitForTimeout(300)
  expect(await dites()).toEqual([])
})

/** Deux cordes à la fois : « Deux sons ? Ne tournez rien… ». */
const douteux = (debut: number) => [48, 55].map((midi) => ({ midi, debut, duree: 1.2 }))

test('le bouton « C’est la corde 4 que je pince » disparaît à cause du son : le titre se lit, et le geste se dit', async ({ page }) => {
  await vraieGuitare(page)
  const { dites, titres, oublier } = await ecouterLesAnnonces(page)
  await fauxMicro(page, [{ midi: 50, debut: 0.8, duree: 1.5 }, ...douteux(5)])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await page.getByRole('button', { name: /^Corde 5,/ }).click()
  await page.getByRole('button', { name: 'C\'est la corde 4 que je pince' }).focus()
  await expect(page.getByTestId('oreille')).toHaveText('Dernière mesure : repincez', { timeout: 8000 })
  await oublier()
  await expect.poll(titres, { timeout: 8000 }).toEqual(['Deux sons ?'])
  await expect.poll(dites).toContainEqual(expect.stringMatching(/Ne tournez rien/))
})

test('« Est-ce une guitare-jouet ? » : une seule annonce à la troisième hésitation ; le bouton mène à la carte ; le son qui l’ôte dit le geste', async ({ page }) => {
  await vraieGuitare(page)
  const { dites, titres, oublier } = await ecouterLesAnnonces(page)
  await fauxMicro(page, [...douteux(1.5), ...douteux(4.5), ...douteux(7.5), { midi: 44.4, debut: 13, duree: 2 }])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await page.getByRole('button', { name: /^Corde 5,/ }).click()
  const question = page.getByTestId('verdict').getByRole('button', { name: 'Est-ce une guitare-jouet ?' })
  await expect(question).toBeVisible({ timeout: 12_000 })
  await expect.poll(async () => (await dites()).filter((d) => d.includes('Est-ce une guitare-jouet'))).toHaveLength(1)
  // Le long texte de la carte se lit en y allant, pas par-dessus le verdict.
  expect((await dites()).filter((d) => d.includes('Trois fois de suite'))).toEqual([])
  await question.click()
  await expect(page.getByTestId('issue-jouet').getByRole('heading')).toBeFocused()
  await expect(page.getByTestId('issue-jouet').getByRole('heading')).toBeInViewport({ ratio: 1 })
  await question.focus()
  await oublier()
  await expect.poll(titres, { timeout: 12_000 }).toEqual(['Trop grave'])
  await expect.poll(dites).toContainEqual(expect.stringMatching(/Tendez la corde/))
})
