import type { Page } from '@playwright/test'
import { expect, test } from './banc'

interface Son { hz: number; forme: string }

/** Écoute les notes qui partent, et celles qu'on coupe : c'est le son qu'on veut prouver, pas l'image. */
async function ecouterLesNotes(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { sons: { hz: number; forme: string }[]; coupures: number }
    w.sons = []
    w.coupures = 0
    const partir = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (...args) {
      w.sons.push({ hz: this.frequency.value, forme: this.type })
      return partir.apply(this, args)
    }
    const couper = OscillatorNode.prototype.stop
    OscillatorNode.prototype.stop = function (...args) {
      if (args.length === 0) w.coupures++
      return couper.apply(this, args)
    }
  })
  const sons = () => page.evaluate(() => (window as unknown as { sons: Son[] }).sons)
  return {
    departs: async () => (await sons()).length,
    /** Une note = trois partiels ; le premier est sa hauteur. */
    notes: async () => (await sons()).filter((_, i) => i % 3 === 0),
    coupures: () => page.evaluate(() => (window as unknown as { coupures: number }).coupures),
  }
}
const midi = (hz: number) => Math.round(69 + 12 * Math.log2(hz / 440))

test('accueil : quatre jeux pour l’enfant, deux outils pour le parent, tout à portée sur un petit téléphone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./')
  const jeux = page.getByRole('navigation', { name: 'Activités' }).getByRole('link')
  await expect(jeux).toHaveCount(4)
  await expect(jeux.nth(1)).toContainText('Jouer librement')
  await expect(jeux.nth(2)).toContainText('Jeux d’oreille')
  for (const tuile of await jeux.all()) await expect(tuile).toBeInViewport({ ratio: 1 })
  const outils = page.getByRole('navigation', { name: /Pour les parents/ }).getByRole('link')
  await expect(outils).toHaveCount(2)
  for (const outil of await outils.all()) {
    const boite = (await outil.boundingBox())!
    expect(boite.height).toBeGreaterThanOrEqual(48)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await outils.filter({ hasText: 'Accorder la guitare' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Accorder la guitare' })).toBeVisible()
})

test('jouer librement : de grandes touches qui sonnent, deux sons, et jamais de micro', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.addInitScript(() => {
    const w = window as unknown as { microDemande?: number }
    const vrai = MediaDevices.prototype.getUserMedia
    MediaDevices.prototype.getUserMedia = function (...args) {
      w.microDemande = (w.microDemande ?? 0) + 1
      return vrai.apply(this, args)
    }
  })
  await page.goto('./')
  await page.getByRole('link', { name: /Jouer librement/ }).click()
  const clavier = page.getByRole('group', { name: 'Le clavier à l\'écran' })
  const touches = clavier.getByRole('button')
  await expect(touches).toHaveCount(7)
  for (const t of await touches.all()) {
    const boite = (await t.boundingBox())!
    // Écran de l'enfant : 48 px dans un sens, 64 dans l'autre (règle 7) — ici bien plus haut.
    expect(boite.width).toBeGreaterThanOrEqual(48)
    expect(boite.height).toBeGreaterThanOrEqual(200)
    await expect(t).toBeInViewport({ ratio: 1 })
  }
  await touches.nth(0).click()
  await touches.nth(4).click()
  await expect(page.locator('.jeu-libre')).toHaveAttribute('data-jouees', '2')
  // Les deux sons : des dessins, pas des mots.
  const guitare = page.getByRole('button', { name: 'Son de guitare' })
  await expect(guitare).toBeInViewport({ ratio: 1 })
  await guitare.click()
  await expect(guitare).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Son de piano' })).toHaveAttribute('aria-pressed', 'false')
  for (const b of [guitare, page.getByRole('button', { name: 'Son de piano' })]) {
    const boite = (await b.boundingBox())!
    expect(Math.min(boite.width, boite.height)).toBeGreaterThanOrEqual(64)
    expect(await b.innerText()).toBe('')
  }
  // Plusieurs doigts jouent, ils n'agrandissent pas la page (relecture adverse du lot 12).
  expect(await clavier.evaluate((e) => getComputedStyle(e).touchAction)).toBe('none')
  await touches.nth(6).click()
  await expect(page.locator('.jeu-libre')).toHaveAttribute('data-jouees', '3')
  expect(await page.evaluate(() => (window as unknown as { microDemande?: number }).microDemande ?? 0)).toBe(0)
  // Plus large, le Do d'en haut revient — toujours 48 px au moins.
  await page.setViewportSize({ width: 412, height: 800 })
  await expect(touches).toHaveCount(8)
  for (const t of await touches.all()) expect((await t.boundingBox())!.width).toBeGreaterThanOrEqual(48)
})

test('l’ours et l’oiseau : on écoute, on touche le bon animal, une étoile ; une erreur ne retire rien', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/oreille')
  const jeu = page.getByTestId('grave-aigu')
  const ours = jeu.getByRole('button', { name: /^l’ours/ })
  const oiseau = jeu.getByRole('button', { name: /^l’oiseau/ })
  for (const b of [ours, oiseau, jeu.getByRole('button', { name: 'Commencer : écouter' })]) {
    await expect(b).toBeInViewport({ ratio: 1 })
    const boite = (await b.boundingBox())!
    expect(Math.min(boite.width, boite.height)).toBeGreaterThanOrEqual(64)
  }
  // Avant de commencer, toucher un animal fait entendre sa voix : pas de question, pas d'étoile.
  await ours.click()
  await expect(page.getByTestId('reponse')).toContainText('pour commencer')
  await jeu.getByRole('button', { name: 'Commencer : écouter' }).click()
  const reponse = page.getByTestId('reponse')
  await expect(reponse).toContainText('La bonne réponse')
  const bon = async () => ((await reponse.innerText()).includes('l’ours') ? ours : oiseau)
  const mauvais = async () => ((await reponse.innerText()).includes('l’ours') ? oiseau : ours)

  // Du premier coup : une étoile, puis une autre question toute seule.
  await (await bon()).click()
  await expect(reponse).toContainText('Oui : c’était')
  await expect(page.getByTestId('etoiles')).toHaveAccessibleName('1 étoile')
  await expect(reponse).toContainText('La bonne réponse', { timeout: 4000 })

  // Une erreur : le bon animal gigote, l'écran le dit au parent, l'étoile reste.
  const faux = await mauvais()
  const juste = await bon()
  await faux.click()
  await expect(reponse).toContainText('il gigote')
  await expect(juste).toHaveClass(/montre/)
  await expect(page.getByTestId('etoiles')).toHaveAccessibleName('1 étoile')
  // Il se corrige : on continue, sans étoile de plus pour cette question.
  await juste.click()
  await expect(reponse).toContainText('Oui : c’était')
  await expect(page.getByTestId('etoiles')).toHaveAccessibleName('1 étoile')
  await expect(reponse).toContainText('La bonne réponse', { timeout: 4000 })

  // Trois de suite du premier coup : les voix se rapprochent.
  for (let i = 0; i < 3; i++) {
    await (await bon()).click()
    await expect(reponse).toContainText('Oui : c’était')
    await expect(reponse).toContainText('La bonne réponse', { timeout: 4000 })
  }
  await expect(page.getByTestId('etoiles')).toHaveAccessibleName('4 étoiles')
  await expect(page.getByText('niveau 2 sur 3')).toBeVisible()
})

test('l’écho : l’écran joue une note, l’enfant la rejoue ; la suite s’allonge, une erreur la fait rejouer', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/oreille')
  await page.getByRole('link', { name: /L'écho/ }).click()
  const jeu = page.getByTestId('echo')
  const clavier = jeu.getByRole('group', { name: 'Le clavier à l\'écran' })
  const reponse = page.getByTestId('reponse')
  await expect(clavier.getByRole('button').first()).toBeInViewport({ ratio: 1 })
  await jeu.getByRole('button', { name: 'Commencer : écouter' }).click()
  await expect(jeu.locator('.tour')).toHaveAttribute('data-tour', 'ecran')
  // Pendant que l'écran joue, une touche est allumée.
  await expect(clavier.locator('.en-avant')).toHaveCount(1)

  const rejouer = async (longueur: number) => {
    await expect(reponse).toContainText('À lui de rejouer', { timeout: 6000 })
    await expect(jeu.locator('.tour')).toHaveAttribute('data-tour', 'enfant')
    const noms = [...(await reponse.innerText()).matchAll(/(Do|Mi|Sol) \(/g)].map((m) => m[1]!)
    expect(noms).toHaveLength(longueur)
    return noms
  }
  // Manche 1 : une note.
  const [premiere] = await rejouer(1)
  await clavier.getByRole('button', { name: new RegExp(`^${premiere},`) }).click()
  await expect(page.getByTestId('etoiles')).toHaveAccessibleName('1 étoile')

  // Manche 2 : deux notes. D'abord une erreur (le Ré n'est jamais dans la suite) : l'écran rejoue, rien n'est perdu.
  const deux = await rejouer(2)
  await clavier.getByRole('button', { name: /^Ré,/ }).click()
  await expect(jeu.locator('.tour')).toHaveAttribute('data-tour', 'ecran')
  await expect(page.getByTestId('etoiles')).toHaveAccessibleName('1 étoile')
  expect(await rejouer(2)).toEqual(deux)
  await clavier.getByRole('button', { name: new RegExp(`^${deux[0]},`) }).click()
  await expect(reponse).toContainText('déjà 1 sur 2')
  await clavier.getByRole('button', { name: new RegExp(`^${deux[1]},`) }).click()
  await expect(page.getByTestId('etoiles')).toHaveAccessibleName('2 étoiles')
})

/** L'application passe derrière une autre, ou revient. */
const cacher = (page: Page, cachee: boolean) =>
  page.evaluate((c) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => c })
    document.dispatchEvent(new Event('visibilitychange'))
  }, cachee)

test('quitter l’écho pendant qu’il joue : plus aucune note ne part', async ({ page }) => {
  const { departs } = await ecouterLesNotes(page)
  await page.goto('./#/oreille/echo')
  await page.getByRole('button', { name: 'Commencer : écouter' }).click()
  // La première note part 300 ms plus tard : on est déjà revenu à l'accueil.
  await page.evaluate(() => { location.hash = '#/' })
  await expect(page.getByRole('heading', { level: 1, name: 'Do Ré Mi Couleurs' })).toBeVisible()
  const avant = await departs()
  await page.waitForTimeout(1500)
  expect(await departs()).toBe(avant)
})

test('l’application passe derrière une autre : les jeux d’oreille se taisent, et l’enfant peut repartir (relecture adverse du lot 12)', async ({ page }) => {
  const { departs } = await ecouterLesNotes(page)
  // L'écho, au milieu de ce qu'il joue.
  await page.goto('./#/oreille/echo')
  await page.getByRole('button', { name: 'Commencer : écouter' }).click()
  await cacher(page, true)
  let avant = await departs()
  await page.waitForTimeout(1500)
  expect(await departs()).toBe(avant)
  await cacher(page, false)
  await page.getByRole('button', { name: 'Commencer : écouter' }).click()
  await expect(page.locator('.tour')).toHaveAttribute('data-tour', 'enfant', { timeout: 4000 })

  // L'ours et l'oiseau, juste après une bonne réponse : la question suivante n'arrive pas dans le dos.
  await page.goto('./#/oreille')
  await page.getByRole('button', { name: 'Commencer : écouter' }).click()
  const reponse = page.getByTestId('reponse')
  await expect(reponse).toContainText('La bonne réponse')
  await page.getByRole('button', { name: (await reponse.innerText()).includes('l’ours') ? /^l’ours/ : /^l’oiseau/ }).click()
  await expect(reponse).toContainText('Oui : c’était')
  await cacher(page, true)
  avant = await departs()
  await page.waitForTimeout(2000)
  expect(await departs()).toBe(avant)
  await cacher(page, false)
  await expect(page.getByTestId('etoiles')).toHaveAccessibleName('1 étoile')
  await page.getByRole('button', { name: 'Commencer : écouter' }).click()
  await expect(reponse).toContainText('La bonne réponse')
})

test('l’écho : réécouter juste après avoir réussi n’annule pas la manche suivante (relecture adverse du lot 12)', async ({ page }) => {
  await page.goto('./#/oreille/echo')
  const reponse = page.getByTestId('reponse')
  await page.getByRole('button', { name: 'Commencer : écouter' }).click()
  await expect(reponse).toContainText('À lui de rejouer', { timeout: 4000 })
  const note = /(Do|Mi|Sol) \(/.exec(await reponse.innerText())![1]!
  await page.getByRole('group', { name: 'Le clavier à l\'écran' }).getByRole('button', { name: new RegExp(`^${note},`) }).click()
  const bouton = page.getByRole('button', { name: 'Réécouter' })
  await expect(bouton).toHaveAttribute('aria-disabled', 'true')
  await bouton.dispatchEvent('click')
  // La manche 2 arrive quand même : deux notes.
  await expect(reponse).toContainText(/À lui de rejouer : .*, .*\./, { timeout: 6000 })
  await expect(page.getByTestId('etoiles')).toHaveAccessibleName('1 étoile')
})

test('l’ours et l’oiseau : des touchers rapides ne font pas sonner la question par-dessus la fanfare (relecture adverse du lot 12)', async ({ page }) => {
  const { departs } = await ecouterLesNotes(page)
  await page.goto('./#/oreille')
  await page.getByRole('button', { name: 'Commencer : écouter' }).click()
  const reponse = page.getByTestId('reponse')
  await expect(reponse).toContainText('La bonne réponse')
  const ours = (await reponse.innerText()).includes('l’ours')
  const avant = await departs()
  await page.evaluate((oursEstBon) => {
    const [o, a] = [...document.querySelectorAll<HTMLElement>('.animal')] as [HTMLElement, HTMLElement]
    const [bon, faux] = oursEstBon ? [o, a] : [a, o]
    faux.click()
    setTimeout(() => faux.click(), 40)
    setTimeout(() => bon.click(), 80)
  }, ours)
  await page.waitForTimeout(900)
  // La fanfare seule : trois notes de trois partiels, aucune question rejouée.
  expect((await departs()) - avant).toBe(9)
})

test('l’écho : deux erreurs de suite, et la suite raccourcit (revue du lot 12, Claire)', async ({ page }) => {
  await page.goto('./#/oreille/echo')
  const clavier = page.getByRole('group', { name: 'Le clavier à l\'écran' })
  const reponse = page.getByTestId('reponse')
  await page.getByRole('button', { name: 'Commencer : écouter' }).click()
  await expect(reponse).toContainText('À lui de rejouer', { timeout: 4000 })
  const note = /(Do|Mi|Sol) \(/.exec(await reponse.innerText())![1]!
  await clavier.getByRole('button', { name: new RegExp(`^${note},`) }).click()
  await expect(reponse).toContainText(/À lui de rejouer : .*, .*\./, { timeout: 6000 })
  // Le Ré n'est jamais dans la suite. Une erreur : la même suite ; deux : une note de moins.
  await clavier.getByRole('button', { name: /^Ré,/ }).click()
  await expect(reponse).toContainText('Écoutez')
  await expect(reponse).toContainText(/À lui de rejouer : .*, .*\./, { timeout: 6000 })
  await clavier.getByRole('button', { name: /^Ré,/ }).click()
  await expect(reponse).toContainText('Écoutez')
  await expect(reponse).toContainText(/À lui de rejouer : [^,]*\./, { timeout: 6000 })
})

for (const route of ['oreille', 'oreille/echo']) {
  test(`téléphone couché (640 × 360), ${route} : tout ce qu’on touche se voit en entier (revue du lot 12, Petit Loup)`, async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 360 })
    await page.goto(`./#/${route}`)
    for (const b of await page.locator('.jeu-oreille button').all()) await expect(b).toBeInViewport({ ratio: 1 })
    for (const g of await page.locator('.jeu-oreille .gommette').all()) await expect(g).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(640)
  })
}

test('jouer librement : chaque touche fait SA note, au son choisi, et tout se tait quand l’application est cachée', async ({ page }) => {
  const { notes, coupures } = await ecouterLesNotes(page)
  await page.goto('./#/jouer')
  const touches = page.getByRole('group', { name: 'Le clavier à l\'écran' }).getByRole('button')
  await touches.nth(0).click()
  await touches.nth(4).click()
  await page.getByRole('button', { name: 'Son de guitare' }).click()
  await touches.nth(2).click()
  expect((await notes()).map((n) => [midi(n.hz), n.forme])).toEqual([[60, 'sine'], [67, 'sine'], [64, 'triangle']])
  const avant = await coupures()
  await cacher(page, true)
  expect(await coupures()).toBeGreaterThan(avant)
})

test('l’ours chante grave, l’oiseau chante aigu, et la question est la voix de la bonne réponse', async ({ page }) => {
  const { notes, coupures } = await ecouterLesNotes(page)
  await page.goto('./#/oreille')
  await page.getByRole('button', { name: /^l’ours/ }).click()
  await page.getByRole('button', { name: /^l’oiseau/ }).click()
  const [ours, oiseau] = (await notes()).map((n) => midi(n.hz))
  expect(oiseau! - ours!).toBeGreaterThanOrEqual(12)
  await page.getByRole('button', { name: 'Commencer : écouter' }).click()
  const reponse = page.getByTestId('reponse')
  const milieu = (ours! + oiseau!) / 2
  for (let i = 0; i < 3; i++) {
    await expect(reponse).toContainText('La bonne réponse', { timeout: 4000 })
    const grave = (await reponse.innerText()).includes('l’ours')
    expect(midi((await notes()).at(-1)!.hz) < milieu, await reponse.innerText()).toBe(grave)
    if (i < 2) await page.getByRole('button', { name: grave ? /^l’ours/ : /^l’oiseau/ }).click()
    if (i < 2) await expect(reponse).toContainText('Oui : c’était')
  }
  // La question sonne encore : passer à une autre application la coupe.
  const avant = await coupures()
  await cacher(page, true)
  expect(await coupures()).toBeGreaterThan(avant)
})

test('l’écho joue vraiment la suite qu’il montre', async ({ page }) => {
  const { notes } = await ecouterLesNotes(page)
  await page.goto('./#/oreille/echo')
  await page.getByRole('button', { name: 'Commencer : écouter' }).click()
  const reponse = page.getByTestId('reponse')
  await expect(page.locator('.jeu-oreille .en-avant')).toHaveCount(1)
  const allumee = await page.locator('.jeu-oreille .en-avant').getAttribute('aria-label')
  await expect(reponse).toContainText('À lui de rejouer', { timeout: 4000 })
  const nom = /(Do|Mi|Sol) \(/.exec(await reponse.innerText())![1]!
  expect(allumee).toContain(nom)
  expect((await notes()).map((n) => midi(n.hz))).toEqual([{ Do: 60, Mi: 64, Sol: 67 }[nom]])
})
