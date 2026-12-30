import type { Page } from '@playwright/test'
import { expect, test } from './banc'
import { fauxMicro } from './faux-micro'
import { choisirLesGommettes } from './gommettes'
import { appuyerSurLesTouches, SEPT_TOUCHES } from './touches'

test.beforeEach(choisirLesGommettes)

/** Les sept touches, chacune à son écart de la note juste. */
const gamme = (ecarts: readonly number[]) => SEPT_TOUCHES.map((m, i) => m + ecarts[i % ecarts.length]!)
/** La police de la CI, plus large que celle d'ici. */
const dejavu = (page: Page) => page.addStyleTag({ content: "body { font-family: 'DejaVu Sans' !important }" })
const PROFIL = '{"hz":[277.2,307.6,343.2,370,420.1,468.9,520.3]}'

for (const police of ['', 'DejaVu Sans']) {
  for (const [quand, notes] of [
    ['à la première touche', [{ midi: 62 }]],
    ['après deux touches', [{ midi: 60, debut: 0.3, duree: 1 }, { midi: 62, debut: 1.9, duree: 1 }, { midi: 69, debut: 3.5 }]],
  ] as const) {
    test(`contrôle, 360 × 640${police && `, ${police}`} : le doute ${quand}, son geste et la touche demandée se voient ensemble (#136)`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 640 })
      await fauxMicro(page, [...notes])
      await page.goto('./#/piano/controle')
      if (police) await dejavu(page)
      await page.getByRole('button', { name: 'Écouter le clavier' }).click()
      const oui = page.getByRole('button', { name: 'Oui, c\'est bien cette touche' })
      await expect(oui).toBeVisible({ timeout: 15_000 })
      // Avant tout toucher, qui ferait défiler tout seul.
      await expect(oui).toBeInViewport({ ratio: 0.99 })
      await expect(page.getByText(/J'entends un/)).toBeInViewport({ ratio: 1 })
      await expect(page.getByTestId('consigne').locator('.consigne')).toBeInViewport({ ratio: 1 })
      await expect(page.locator('.clavier .touche.en-avant')).toBeInViewport({ ratio: 1 })
      for (const b of await page.getByTestId('consigne').getByRole('button').all()) {
        expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(48)
        // Un mot ne se coupe pas : il déborderait, et rien ne déborde.
        expect(await b.evaluate((e) => [getComputedStyle(e).overflowWrap, e.scrollWidth <= e.clientWidth])).toEqual(['normal', true])
      }
    })
  }

  test(`contrôle, 360 px${police && `, ${police}`} : sous les ronds, un signe et ses mots, jamais un nombre ni un mot coupé (#136)`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await fauxMicro(page, [])
    await page.goto('./#/piano/controle')
    if (police) await dejavu(page)
    await page.getByRole('button', { name: 'Écouter le clavier' }).click()
    await appuyerSurLesTouches(page, gamme([0, 0.2, -0.2]))
    await expect(page.getByTestId('bilan')).toBeVisible({ timeout: 25_000 })
    const avancement = page.getByRole('region', { name: 'Avancement du contrôle' })
    await expect(avancement).not.toContainText(/\d/)
    await expect(avancement.locator('.etapes li > span:last-child')).toHaveText(['✓', '↑', '↓', '✓', '↑', '↓', '✓'])
    await expect(avancement.getByTestId('legende').locator('span')).toHaveText(['✓ juste', '↑ un peu haut', '↓ un peu bas'])
    for (const [nom, mot] of [['Do', 'juste'], ['Ré', 'un peu haut'], ['Mi', 'un peu bas']]) await expect(avancement.getByRole('listitem', { name: `${nom} : ${mot}`, exact: true })).toBeVisible()
    // Les sept ronds sur une rangée ; chaque mot de la légende tient sur sa ligne, dans l'écran.
    const hauts = await avancement.locator('.etapes li').evaluateAll((l) => new Set(l.map((e) => Math.round(e.getBoundingClientRect().top))).size)
    expect(hauts).toBe(1)
    for (const mot of await avancement.getByTestId('legende').locator('span').all()) {
      const b = (await mot.boundingBox())!
      expect(b.height).toBeLessThan(30)
      expect(b.x).toBeGreaterThanOrEqual(0)
      expect(b.x + b.width).toBeLessThanOrEqual(360)
    }
  })

  for (const [largeur, hauteur, taille] of [[360, 640, 100], [320, 568, 100], [640, 360, 100], [844, 390, 100], [360, 640, 200]] as const) {
    // À 200 %, « Écouter » est déjà sous l'écran, et les deux issues l'une sur l'autre.
    const gros = taille > 100
    test(`clavier appris, son non reconnu, ${largeur} × ${hauteur} à ${taille} %${police && `, ${police}`} : l’aide prend la place de la phrase, rien ne bouge sous le doigt (#137)`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: hauteur })
      await page.addInitScript((p) => localStorage.setItem('doremi.clavier', p), PROFIL)
      await fauxMicro(page, [{ midi: 67.2 }])
      await page.goto('./#/morceaux/coucou')
      if (police) await dejavu(page)
      if (gros) await page.addStyleTag({ content: `html { font-size: ${taille}% !important }` })
      await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
      await expect(page.getByTestId('entendu')).toContainText('ne ressemble à aucune touche')
      const aide = page.getByTestId('refaire-controle')
      const ecouter = page.getByRole('button', { name: 'Écouter' })
      await expect(aide).toHaveCount(0)
      const avant = (await ecouter.boundingBox())!
      await expect(aide).toBeVisible({ timeout: 12_000 })
      const note = page.getByTestId('partition').locator('.ronde-active')
      await expect(note).toBeInViewport({ ratio: 1 })
      await expect(page.locator('.clavier .touche.en-avant')).toBeInViewport({ ratio: 1 })
      await expect(aide).toContainText('Son inconnu.')
      const refaire = aide.getByRole('link', { name: 'Refaire le contrôle' })
      const aLEcran = aide.getByRole('button', { name: 'Jouer à l’écran' })
      for (const cible of [aLEcran, refaire]) await expect(cible).toBeInViewport({ ratio: 1 })
      for (const cible of [aLEcran, refaire]) expect((await cible.boundingBox())!.height).toBeGreaterThanOrEqual(48)
      if (!gros) {
        expect(await page.evaluate(() => window.scrollY)).toBe(0)
        const apres = (await ecouter.boundingBox())!
        expect(Math.abs(apres.y - avant.y)).toBeLessThanOrEqual(1)
        for (const cible of [aLEcran, refaire]) {
          const b = (await cible.boundingBox())!
          expect(b.y + b.height).toBeLessThanOrEqual(apres.y)
        }
      }
      await expect(refaire).toHaveAttribute('href', '#/piano/controle?de=morceaux%2Fcoucou')
      await aLEcran.click()
      await expect(aide).toHaveCount(0)
      // Le micro est rendu, et la touche de l'écran fait avancer.
      await expect(page.getByTestId('entendu')).toHaveCount(0)
      if (gros) return
      await expect(note).toBeInViewport({ ratio: 1 })
      const sol = page.locator('.clavier button.en-avant')
      await expect(sol).toBeInViewport({ ratio: 1 })
      await sol.click()
      await expect(page.locator('.clavier button.en-avant')).toHaveAccessibleName(/^Mi/)
    })
  }
}

test('clavier appris : l’aide s’efface dès que la touche est reconnue (#137)', async ({ page }) => {
  await page.addInitScript((p) => localStorage.setItem('doremi.clavier', p), PROFIL)
  await fauxMicro(page, [{ midi: 67.2, duree: 9 }, { midi: 68.2, debut: 11, duree: 0.8 }])
  await page.goto('./#/morceaux/coucou')
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect(page.getByTestId('refaire-controle')).toBeVisible({ timeout: 10_500 })
  await expect(page.getByTestId('refaire-controle')).toHaveCount(0, { timeout: 6_000 })
})

test('clavier appris, 320 × 568 : même avant tout son, « Écouter » ne bouge pas quand l’aide arrive (#137)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.addInitScript((p) => localStorage.setItem('doremi.clavier', p), PROFIL)
  await fauxMicro(page, [])
  await page.goto('./#/morceaux/coucou')
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect(page.getByTestId('entendu')).toContainText('aucune note')
  const ecouter = page.getByRole('button', { name: 'Écouter' })
  const avant = (await ecouter.boundingBox())!
  await expect(page.getByTestId('refaire-controle')).toContainText('Aucune note.', { timeout: 12_000 })
  expect(Math.abs((await ecouter.boundingBox())!.y - avant.y)).toBeLessThanOrEqual(1)
})

test('clavier appris, 640 × 360 à 200 % : la page glisse pour l’aide sans perdre la note, et revient à la bonne touche (#137)', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 })
  await page.addInitScript((p) => localStorage.setItem('doremi.clavier', p), PROFIL)
  await fauxMicro(page, [{ midi: 67.2, duree: 10 }, { midi: 68.2, debut: 12, duree: 0.8 }])
  await page.goto('./#/morceaux/coucou')
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  const y = () => page.evaluate(() => window.scrollY)
  await expect(page.getByTestId('entendu')).toBeVisible()
  expect(await y()).toBe(0)
  await expect(page.getByTestId('refaire-controle')).toBeVisible({ timeout: 12_000 })
  expect(await y()).toBeGreaterThan(0)
  await expect(page.locator('.ronde-active')).toBeInViewport({ ratio: 1 })
  await expect(page.getByTestId('refaire-controle')).toHaveCount(0, { timeout: 8_000 })
  await expect.poll(y).toBe(0)
})

for (const [la, dit] of [[null, true], ['452.1', false]] as const) {
  test(`clavier appris, ${la ? 'La du clavier' : 'La de référence'} : « Écouter » ${dit ? 'joue les notes justes, on le dit' : 'joue à sa hauteur, on ne dit pas le contraire'} (#138)`, async ({ page }) => {
    await page.addInitScript(([p, l]) => {
      localStorage.setItem('doremi.clavier', p!)
      if (l) localStorage.setItem('doremi.la', l)
    }, [PROFIL, la])
    await page.goto('./#/morceaux/coucou')
    const texte = page.getByTestId('clavier-appris')
    await expect(texte).toContainText('je reconnais ses touches')
    await expect(texte.getByText('joue les notes justes')).toHaveCount(dit ? 1 : 0)
  })
}

test('clavier appris : pas d’aide pendant « Écouter » (#137)', async ({ page }) => {
  await page.addInitScript((p) => localStorage.setItem('doremi.clavier', p), PROFIL)
  await fauxMicro(page, [])
  await page.goto('./#/morceaux/a-la-claire-fontaine')
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await page.getByRole('button', { name: 'Écouter' }).click()
  await page.waitForTimeout(9_500)
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible()
  await expect(page.getByTestId('refaire-controle')).toHaveCount(0)
})

for (const [sens, signe] of [['haut', 1], ['bas', -1]] as const) {
  test(`piano presque un quart de ton trop ${sens} : on l’apprend au contrôle, et « Coucou ! » avance encore quand il a dérivé (#138)`, async ({ page }) => {
    test.setTimeout(75_000)
    await fauxMicro(page, [])
    await page.goto('./#/piano/controle')
    await page.getByRole('button', { name: 'Écouter le clavier' }).click()
    await appuyerSurLesTouches(page, gamme([0.47 * signe]))
    const bilan = page.getByTestId('bilan')
    await expect(bilan).toContainText(`un peu trop ${sens} partout`, { timeout: 25_000 })
    await expect(bilan.getByTestId('au-micro')).toContainText('le micro risque de prendre une touche pour sa voisine')
    await bilan.getByRole('button', { name: 'Apprendre ce clavier tel qu\'il est' }).click()
    await expect(bilan.getByTestId('clavier-appris')).toContainText('reconnaît maintenant ses touches')
    await expect(bilan.getByTestId('au-micro')).toHaveCount(0)
    // Un autre jour, six centièmes plus loin : la note juste la plus proche n'est plus la bonne.
    await fauxMicro(page, [67, 64, 67, 64, 67, 67, 64].map((m, i) => ({ midi: m + 0.53 * signe, debut: 0.5 + i * 1.1, duree: 0.6 })))
    await page.goto('./#/morceaux/coucou')
    await page.reload()
    await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
    await expect(page.getByTestId('bravo')).toBeVisible({ timeout: 20_000 })
  })
}

test('piano à peine décalé : les morceaux marcheront au micro, rien à apprendre (#138)', async ({ page }) => {
  await fauxMicro(page, [])
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await appuyerSurLesTouches(page, gamme([0.2]))
  const bilan = page.getByTestId('bilan')
  await expect(bilan.getByTestId('au-micro')).toContainText('le micro reconnaîtra ses touches', { timeout: 25_000 })
  await expect(bilan.getByRole('button', { name: /^Apprendre/ })).toHaveCount(0)
})

test('vraie guitare : accordée sur le piano décalé, plus rien à apprendre pour les morceaux (#138)', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('doremi.guitare', 'vraie'))
  await fauxMicro(page, [])
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await appuyerSurLesTouches(page, gamme([0.47]))
  const bilan = page.getByTestId('bilan')
  const apprendre = bilan.getByRole('button', { name: /^Apprendre/ })
  await expect(apprendre).toBeVisible({ timeout: 25_000 })
  await bilan.getByRole('button', { name: 'Accorder la guitare sur ce clavier' }).click()
  await expect(bilan.getByTestId('au-micro')).toContainText('le micro reconnaîtra ses touches')
  await expect(apprendre).toHaveCount(0)
})

/** Joue les sept touches et rend le bilan. */
async function controler(page: Page, ecarts: readonly number[]) {
  await fauxMicro(page, [])
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await appuyerSurLesTouches(page, gamme(ecarts))
  const bilan = page.getByTestId('bilan')
  await expect(bilan).toBeVisible({ timeout: 25_000 })
  return bilan
}

test('vraie guitare, ancien clavier encore en mémoire : accorder ne promet rien pour les morceaux ; l’ancien oublié, si (#138)', async ({ page }) => {
  await page.addInitScript((p) => {
    localStorage.setItem('doremi.guitare', 'vraie')
    localStorage.setItem('doremi.clavier', p)
  }, PROFIL)
  const bilan = await controler(page, [0.47])
  await bilan.getByRole('button', { name: 'Accorder la guitare sur ce clavier' }).click()
  await expect(bilan.getByTestId('ancien-clavier')).toBeVisible()
  await expect(bilan).not.toContainText('le micro reconnaîtra ses touches')
  await expect(bilan.getByRole('button', { name: 'Apprendre ce clavier à la place de l’ancien' })).toBeVisible()
  await bilan.getByRole('button', { name: 'Oublier l\'ancien clavier' }).click()
  await expect(bilan.getByTestId('au-micro')).toContainText('le micro reconnaîtra ses touches')
})

test('une seule touche très décalée : le bilan la nomme, propose d’apprendre, et ne se contredit pas (#138)', async ({ page }) => {
  const bilan = await controler(page, [0.45, 0, 0, 0, 0, 0, 0])
  await expect(bilan.getByRole('heading')).toHaveText('Votre clavier est assez juste, sauf le Do')
  await expect(bilan).toContainText('Le Do sonne trop haut.')
  await expect(bilan).not.toContainText('convient très bien')
  await expect(bilan).toHaveClass(/alerte/)
  await expect(bilan.getByTestId('au-micro')).toContainText('risque de prendre une touche pour sa voisine')
  // Aucune touche trop basse : la légende n'en parle pas.
  await expect(page.getByTestId('legende').locator('span')).toHaveText(['✓ juste', '↑ un peu haut'])
  await bilan.getByRole('button', { name: 'Apprendre ce clavier tel qu\'il est' }).click()
  await expect(bilan.getByTestId('clavier-appris')).toContainText('ne sonnera pas tout à fait comme votre clavier.')
  await expect(bilan).not.toContainText('jouer juste avec la guitare')
})

test('clavier juste : rien de plus à dire sur le micro (#138)', async ({ page }) => {
  const bilan = await controler(page, [0])
  await expect(bilan.getByRole('heading')).toHaveText('Votre clavier est juste')
  await expect(bilan).toHaveClass(/reussite/)
  await expect(bilan.getByTestId('au-micro')).toHaveCount(0)
  await expect(page.getByTestId('legende').locator('span')).toHaveText(['✓ juste'])
})

test('clavier transposé : le micro prendra chaque touche pour une autre, et la guitare n’ira pas avec (#138)', async ({ page }) => {
  // Un demi-ton plus haut : les sept mesures se confirment une à une.
  await fauxMicro(page, [])
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await appuyerSurLesTouches(page, gamme([1]))
  const bilan = page.getByTestId('bilan')
  await expect(bilan.getByTestId('au-micro')).toHaveText('Tel quel, dans les morceaux, le micro prendra chaque touche pour une autre note.')
  await bilan.getByRole('button', { name: 'Apprendre ce clavier tel qu\'il est' }).click()
  await expect(bilan.getByTestId('clavier-appris')).toContainText('il ne pourra pas jouer juste avec la guitare')
})

for (const ancien of [false, true]) {
  test(`deux touches trop proches pour être apprises, mais près de leur note${ancien ? ', ancien clavier en mémoire' : ''} : le refus ne dit pas que le micro ne suivra pas (#138)`, async ({ page }) => {
    if (ancien) await page.addInitScript((p) => localStorage.setItem('doremi.clavier', p), PROFIL)
    const bilan = await controler(page, [0.3, 0.3, 0.3, -0.28, 0, 0, 0])
    const refus = bilan.getByTestId('refus-clavier')
    await expect(refus).toContainText('ne peut pas être appris')
    await expect(refus).not.toContainText('ne peut pas être suivi')
    if (ancien) {
      await expect(refus).not.toContainText('reconnaîtra ses touches')
      await bilan.getByRole('button', { name: 'Oublier l\'ancien clavier' }).click()
    }
    await expect(refus).toContainText('le micro reconnaîtra ses touches')
  })
}

for (const police of ['', 'DejaVu Sans']) {
  test(`contrôle à 200 %, 360 px${police && `, ${police}`} : les signes grossissent, les sept ronds et « Recommencer » tiennent (#136)`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    const bilan = await controler(page, [0, 0.2, -0.2])
    if (police) await dejavu(page)
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    const etapes = page.locator('.etapes li')
    expect(await etapes.locator('> span:last-child').evaluateAll((l) => l.every((e) => parseFloat(getComputedStyle(e).fontSize) > 28 && e.scrollWidth <= e.parentElement!.clientWidth))).toBe(true)
    expect(await etapes.evaluateAll((l) => new Set(l.map((e) => Math.round(e.getBoundingClientRect().top))).size)).toBe(1)
    // Le mot sur une seule ligne : il n'est pas coupé.
    const lignes = await bilan.getByRole('button', { name: 'Recommencer' }).evaluate((e) => {
      const r = document.createRange()
      r.selectNodeContents(e)
      return [r.getClientRects().length, e.scrollWidth <= e.clientWidth]
    })
    expect(lignes).toEqual([1, true])
  })
}
