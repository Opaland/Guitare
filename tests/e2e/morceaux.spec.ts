import type { Page } from '@playwright/test'
import { expect, test, vraieGuitare } from './banc'
import { fauxMicro, jouer, microRefuse } from './faux-micro'
import { morceau } from '../../src/core/morceaux'
import { choisirLesGommettes } from './gommettes'

// Ces parcours portent sur les sept gommettes ; le piano de la famille est dans reperes.spec.ts.
test.beforeEach(choisirLesGommettes)

const active = (page: Page) => page.getByTestId('partition').locator('[aria-current="step"]')

async function ouvrirCoucou(page: Page) {
  await page.goto('./')
  await page.getByRole('link', { name: /Jouer un morceau/ }).click()
  await page.getByRole('link', { name: /^Coucou !/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Coucou !' })).toBeVisible()
}

test('Coucou ! à l’écran : on suit les couleurs jusqu’au « Bravo ! », et l’étoile reste', async ({ page }) => {
  await ouvrirCoucou(page)
  const clavier = page.getByRole('group', { name: 'Le clavier à l\'écran' })
  await expect(active(page)).toHaveAccessibleName('Sol, bleu')
  for (const touche of ['Sol, bleu', 'Mi, jaune', 'Sol, bleu', 'Mi, jaune', 'Sol, bleu', 'Sol, bleu']) {
    await clavier.getByRole('button', { name: touche }).click()
  }
  await expect(active(page)).toHaveAccessibleName('Mi, jaune, longue')
  await clavier.getByRole('button', { name: 'Mi, jaune' }).click()
  await expect(page.getByTestId('bravo')).toContainText('Bravo !')
  await expect(page.getByRole('link', { name: 'Le suivant' })).toHaveAttribute('href', '#/morceaux/mi-re-do')
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page.getByRole('link', { name: 'Coucou !, 1 étoile' })).toBeVisible()
})

test('une fausse touche ne fait rien : pas d’avance, pas de message d’erreur', async ({ page }) => {
  await ouvrirCoucou(page)
  const clavier = page.getByRole('group', { name: 'Le clavier à l\'écran' })
  await clavier.getByRole('button', { name: 'Do, rouge' }).click()
  await clavier.getByRole('button', { name: 'Fa, vert' }).click()
  await expect(active(page)).toHaveAccessibleName('Sol, bleu')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await clavier.getByRole('button', { name: 'Sol, bleu' }).click()
  await expect(active(page)).toHaveAccessibleName('Mi, jaune, longue')
})

test('« Encore ! » remet le morceau au début', async ({ page }) => {
  await ouvrirCoucou(page)
  const clavier = page.getByRole('group', { name: 'Le clavier à l\'écran' })
  for (const touche of ['Sol, bleu', 'Mi, jaune', 'Sol, bleu', 'Mi, jaune', 'Sol, bleu', 'Sol, bleu', 'Mi, jaune']) {
    await clavier.getByRole('button', { name: touche }).click()
  }
  await page.getByRole('button', { name: 'Encore !' }).click()
  await expect(active(page)).toHaveAccessibleName('Sol, bleu')
  await expect(page.getByTestId('bravo')).toHaveCount(0)
})

test('« Écouter » fait défiler les notes puis rend la main au début', async ({ page }) => {
  await ouvrirCoucou(page)
  await page.getByRole('button', { name: 'Écouter' }).click()
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible()
  await expect(active(page)).toHaveAccessibleName('Mi, jaune, longue')
  await expect(page.getByRole('button', { name: 'Écouter' })).toBeVisible({ timeout: 15_000 })
  await expect(active(page)).toHaveAccessibleName('Sol, bleu')
})

test('sur le vrai clavier : le micro suit l’enfant, note répétée comprise, jusqu’au « Bravo ! »', async ({ page }) => {
  // Coucou ! : sol mi | sol mi | sol sol mi — avec une fausse note au milieu.
  const jouees = [67, 64, 67, 65, 64, 67, 67, 64]
  await fauxMicro(page, jouees.map((midi, i) => ({ midi, debut: 0.5 + i * 1.1, duree: 0.6 })))
  await ouvrirCoucou(page)
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect(page.getByText('J\'écoute le clavier.')).toBeVisible()
  await expect(page.getByTestId('bravo')).toContainText('Bravo !', { timeout: 20_000 })
})

test('à la guitare : on touche les cordes à l’écran, la grosse puis la fine', async ({ page }) => {
  await page.goto('./#/morceaux/grosse-voix-petite-voix')
  const cordes = page.getByRole('group', { name: 'Les cordes de la guitare' })
  // Six cordes dessinées, comme sur la guitare ; seules les deux du morceau se touchent.
  await expect(cordes.locator('.fil')).toHaveCount(6)
  await expect(cordes.getByRole('button')).toHaveCount(2)
  // Les quatre autres sont plus fines : elles ne prennent pas la place d'une corde à toucher.
  for (const muette of await cordes.locator('.fil.muet').all()) expect((await muette.boundingBox())!.height).toBeLessThanOrEqual(24)
  await expect(cordes.locator('.fil.muet')).toHaveCount(4)
  // La petite corde de Mi ne vaut pas pour la grosse.
  await cordes.getByRole('button', { name: /^Corde 1, Mi/ }).click()
  await expect(active(page)).toHaveAccessibleName('Mi grave, jaune')
  for (const n of [6, 6, 1, 1, 6, 1, 6]) await cordes.getByRole('button', { name: new RegExp(`^Corde ${n}, Mi`) }).click()
  await expect(page.getByTestId('bravo')).toBeVisible()
})

test('écran de l’enfant : touches, cordes et gros boutons font au moins 48 px sur 64, même à 360 px de large', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  for (const id of ['frere-jacques', 'petit-train']) {
    await page.goto(`./#/morceaux/${id}`)
    await page.locator('h1').waitFor()
    const cibles = page.locator('.clavier button, .manche button, .boutons.centre .bouton')
    expect(await cibles.count()).toBeGreaterThan(2)
    for (let i = 0; i < (await cibles.count()); i++) {
      const b = (await cibles.nth(i).boundingBox())!
      expect(Math.min(b.width, b.height), id).toBeGreaterThanOrEqual(48)
      expect(Math.max(b.width, b.height), id).toBeGreaterThanOrEqual(64)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  }
})

test('un doigt posé sur une touche noire joue la blanche qui est dessous, dans les morceaux et les accords (revue globale, P3)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await ouvrirCoucou(page)
  // Plus aucune touche noire n'est une cible.
  await expect(page.locator('.clavier button.noire')).toHaveCount(0)
  await expect(page.locator('.clavier .noire')).toHaveCount(4)
  // Coucou ! commence par Sol. Le doigt tombe en haut de la touche de Sol, sur la noire voisine (Sol dièse).
  const sol = (await page.getByRole('button', { name: 'Sol, bleu' }).boundingBox())!
  const noire = (await page.locator('.clavier .noire').nth(3).boundingBox())!
  const x = (Math.max(sol.x, noire.x) + Math.min(sol.x + sol.width, noire.x + noire.width)) / 2
  expect(x).toBeGreaterThan(noire.x)
  await page.mouse.click(x, noire.y + noire.height / 2)
  await expect(active(page)).toHaveAccessibleName('Mi, jaune, longue')
  // Même chose sur les accords, où le clavier a sept touches.
  await page.goto('./#/accords')
  await expect(page.locator('.clavier button.noire')).toHaveCount(0)
  const cibles = page.locator('.clavier button')
  await expect(cibles).toHaveCount(7)
  for (const b of await cibles.all()) {
    const boite = (await b.boundingBox())!
    expect(boite.width).toBeGreaterThanOrEqual(48)
    expect(boite.height).toBeGreaterThanOrEqual(64)
  }
})

const MORCEAUX = ['coucou', 'mi-re-do', 'au-clair-de-la-lune', 'ah-vous-dirai-je-maman', 'frere-jacques', 'ode-a-la-joie', 'vive-le-vent', 'a-la-claire-fontaine', 'jai-du-bon-tabac', 'fais-dodo-colas', 'dodo-lenfant-do', 'dansons-la-capucine', 'ainsi-font', 'il-etait-une-bergere', 'le-bon-roi-dagobert', 'grosse-voix-petite-voix', 'escalier-trois-cordes', 'petit-train']

// Par quatre au plus : douze morceaux d'affilée frôlaient la limite de temps sous WebKit (CI du lot 16).
const PAR_QUATRE = [0, 4, 8, 12, 16].map((i) => MORCEAUX.slice(i, i + 4))
if (PAR_QUATRE.flat().length !== MORCEAUX.length) throw new Error('un morceau échappe aux parcours : ajoutez un groupe')

// Téléphone droit, très petit écran (320 px) et téléphone couché (640 × 360) : revue du lot 6.
for (const [largeur, hauteur] of [[360, 640], [390, 664], [320, 568], [640, 360]] as const) for (const groupe of PAR_QUATRE) {
  test(`petit téléphone (${largeur} × ${hauteur}) : du début à la fin de ${groupe.join(', ')}, la note à jouer et sa cible sont à l’écran ensemble`, async ({ page }) => {
    test.slow()
    await page.setViewportSize({ width: largeur, height: hauteur })
    for (const id of groupe) {
      await page.goto(`./#/morceaux/${id}`)
      await page.locator('h1').waitFor()
      const cible = page.locator('.touche.blanche.en-avant, .fil.en-avant')
      const bravo = page.getByTestId('bravo')
      // « Écouter » est entier à l'écran, et rien ne défile de côté.
      await expect(page.getByRole('button', { name: 'Écouter' }), id).toBeInViewport({ ratio: 1 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${id} : rien ne dépasse en largeur`).toBeLessThanOrEqual(largeur)
      let pas = 0
      for (; pas < 100 && !(await bravo.isVisible()); pas++) {
        const ou = `${id}, note ${pas + 1}`
        await expect(cible, ou).toHaveCount(1)
        await expect(active(page), `${ou} : la note`).toBeInViewport({ ratio: 1 })
        await expect(cible, `${ou} : la cible`).toBeInViewport({ ratio: 1 })
        expect(await page.evaluate(() => window.scrollY), ou).toBe(0)
        const b = (await cible.boundingBox())!
        // WebKit arrondit au 1/64 de pixel : à 320 px de large, six touches de 48 px mesurent 47,98.
        expect(Math.min(b.width, b.height), ou).toBeGreaterThanOrEqual(47.9)
        expect(Math.max(b.width, b.height), ou).toBeGreaterThanOrEqual(64)
        const avant = await active(page).evaluate((e) => e.parentElement!.innerHTML)
        await cible.click()
        // La partition a bougé (note suivante) ou le morceau est fini.
        await expect.poll(async () => (await bravo.isVisible()) || (await active(page).evaluate((e) => e.parentElement!.innerHTML).catch(() => '')) !== avant, { message: ou }).toBe(true)
      }
      expect(pas, `${id} : joué jusqu’au bout`).toBeGreaterThan(3)
      await expect(bravo, id).toBeVisible()
      // « Encore ! » et « Le suivant » se voient sans faire défiler (revue globale, P4).
      await expect(bravo.getByRole('button', { name: 'Encore !' }), id).toBeInViewport({ ratio: 1 })
      const suivant = bravo.getByRole('link', { name: 'Le suivant' })
      if (await suivant.count()) await expect(suivant, id).toBeInViewport({ ratio: 1 })
      for (const b of await bravo.locator('.bouton').all()) expect((await b.boundingBox())!.height, id).toBeGreaterThanOrEqual(60)
    }
  })
}

for (const [id, bouton] of [['coucou', 'Jouer sur le vrai clavier'], ['petit-train', 'Jouer sur la vraie guitare'], ['frere-jacques', 'Jouer sur le vrai clavier']] as const) {
  test(`au vrai instrument (${id}) : la note à jouer est à l’écran dès que le micro écoute`, async ({ page }) => {
    await vraieGuitare(page)
    await page.setViewportSize({ width: 360, height: 640 })
    await fauxMicro(page, [])
    await page.goto(`./#/morceaux/${id}`)
    await page.getByRole('button', { name: bouton }).click()
    await expect(page.getByText(/^J'écoute/)).toBeVisible()
    await expect(active(page)).toBeInViewport({ ratio: 1 })
    await expect(page.getByTestId('entendu')).toBeInViewport({ ratio: 1 })
  })
}

test('l’instrument ne bouge pas sous le doigt entre la première et la dernière ligne', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/morceaux/coucou')
  const clavier = page.getByRole('group', { name: 'Le clavier à l\'écran' })
  const haut = async () => (await clavier.boundingBox())!.y
  const depart = await haut()
  for (const touche of ['Sol, bleu', 'Mi, jaune', 'Sol, bleu', 'Mi, jaune', 'Sol, bleu', 'Sol, bleu']) {
    await clavier.getByRole('button', { name: touche }).click()
    expect(await haut()).toBe(depart)
  }
  await expect(active(page)).toHaveAccessibleName('Mi, jaune, longue')
})

test('micro ouvert mais muet sur un morceau : le geste « Réessayer » existe, se voit, et relance l’écoute', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.addInitScript(() => {
    const vrai = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime')!
    const w = window as unknown as { gele: boolean }
    w.gele = true
    Object.defineProperty(BaseAudioContext.prototype, 'currentTime', {
      configurable: true,
      get(this: BaseAudioContext) {
        return w.gele ? 0 : (vrai.get!.call(this) as number)
      },
    })
  })
  await fauxMicro(page, [])
  await page.goto('./#/morceaux/coucou')
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  const reessayer = page.getByRole('alert').getByRole('button', { name: 'Réessayer' })
  await expect(reessayer).toBeVisible({ timeout: 8000 })
  await expect(reessayer).toBeInViewport({ ratio: 1 })
  await page.evaluate(() => ((window as unknown as { gele: boolean }).gele = false))
  await reessayer.click()
  await expect(page.getByText(/^J'écoute/)).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('micro refusé sur un morceau : l’alerte se montre une fois, puis la page ne saute plus sous le doigt', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await microRefuse(page)
  await page.goto('./#/morceaux/coucou')
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect(page.getByRole('alert').getByRole('button', { name: 'Réessayer' })).toBeInViewport({ ratio: 1 })
  // Le parent remonte sur la partition ; l'enfant joue à l'écran : la note reste visible.
  await page.evaluate(() => window.scrollTo({ top: 0 }))
  const clavier = page.getByRole('group', { name: 'Le clavier à l\'écran' })
  for (const touche of ['Sol, bleu', 'Mi, jaune', 'Sol, bleu']) {
    await clavier.getByRole('button', { name: touche }).click()
    await expect(active(page)).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
  }
  // « Écouter » est plus bas : on y descend, et c'est le doigt qui décide, pas l'alerte.
  const ecouter = page.getByRole('button', { name: 'Écouter' })
  await ecouter.scrollIntoViewIfNeeded()
  const ou = await page.evaluate(() => window.scrollY)
  await ecouter.click()
  await page.getByRole('button', { name: 'Stop' }).click()
  expect(await page.evaluate(() => window.scrollY)).toBe(ou)
})

test('quitter un morceau rend le micro', async ({ page }) => {
  await fauxMicro(page, [])
  await ouvrirCoucou(page)
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect(page.getByText('J\'écoute le clavier.')).toBeVisible()
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Jouer un morceau' })).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { fauxFlux: MediaStream }).fauxFlux.getTracks()[0]!.readyState)).toBe('ended')
})

// —— Revue de personas du lot 3 ——

test('« Stop » coupe vraiment le son, et quitter l’écran aussi', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { arretsImmediats: number }
    w.arretsImmediats = 0
    window.addEventListener('doremi:coupure', (e) => (w.arretsImmediats += (e as CustomEvent<number>).detail))
  })
  const arrets = () => page.evaluate(() => (window as unknown as { arretsImmediats: number }).arretsImmediats)
  await page.goto('./#/morceaux/frere-jacques')
  await page.getByRole('button', { name: 'Écouter' }).click()
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible()
  expect(await arrets()).toBe(0)
  await page.getByRole('button', { name: 'Stop' }).click()
  // 32 notes étaient programmées : toutes sont coupées.
  expect(await arrets()).toBeGreaterThanOrEqual(30)
  await page.getByRole('button', { name: 'Écouter' }).click()
  const avant = await arrets()
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Jouer un morceau' })).toBeVisible()
  expect(await arrets()).toBeGreaterThan(avant)
})

test('Frère Jacques sur un petit téléphone : la note à jouer et sa touche tiennent ensemble à l’écran', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/morceaux/frere-jacques')
  const clavier = page.getByRole('group', { name: 'Le clavier à l\'écran' })
  const jouer = ['Do, rouge', 'Ré, orange', 'Mi, jaune', 'Do, rouge', 'Do, rouge', 'Ré, orange', 'Mi, jaune', 'Do, rouge', 'Mi, jaune', 'Fa, vert', 'Sol, bleu', 'Mi, jaune', 'Fa, vert', 'Sol, bleu']
  for (const [i, touche] of jouer.entries()) {
    if (i % 4 === 0) {
      const note = (await active(page).boundingBox())!
      const cible = (await clavier.getByRole('button', { name: touche }).boundingBox())!
      expect(note.y, `note ${i}`).toBeGreaterThanOrEqual(0)
      expect(cible.y + cible.height, `touche ${i}`).toBeLessThanOrEqual(640)
      expect(await page.evaluate(() => window.scrollY)).toBe(0)
    }
    await clavier.getByRole('button', { name: touche }).click()
  }
  // La cinquième ligne a six notes : elle tient sur une seule rangée. Un rond, la montée du Sol grave au La (#179) et son mot
  // font 122 px ; repliée, elle en ferait au moins 157. La ligne qui vient de partir (`.partie`) n'est pas celle qu'on mesure.
  const jouee = page.getByTestId('partition').locator('.ligne:not(.partie)').first()
  await expect(jouee.locator('.ronde')).toHaveCount(6)
  await expect(jouee.locator('.ronde-active')).toHaveCount(1)
  expect((await jouee.boundingBox())!.height).toBeLessThan(140)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
})

test('une petite étoile s’allume à chaque ligne terminée', async ({ page }) => {
  await page.goto('./#/morceaux/frere-jacques')
  const clavier = page.getByRole('group', { name: 'Le clavier à l\'écran' })
  await expect(page.getByRole('img', { name: '0 ligne sur 8' })).toBeVisible()
  for (const touche of ['Do, rouge', 'Ré, orange', 'Mi, jaune', 'Do, rouge']) await clavier.getByRole('button', { name: touche }).click()
  await expect(page.getByRole('img', { name: '1 ligne sur 8' })).toBeVisible()
})

test('à la vraie guitare : la petite corde de Mi ne vaut pas pour la grosse, et le parent lit la note entendue', async ({ page }) => {
  await vraieGuitare(page)
  await fauxMicro(page, [0, 1, 2, 3].map((i) => ({ midi: 64, debut: 0.4 + i * 1.1, duree: 0.7 })))
  await page.goto('./#/morceaux/grosse-voix-petite-voix')
  await page.getByRole('button', { name: 'Jouer sur la vraie guitare' }).click()
  await expect(page.getByTestId('entendu')).toContainText('j’entends Mi (jaune)')
  await page.waitForTimeout(4000)
  await expect(active(page)).toHaveAccessibleName('Mi grave, jaune')
})

test('après « Stop », le micro réentend tout de suite', async ({ page }) => {
  await fauxMicro(page, [{ midi: 67, debut: 3 }])
  await page.goto('./#/morceaux/coucou')
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await page.getByRole('button', { name: 'Écouter' }).click()
  await page.getByRole('button', { name: 'Stop' }).click()
  // Sans la correction, l'écoute restait coupée pendant toute la durée du morceau (plus de 8 s).
  await expect(active(page)).toHaveAccessibleName('Mi, jaune, longue', { timeout: 6000 })
})

// —— Lot 8 : un second repère que la couleur (issue 23) ——

test('sans les couleurs (écran en gris), la note à jouer se retrouve : même signe sur la partition et sur la touche, et la touche est encadrée', async ({ page }) => {
  await page.goto('./#/morceaux/ah-vous-dirai-je-maman')
  await page.addStyleTag({ content: 'html { filter: grayscale(1); }' })
  const touches = page.getByRole('group', { name: 'Le clavier à l\'écran' }).getByRole('button')
  // Six touches, six signes différents.
  const signes = await touches.locator('svg.signe').evaluateAll((s) => s.map((x) => x.getAttribute('data-signe')))
  expect(new Set(signes).size).toBe(6)
  expect(signes).toEqual(['rond', 'triangle', 'carré', 'étoile', 'cœur', 'lune'])
  // Do do sol sol la la sol : on joue en ne regardant que le signe de la note entourée.
  for (let i = 0; i < 7; i++) {
    const signe = await active(page).locator('svg.signe').getAttribute('data-signe')
    const cible = touches.filter({ has: page.locator(`svg.signe[data-signe="${signe}"]`) })
    await expect(cible).toHaveCount(1)
    // La touche à jouer est aussi encadrée : un repère de position, visible en gris.
    await expect(cible).toHaveClass(/en-avant/)
    // Le signe se voit vraiment, sur la partition comme sur la touche.
    await expect(active(page).locator('svg.signe')).toBeVisible()
    await expect(cible.locator('svg.signe')).toBeVisible()
    await expect(page.locator('.clavier .en-avant')).toHaveCount(1)
    await cible.click()
  }
  await expect(active(page)).toHaveAccessibleName('Fa, vert')
})

test('à la guitare aussi : chaque corde à toucher porte le signe de sa note', async ({ page }) => {
  await page.goto('./#/morceaux/escalier-trois-cordes')
  const cordes = page.getByRole('group', { name: 'Les cordes de la guitare' }).getByRole('button')
  expect(await cordes.locator('svg.signe').evaluateAll((s) => s.map((x) => x.getAttribute('data-signe')))).toEqual(['cœur', 'croix', 'carré'])
  const signe = await active(page).locator('svg.signe').getAttribute('data-signe')
  await expect(cordes.filter({ has: page.locator(`svg.signe[data-signe="${signe}"]`) })).toHaveClass(/en-avant/)
  await expect(active(page).locator('svg.signe')).toBeVisible()
  for (const s of await cordes.locator('svg.signe').all()) await expect(s).toBeVisible()
})

test('sur le vrai clavier (360 × 640) : la touche à jouer reste montrée à sa place, sans se toucher, à l’écran avec la note', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await fauxMicro(page, [{ midi: 60, debut: 1.5, duree: 0.6 }])
  await page.goto('./#/morceaux/frere-jacques')
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect(page.getByText('J\'écoute le clavier.')).toBeVisible()
  const clavier = page.getByRole('group', { name: 'La touche à jouer, sur le vrai clavier' })
  await expect(clavier.getByRole('button')).toHaveCount(0)
  const cible = clavier.locator('.en-avant')
  await expect(cible).toHaveCount(1)
  await expect(cible.locator('svg.signe')).toHaveAttribute('data-signe', 'rond')
  await expect(cible.locator('svg.signe')).toBeVisible()
  await expect(cible).toBeInViewport({ ratio: 1 })
  await expect(active(page)).toBeInViewport({ ratio: 1 })
  await expect(page.getByText('J\'écoute le clavier.')).toBeInViewport({ ratio: 1 })
  // Le Do est entendu : la touche montrée passe au Ré.
  await expect(cible.locator('svg.signe')).toHaveAttribute('data-signe', 'triangle')
})

test('sur la vraie guitare : la corde à pincer reste montrée, sans se toucher, et tout tient à l’écran d’un petit téléphone', async ({ page }) => {
  await vraieGuitare(page)
  await page.setViewportSize({ width: 360, height: 640 })
  // Grosse voix, petite voix : deux fois la grosse corde, puis la fine.
  await fauxMicro(page, [{ midi: 40, debut: 1.5, duree: 0.7 }, { midi: 40, debut: 2.7, duree: 0.7 }])
  await page.goto('./#/morceaux/grosse-voix-petite-voix')
  await page.getByRole('button', { name: 'Jouer sur la vraie guitare' }).click()
  const manche = page.getByRole('group', { name: 'La corde à pincer, sur la vraie guitare' })
  await expect(manche.getByRole('button')).toHaveCount(0)
  await expect(manche.locator('.fil.en-avant .gommette.ours')).toHaveCount(1)
  await expect(manche.locator('.fil.en-avant')).toBeInViewport({ ratio: 1 })
  await expect(active(page)).toBeInViewport({ ratio: 1 })
  await expect(page.getByTestId('entendu')).toBeInViewport({ ratio: 1 })
  // Les deux Mi graves entendus, c'est la corde fine qui est montrée.
  await expect(manche.locator('.fil.en-avant .gommette.ours')).toHaveCount(0, { timeout: 8000 })
  await expect(manche.locator('.fil.en-avant')).toHaveCount(1)
})

test('sur un piano-jouet appris : « Coucou ! » se joue avec ses touches telles qu’elles sonnent (lot 11)', async ({ page }) => {
  // Le jouet : la touche Sol sonne 68,2 (presque Sol♯), la touche Mi 64,7 (presque Fa).
  const jouees = [68.2, 64.7, 68.2, 64.7, 68.2, 68.2, 64.7]
  await fauxMicro(page, jouees.map((midi, i) => ({ midi, debut: 0.5 + i * 1.1, duree: 0.6 })))
  await page.goto('./')
  await page.evaluate(() => localStorage.setItem('doremi.clavier', '{"hz":[277.2,307.6,343.2,370,420.1,468.9,520.3]}'))
  await page.goto('./#/morceaux/coucou')
  await expect(page.getByTestId('clavier-appris')).toContainText('appris tel qu\'il est')
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect(page.getByTestId('bravo')).toContainText('Bravo !', { timeout: 20_000 })
})

test('sans clavier appris, les sons du piano-jouet ne font pas avancer « Coucou ! »', async ({ page }) => {
  await fauxMicro(page, [68.2, 64.7, 68.2].map((midi, i) => ({ midi, debut: 0.5 + i * 1.1, duree: 0.6 })))
  await page.goto('./#/morceaux/coucou')
  await expect(page.getByTestId('clavier-appris')).toHaveCount(0)
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect(page.getByTestId('entendu')).toContainText('j’entends Fa', { timeout: 8000 })
  await expect(active(page)).toHaveAccessibleName('Sol, bleu')
  // Le parent n'est pas laissé devant un écran muet : le contrôle du clavier est à un geste (revue de Tonton Marc).
  await expect(page.getByTestId('vers-controle').getByRole('link', { name: 'Contrôlez le clavier' })).toHaveAttribute('href', '#/piano/controle?de=morceaux%2Fcoucou', { timeout: 12_000 })
  // Au micro, le clavier dessiné est une image : les touches qui ne sont pas à jouer sont estompées (revue du lot 8).
  const opacites = await page.locator('.clavier .touche.blanche').evaluateAll((ts) => ts.map((t) => [t.classList.contains('en-avant'), getComputedStyle(t).opacity]))
  expect(opacites.filter(([vif]) => vif)).toEqual([[true, '1']])
  expect(opacites.filter(([vif]) => !vif).every(([, o]) => o === '0.45')).toBe(true)
  await page.getByRole('button', { name: 'Revenir à l\'instrument à l\'écran' }).click()
  expect(await page.locator('.clavier .touche.blanche').first().evaluate((t) => getComputedStyle(t).opacity)).toBe('1')
})

// —— Lot 9b ——

test('un doigt posé pendant « Écouter » arrête la démonstration et joue : jamais un toucher sans réponse (revue globale, P5)', async ({ page }) => {
  await page.goto('./#/morceaux/coucou')
  await page.getByRole('button', { name: 'Écouter' }).click()
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible()
  await page.getByRole('group', { name: 'Le clavier à l\'écran' }).getByRole('button', { name: 'Sol, bleu' }).dispatchEvent('pointerdown')
  // La démonstration s'est arrêtée, et sa touche a compté : on en est à la deuxième note.
  await expect(page.getByRole('button', { name: 'Écouter' })).toBeVisible()
  await expect(active(page)).toHaveAccessibleName(/^Mi, jaune/)
  await expect(page.locator('.touche.blanche.en-avant')).toHaveAccessibleName('Mi, jaune')
  await expect(page.locator('.ronde-faite')).toHaveCount(1)
})

test('Coucou ! : une ligne finie glisse et s’efface, la partition ne redessine pas la même image (revue du lot 6)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/morceaux/coucou')
  const partition = page.getByTestId('partition')
  await expect(partition.locator('.lignes')).toHaveAttribute('data-premiere', '0')
  await expect(partition.locator('.ligne.partie')).toHaveCount(0)
  expect(await partition.locator('.lignes').evaluate((e) => getComputedStyle(e).animationName)).toBe('none')
  // On joue la première ligne, note après note.
  const premiereLigne = await partition.locator('.ligne').first().locator('.ronde').count()
  for (let i = 0; i < premiereLigne; i++) await page.locator('.touche.blanche.en-avant').click()
  await expect(partition.locator('.lignes')).toHaveAttribute('data-premiere', '1')
  // La ligne faite est encore là, en train de partir vers le haut, hors de la lecture d'écran.
  await expect(partition.locator('.ligne.partie')).toHaveCount(1)
  await expect(partition.locator('.ligne.partie')).toHaveAttribute('aria-hidden', 'true')
  expect(await partition.locator('.lignes').evaluate((e) => getComputedStyle(e).animationName)).toBe('glisse')
  // Toujours deux lignes à jouer, et une seule note active.
  await expect(partition.locator('.ligne:not(.partie)')).toHaveCount(2)
  await expect(active(page)).toHaveCount(1)
})

test('à chaque ligne finie, la partition glisse de nouveau : un vrai mouvement vers le haut (relecture du lot 9b)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/morceaux/frere-jacques')
  const lignes = page.getByTestId('partition').locator('.lignes')
  const finirLaLigne = async (numero: number) => {
    for (let i = 0; i < 12 && (await lignes.getAttribute('data-premiere')) !== `${numero}`; i++) await page.locator('.touche.blanche.en-avant').click()
  }
  await finirLaLigne(1)
  await lignes.evaluate((e) => e.setAttribute('data-vu', 'oui'))
  await finirLaLigne(2)
  await expect(lignes).toHaveAttribute('data-premiere', '2')
  // Un élément neuf, sinon l'animation ne se rejouerait pas.
  await expect(lignes).not.toHaveAttribute('data-vu', 'oui')
  const depart = await lignes.evaluate((e) => getComputedStyle(e).animationName && [...document.styleSheets].flatMap((f) => [...f.cssRules]).filter((r): r is CSSKeyframesRule => r instanceof CSSKeyframesRule && r.name === 'glisse').map((r) => r.cssText).join(''))
  expect(depart).toContain('translateY')
})

test('à la guitare : un doigt sur une corde que le morceau n’utilise pas fait répondre la corde à jouer, sans avancer (revue du lot 6)', async ({ page }) => {
  await page.goto('./#/morceaux/petit-train')
  const cible = page.locator('.fil.en-avant')
  await expect(cible).toHaveCount(1)
  await expect(cible).not.toHaveAttribute('data-rappel', /./)
  const avant = await active(page).getAttribute('aria-label')
  const muette = (await page.locator('.fil.muet').first().boundingBox())!
  await page.mouse.click(muette.x + muette.width / 2, muette.y + muette.height / 2)
  await expect(cible).toHaveAttribute('data-rappel', '1')
  expect(await cible.evaluate((e) => getComputedStyle(e).animationName)).toMatch(/^rappel, appel-fil$/)
  // Le second toucher rejoue l'animation : il faut un élément neuf.
  await cible.evaluate((e) => e.setAttribute('data-vu', 'oui'))
  await page.mouse.click(muette.x + muette.width / 2, muette.y + muette.height / 2)
  await expect(cible).toHaveAttribute('data-rappel', '2')
  await expect(cible).not.toHaveAttribute('data-vu', 'oui')
  expect(await active(page).getAttribute('aria-label')).toBe(avant)
  await expect(page.locator('.ronde-faite')).toHaveCount(0)
  // La bonne corde, elle, fait avancer et ne garde pas le rappel.
  await cible.click()
  await expect(page.locator('.ronde-faite')).toHaveCount(1)
  await expect(page.locator('[data-rappel]')).toHaveCount(0)
})

test('tablette tenue droite (800 × 1280) : Frère Jacques montre plus de deux lignes, la note et sa touche à l’écran (revue du lot 6)', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 1280 })
  await page.goto('./#/morceaux/frere-jacques')
  const lignes = page.getByTestId('partition').locator('.ligne:not(.partie)')
  await expect(lignes).toHaveCount(4)
  const cible = page.locator('.touche.blanche.en-avant')
  for (let pas = 0; pas < 12; pas++) {
    await expect(active(page)).toBeInViewport({ ratio: 1 })
    await expect(cible).toBeInViewport({ ratio: 1 })
    await cible.click()
  }
  await expect(lignes).toHaveCount(4)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  // Sur un téléphone, toujours deux.
  await page.setViewportSize({ width: 360, height: 640 })
  await expect(lignes).toHaveCount(2)
})

test('texte agrandi : après « Bravo ! », rien ne dépasse de l’écran (revue du lot 9b)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  for (const taille of [24, 32]) {
    await page.goto(`./#/morceaux/coucou`)
    await page.reload()
    await page.addStyleTag({ content: `html { font-size: ${taille}px; }` })
    const bravo = page.getByTestId('bravo')
    for (let pas = 0; pas < 20 && !(await bravo.isVisible()); pas++) await page.locator('.touche.blanche.en-avant').click()
    await expect(bravo).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${taille} px`).toBeLessThanOrEqual(360)
  }
})

test('à la guitare, pendant « Écouter », un doigt sur une corde fine arrête l’exemple et montre la bonne corde', async ({ page }) => {
  await page.goto('./#/morceaux/petit-train')
  await page.getByRole('button', { name: 'Écouter' }).click()
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible()
  await page.locator('.fil.muet').first().dispatchEvent('pointerdown')
  await expect(page.getByRole('button', { name: 'Écouter' })).toBeVisible()
  await expect(page.locator('.fil.en-avant')).toHaveAttribute('data-rappel', '1')
  await page.locator('.fil.en-avant').click()
  await expect(page.locator('[data-rappel]')).toHaveCount(0)
})

test('liste des morceaux : chaque aperçu porte les signes des notes et tient dans sa carte, même à 360 px (revue de Noé)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/morceaux')
  const cartes = page.locator('.carte-morceau')
  await expect(cartes).toHaveCount(MORCEAUX.length)
  // « Au clair de la lune » commence par Do Do Do Ré Mi : rond, rond, rond, triangle, carré.
  const lune = cartes.filter({ hasText: 'Au clair de la lune' })
  expect(await lune.locator('.apercu svg.signe').evaluateAll((s) => s.map((x) => x.getAttribute('data-signe')))).toEqual(['rond', 'rond', 'rond', 'triangle', 'carré'])
  // Un enfant qui ne lit pas reconnaît son morceau à ses ronds, à leur signe et à leur taille : pas deux aperçus pareils. À quatre
  // ronds, « Frère Jacques » et « J'ai du bon tabac » se confondraient (revue du lot 20).
  const apercus = await cartes.evaluateAll((cs) => cs.map((c) => [...c.querySelectorAll('.apercu .pastille')].map((x) => `${x.querySelector('.signe')!.getAttribute('data-signe')} ${(x as HTMLElement).offsetWidth}`).join(' ')))
  expect(new Set(apercus).size).toBe(apercus.length)
  for (const carte of await cartes.all()) {
    const boite = (await carte.boundingBox())!
    for (const pastille of await carte.locator('.apercu .pastille').all()) {
      const p = (await pastille.boundingBox())!
      expect(p.x + p.width).toBeLessThanOrEqual(boite.x + boite.width)
      await expect(pastille.locator('svg.signe')).toBeVisible()
    }
  }
})

test('au micro, les cordes qui ne sont pas à jouer sont estompées (vérification des tests du lot 11)', async ({ page }) => {
  await vraieGuitare(page)
  await fauxMicro(page, [])
  await page.goto('./#/morceaux/petit-train')
  await page.getByRole('button', { name: 'Jouer sur la vraie guitare' }).click()
  const opacites = await page.locator('.manche .fil').evaluateAll((fs) => fs.map((f) => [f.classList.contains('en-avant'), getComputedStyle(f).opacity]))
  expect(opacites.filter(([vif]) => vif)).toEqual([[true, '1']])
  expect(opacites.filter(([vif]) => !vif).map(([, o]) => o)).toEqual(['0.45', '0.45', '0.45', '0.45', '0.45'])
})

test('accueil et coin des parents : le signe des notes, guitare comprise (revue de Noé)', async ({ page }) => {
  await vraieGuitare(page)
  await page.goto('./')
  await expect(page.locator('main .pastille svg.signe, .page .pastille svg.signe').first()).toBeVisible()
  expect(await page.locator('.pastille').count()).toBe(await page.locator('.pastille svg.signe').count())
  await page.goto('./#/parents/gommettes-guitare')
  await expect(page.getByText(/Là aussi, dessinez sur chaque gommette le signe de sa note/)).toBeVisible()
})

for (const [largeur, hauteur] of [[320, 568], [360, 640], [568, 320], [640, 360], [640, 501], [1024, 600]] as const) {
  test(`${largeur} × ${hauteur} : « Écouter », « Au début » et « Le suivant » restent à l’écran (revue du lot 9b)`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    for (const id of ['coucou', 'grosse-voix-petite-voix', 'petit-train']) {
      await page.goto(`./#/morceaux/${id}`)
      const cible = page.locator('.touche.blanche.en-avant, .fil.en-avant')
      await cible.click()
      await expect(page.getByRole('button', { name: 'Au début' }), id).toBeInViewport({ ratio: 1 })
      await expect(page.getByRole('button', { name: 'Écouter' }), id).toBeInViewport({ ratio: 1 })
      await expect(active(page), id).toBeInViewport({ ratio: 1 })
      await expect(cible, id).toBeInViewport({ ratio: 1 })
      const b = (await cible.boundingBox())!
      expect(Math.min(b.width, b.height), id).toBeGreaterThanOrEqual(47.9)
      if (id === 'petit-train') continue // le dernier de la guitare : pas de « suivant »
      const suivant = page.getByRole('link', { name: 'Le suivant' })
      for (let i = 0; i < 40 && !(await suivant.isVisible()); i++) await cible.click({ timeout: 1000 }).catch(() => {})
      await expect(suivant, id).toBeInViewport({ ratio: 1 })
    }
  })
}

test('téléphone couché, au micro : ce que le parent lit de la note entendue est à l’écran (revue du lot 9b)', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 })
  await fauxMicro(page, [{ midi: 65, debut: 0.5 }])
  await page.goto('./#/morceaux/frere-jacques')
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect(page.getByTestId('entendu')).toContainText('Fa')
  await expect(page.getByTestId('entendu')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.clavier .en-avant')).toBeInViewport({ ratio: 1 })
})

test('tablette tenue droite : les ronds sont plus gros que sur un téléphone (revue du lot 9b)', async ({ page }) => {
  await page.goto('./#/morceaux/coucou')
  await page.setViewportSize({ width: 360, height: 640 })
  const largeur = async () => (await active(page).evaluate((e) => (e as HTMLElement).offsetWidth))
  await expect.poll(largeur).toBe(56)
  await page.setViewportSize({ width: 800, height: 1280 })
  await expect.poll(largeur).toBe(84)
})

for (const [largeur, hauteur] of [[320, 568], [360, 640]] as const) {
  test(`au micro, ${largeur} × ${hauteur} : la touche, ce qu’on entend et « Écouter » tiennent ensemble à l’écran (revue du lot 16)`, async ({ page }) => {
    await vraieGuitare(page)
    await page.setViewportSize({ width: largeur, height: hauteur })
    await fauxMicro(page, [{ midi: 71, debut: 0.3 }])
    for (const [id, bouton] of [['frere-jacques', 'Jouer sur le vrai clavier'], ['petit-train', 'Jouer sur la vraie guitare']] as const) {
      await page.goto(`./#/morceaux/${id}`)
      // Une police plus large que la nôtre : la CI a montré qu'une ligne de plus suffisait à tout pousser.
      await page.addStyleTag({ content: ':root { letter-spacing: 0.05em; }' })
      await page.getByRole('button', { name: bouton }).click()
      await expect(page.getByTestId('entendu')).toBeVisible()
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
      await expect(active(page), id).toBeInViewport({ ratio: 1 })
      await expect(page.getByTestId('entendu'), id).toBeInViewport({ ratio: 1 })
      await expect(page.locator('.touche.en-avant, .fil.en-avant'), id).toBeInViewport({ ratio: 1 })
      await expect(page.getByRole('button', { name: 'Écouter' }), id).toBeInViewport({ ratio: 1 })
    }
  })
}

// La police est celle du téléphone : une étroite et une large (la CI a trouvé la seconde).
for (const police of ['Inter', 'DejaVu Sans', 'Verdana'])
test(`les paroles en ${police} : chaque syllabe sous sa note, la suite se voit venir, rien ne se chevauche (lot 22)`, async ({ page }) => {
  await page.goto('./#/')
  await page.addStyleTag({ content: `:root { font-family: '${police}', sans-serif !important; }` })
  for (const [largeur, hauteur] of [[320, 568], [360, 640], [568, 320], [640, 360], [800, 1280]] as const) {
    await page.setViewportSize({ width: largeur, height: hauteur })
    for (const id of ['au-clair-de-la-lune', 'frere-jacques', 'a-la-claire-fontaine', 'jai-du-bon-tabac']) {
      await page.goto('./#/')
      await page.goto(`./#/morceaux/${id}`)
      const ou = `${id}, ${largeur} × ${hauteur}`
      const lignes = page.getByTestId('partition').locator('.ligne')
      await expect(lignes.nth(1).locator('.syllabe').first(), ou).toHaveText(/./)
      const fautes = await lignes.evaluateAll((ls) => ls.flatMap((l) => {
        const f: string[] = []
        const carte = l.closest('.partition')!.getBoundingClientRect()
        const mots = [...l.querySelectorAll('.syllabe')].map((e) => {
          const r = document.createRange()
          r.selectNodeContents(e)
          return { actif: e.classList.contains('active'), texte: e.textContent, mot: r.getBoundingClientRect(), rond: e.parentElement!.querySelector('.ronde')!.getBoundingClientRect() }
        })
        mots.forEach((m, i) => {
          if (parseFloat(getComputedStyle(l.querySelector('.syllabe')!).fontSize) < 11) f.push('mots trop petits')
          if (Math.abs((m.mot.left + m.mot.right) / 2 - (m.rond.left + m.rond.right) / 2) > 3) f.push(`« ${m.texte} » n'est pas sous sa note`)
          // L'anneau de la note en cours dépasse de 8 px.
          const anneau = i === mots.findIndex((x) => x.actif) ? 8 : 0
          if (m.mot.top < m.rond.bottom + anneau) f.push(`« ${m.texte} » mord sur son rond`)
          if (m.mot.left < carte.left || m.mot.right > carte.right) f.push(`« ${m.texte} » sort de la carte`)
          if (i > 0 && m.mot.left < mots[i - 1]!.mot.right + 5) f.push(`« ${mots[i - 1]!.texte} » touche « ${m.texte} »`)
        })
        return f
      }))
      expect(fautes, ou).toEqual([])
    }
  }
})

test('les paroles : la syllabe de la note en cours s’allume, et le parent a le texte entier (lot 22)', async ({ page }) => {
  await page.goto('./#/morceaux/au-clair-de-la-lune')
  const allumee = page.locator('.syllabe.active')
  await expect(allumee).toHaveText('Au')
  await page.locator('.touche.blanche.en-avant').click()
  await expect(allumee).toHaveText('clair')
  await expect(page.getByText('Paroles : « Au clair de la lune, Mon ami Pierrot… »')).toBeVisible()
  // Une ligne ouverte seule : les mots coupés par la ligne sont donnés entiers au parent.
  await page.goto('./#/morceaux/a-la-claire-fontaine/ligne/2')
  await expect(allumee).toHaveText('re')
  await expect(page.getByText('Paroles : « claire fontaine… »')).toBeVisible()
  // Sans paroles, rien.
  await page.goto('./#/morceaux/ode-a-la-joie')
  await expect(page.getByTestId('partition')).toBeVisible()
  await expect(page.locator('.syllabe')).toHaveCount(0)
  await expect(page.getByText('Paroles :')).toHaveCount(0)
})

test('les paroles : la syllabe se souligne, se lit d’avance, suit « Écouter », et le lecteur d’écran n’a que le texte entier (relecture du lot 22)', async ({ page }) => {
  await page.goto('./#/morceaux/frere-jacques')
  const vues = await page.locator('.syllabe').evaluateAll((es) => es.map((e) => {
    const s = getComputedStyle(e)
    let opacite = 1
    for (let p: Element | null = e; p; p = p.parentElement) opacite *= Number(getComputedStyle(p).opacity)
    const [r, v, b] = s.color.match(/\d+/g)!.map((x) => { const c = Number(x) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
    return { actif: e.classList.contains('active'), souligne: s.textDecorationLine === 'underline', contraste: 1.05 / (0.2126 * r! + 0.7152 * v! + 0.0722 * b! + 0.05), opacite, taille: parseFloat(s.fontSize), cache: e.getAttribute('aria-hidden') }
  }))
  expect(vues.length).toBeGreaterThan(4)
  for (const v of vues) {
    expect(v.souligne).toBe(v.actif)
    expect(v.contraste).toBeGreaterThanOrEqual(4.5)
    expect(v.opacite).toBe(1)
    expect(v.taille).toBeGreaterThanOrEqual(12)
    expect(v.cache).toBe('true')
  }
  await page.getByRole('button', { name: 'Écouter' }).click()
  await expect(page.locator('.syllabe.active')).toHaveText('Jac-', { timeout: 5000 })
})

for (const [largeur, hauteur] of [[320, 568], [360, 640], [390, 844], [800, 1280]] as const) {
  test(`${largeur} × ${hauteur} : d’une ligne à l’autre, l’instrument ne bouge pas sous le doigt (relecture du lot 22)`, async ({ page }) => {
    await vraieGuitare(page)
    await page.setViewportSize({ width: largeur, height: hauteur })
    for (const id of ['frere-jacques', 'a-la-claire-fontaine', 'jai-du-bon-tabac']) {
      await page.goto('./#/')
      await page.goto(`./#/morceaux/${id}`)
      const touche = page.locator('.touche.blanche.en-avant')
      const hauts = new Set<number>()
      while (await touche.count()) {
        hauts.add(Math.round((await page.locator('.clavier').boundingBox())!.y))
        await touche.dispatchEvent('pointerdown')
      }
      expect(Math.max(...hauts) - Math.min(...hauts), id).toBeLessThanOrEqual(1)
    }
  })
}

for (const [id, bouton] of [['coucou', 'Jouer sur le vrai clavier'], ['grosse-voix-petite-voix', 'Jouer sur la vraie guitare']] as const) {
  test(`${id} : fini à l’écran, puis au micro : le morceau repart et gagne sa deuxième étoile (audit du lot 25)`, async ({ page }) => {
    await vraieGuitare(page)
    // C'est ce que disent les séances 2 et 3 : « à l'écran, puis sur le vrai instrument ».
    const partition = morceau(id)!.lignes.flat()
    await fauxMicro(page, partition.map((n, i) => ({ midi: n.midi, debut: 1.5 + i * 1.1, duree: 0.8 })))
    await page.goto(`./#/morceaux/${id}`)
    const attendue = page.locator('.touche.en-avant, .fil.en-avant')
    await expect(attendue.first()).toBeVisible()
    while (await attendue.count()) await attendue.first().dispatchEvent('pointerdown')
    await expect(page.getByTestId('bravo').getByLabel('1 étoile pour ce morceau')).toBeVisible()
    await page.getByRole('button', { name: bouton }).click()
    await expect(page.getByTestId('bravo')).toHaveCount(0)
    await expect(attendue.first()).toBeVisible()
    await expect(page.getByTestId('bravo').getByLabel('2 étoiles pour ce morceau')).toBeVisible({ timeout: 25_000 })
  })
}

/** Joue à l'écran jusqu'à « Bravo ! ». */
async function finirALEcran(page: Page) {
  const attendue = page.locator('.touche.en-avant, .fil.en-avant')
  await expect(attendue.first()).toBeVisible()
  while (await attendue.count()) await attendue.first().dispatchEvent('pointerdown')
  await expect(page.getByTestId('bravo')).toBeVisible()
}

test('le morceau fini pendant que le téléphone demande le micro : il repart quand l’écoute commence (relecture du lot 25)', async ({ page }) => {
  await fauxMicro(page, [], 2500)
  await page.goto('./#/morceaux/coucou')
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await finirALEcran(page)
  await expect(page.getByText(/^J'écoute/)).toBeVisible({ timeout: 8000 })
  await expect(page.getByTestId('bravo')).toHaveCount(0)
  await expect(page.locator('.touche.en-avant')).not.toHaveCount(0)
})

test('micro refusé après « Bravo ! » : le refus est dit, et la fête reste (revue du lot 25)', async ({ page }) => {
  await microRefuse(page)
  await page.goto('./#/morceaux/coucou')
  await finirALEcran(page)
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect(page.getByRole('alert').getByRole('button', { name: 'Réessayer' })).toBeInViewport({ ratio: 1 })
  await expect(page.getByTestId('bravo')).toBeVisible()
})

test('passer au micro en plein morceau garde la place de l’enfant', async ({ page }) => {
  await fauxMicro(page, [])
  await page.goto('./#/morceaux/coucou')
  await page.locator('.touche.en-avant').first().dispatchEvent('pointerdown')
  const faites = page.getByTestId('partition').locator('.ronde-faite')
  await expect(faites).toHaveCount(1)
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect(page.getByText(/^J'écoute/)).toBeVisible()
  await expect(faites).toHaveCount(1)
})

test('une ligne seule, finie à l’écran, repart aussi au micro', async ({ page }) => {
  await fauxMicro(page, [])
  await page.goto('./#/morceaux/frere-jacques/ligne/2')
  await finirALEcran(page)
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect(page.getByText(/^J'écoute/)).toBeVisible()
  await expect(page.locator('.touche.en-avant')).not.toHaveCount(0)
})

for (const [quand, attente] of [['tout de suite', 0], ['après la fête', 2500]] as const) {
  test(`« Encore ! » ${quand}, la dernière note sonne encore : elle ne joue pas la première à la place de l’enfant (relecture du lot 25)`, async ({ page }) => {
    // Frère Jacques, ligne 1 : do ré mi do. Le dernier Do est tenu, puis rejoué.
    await fauxMicro(page, [])
    await page.goto('./#/morceaux/frere-jacques/ligne/1')
    await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
    const faites = page.getByTestId('partition').locator('.ronde-faite')
    for (const [i, midi] of [60, 62, 64].entries()) {
      await jouer(page, { midi })
      await expect(faites).toHaveCount(i + 1)
    }
    await jouer(page, { midi: 60 })
    await expect(page.getByTestId('bravo')).toBeVisible({ timeout: 15_000 })
    await page.waitForTimeout(attente)
    await page.getByRole('button', { name: /^Encore/ }).click()
    // La note tenue est bien entendue : si rien n'avance, ce n'est pas que le micro dort.
    await expect(page.getByTestId('entendu')).toContainText('j’entends Do')
    await page.waitForTimeout(600)
    await expect(faites).toHaveCount(0)
    await jouer(page, { midi: 60 })
    await expect(faites).toHaveCount(1)
  })
}

for (const [largeur, hauteur] of [[360, 640], [320, 568], [640, 360], [568, 320]] as const) {
  test(`${largeur} × ${hauteur} : « Il était une bergère » a le Do aigu, sur deux rangées de touches assez grandes`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await page.goto('./#/morceaux/il-etait-une-bergere')
    const clavier = page.getByRole('group', { name: 'Le clavier à l\'écran' })
    // Do à La comme pour les autres morceaux ; Si et Do aigu dessous.
    await expect(clavier.getByRole('button')).toHaveCount(8)
    const boites = await Promise.all((await clavier.getByRole('button').all()).map(async (b) => (await b.boundingBox())!))
    expect(new Set(boites.map((b) => Math.round(b.y))).size).toBe(2)
    for (const b of boites) {
      expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(47.9)
      expect(Math.max(b.width, b.height)).toBeGreaterThanOrEqual(64)
      // Mêmes largeurs sur les deux rangées, comme sur un vrai clavier.
      expect(Math.abs(b.width - boites[0]!.width)).toBeLessThan(1)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur)
    // Sur des rangées basses, les touches noires ne mangent pas les repères.
    const couverts = await clavier.evaluate((c) => [...c.querySelectorAll('.clavier')].flatMap((rangee) => {
      const noires = [...rangee.querySelectorAll('.noire')].map((n) => n.getBoundingClientRect())
      return [...rangee.querySelectorAll('.gommette')].filter((g) => {
        const r = g.getBoundingClientRect()
        return noires.some((n) => r.left < n.right - 1 && r.right > n.left + 1 && r.top < n.bottom - 1)
      }).map((g) => g.textContent)
    }))
    expect(couverts).toEqual([])
  })
}

test('les morceaux qui tiennent sur six touches gardent une seule rangée', async ({ page }) => {
  await page.goto('./#/morceaux/le-bon-roi-dagobert')
  await expect(page.getByRole('group', { name: 'Le clavier à l\'écran' }).getByRole('button')).toHaveCount(6)
})

test('« Il était une bergère » : la seconde rangée continue à droite, comme sur le piano (revue du lot 31)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/morceaux/il-etait-une-bergere')
  const rangees = page.locator('.rangees > .clavier')
  await expect(rangees).toHaveCount(2)
  const haut = (await rangees.first().boundingBox())!
  const bas = (await rangees.last().boundingBox())!
  expect(bas.width).toBeLessThan(haut.width)
  expect(Math.abs(bas.x + bas.width - (haut.x + haut.width))).toBeLessThanOrEqual(2)
})
