import { expect, test, type Locator, type Page } from '@playwright/test'
import { vraieGuitare } from './banc'
import { fauxMicro } from './faux-micro'
import { apercuDe, MORCEAUX } from '../../src/core/morceaux'
import { PALETTE, PIANO_DE_LA_FAMILLE } from '../../src/core/notes'
import { estOurs } from '../../src/core/partition'

/** Lot 29 : le piano-jouet de la famille par défaut, les sept gommettes au choix. */

const NOMS = ['Do, rouge', 'Ré, orange', 'Mi, lapin orange', 'Fa, jaune', 'Sol, vert', 'La, lapin vert', 'Si, bleu clair', 'Do, rose', 'Ré, lapin violet', 'Mi, violet', 'Fa, gris']
const FORMES = ['rond', 'rond', 'lapin', 'rond', 'rond', 'lapin', 'rond', 'rond', 'lapin', 'rond', 'rond']

const formes = (l: Locator) => l.locator('svg.signe').evaluateAll((s) => s.map((x) => x.getAttribute('data-signe')))
const depasse = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test('par défaut, le jeu libre montre les onze touches blanches du piano, couleur et forme', async ({ page }) => {
  await page.goto('./#/jouer')
  const clavier = page.getByRole('group', { name: 'Le clavier à l\'écran' })
  const touches = clavier.getByRole('button')
  await expect(touches).toHaveCount(11)
  expect(await touches.evaluateAll((t) => t.map((x) => x.getAttribute('aria-label')))).toEqual(NOMS)
  expect(await formes(clavier)).toEqual(FORMES)
  // Les dessins rapetissent vers l'aigu.
  const largeurs = await clavier.locator('button svg.signe').evaluateAll((s) => s.map((x) => x.getBoundingClientRect().width))
  for (let i = 1; i < largeurs.length; i++) expect(largeurs[i]!).toBeLessThan(largeurs[i - 1]!)
})

test('à 360 px en portrait, les onze touches tiennent sur deux rangées, assez larges pour un doigt (règle 7)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/jouer')
  const boites = await page.getByRole('group', { name: 'Le clavier à l\'écran' }).getByRole('button').evaluateAll((t) => t.map((x) => x.getBoundingClientRect().toJSON() as DOMRect))
  expect(new Set(boites.map((b) => Math.round(b.y))).size).toBe(2)
  for (const b of boites) {
    expect(b.width).toBeGreaterThanOrEqual(48)
    expect(b.height).toBeGreaterThanOrEqual(64)
    expect(b.x).toBeGreaterThanOrEqual(0)
    expect(b.x + b.width).toBeLessThanOrEqual(360.5)
    expect(b.y + b.height).toBeLessThanOrEqual(640)
  }
  // Les aigus ont des touches de la même largeur que les graves.
  expect(Math.abs(boites[0]!.width - boites[10]!.width)).toBeLessThan(1)
  expect(await depasse(page)).toBeLessThanOrEqual(0)
})

test('le dessin qui ne se touche pas montre les onze blanches ; seule la touche entendue est entourée', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  // Le Do aigu (MIDI 72) : sur le vrai, le rond rose, et pas le rouge.
  await fauxMicro(page, [{ midi: 72 }])
  await page.goto('./#/piano')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await expect(page.getByTestId('note').getByRole('img', { name: 'Do, rose' })).toBeVisible()
  const dessin = page.getByRole('group', { name: 'La touche entendue' })
  await expect(dessin.locator('.touche.blanche')).toHaveCount(11)
  await expect(dessin.locator('.touche.en-avant')).toHaveCount(1)
  await expect(dessin.locator('.touche.blanche').nth(7)).toHaveClass(/en-avant/)
  for (const g of await dessin.locator('.gommette').all()) {
    expect(await g.evaluate((e) => [...e.childNodes].every((n) => {
      const r = document.createRange()
      r.selectNode(n)
      const a = r.getBoundingClientRect()
      const b = e.getBoundingClientRect()
      return a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1
    }))).toBe(true)
  }
  expect(await depasse(page)).toBeLessThanOrEqual(0)
})

test('le coin des parents revient aux sept gommettes, et s’en souvient', async ({ page }) => {
  // Les gommettes du chevalet ne se proposent qu'à une vraie guitare (lot 30).
  await vraieGuitare(page)
  await page.goto('./#/parents/gommettes')
  await expect(page.getByRole('heading', { name: 'Les dessins du piano' })).toBeInViewport()
  const liste = page.getByRole('list', { name: 'Les touches blanches du piano' })
  expect(await formes(liste)).toEqual(FORMES)
  await expect(liste).toContainText('lapin violet')
  await expect(page.getByText(/Collez une gommette sur chaque touche blanche/)).toHaveCount(0)
  await expect(page.getByText(/Quatre gommettes en tout/)).toContainText('lapin orange')
  await page.getByRole('radio', { name: 'Sept gommettes' }).check()
  await expect(page.getByRole('heading', { name: 'Les gommettes' })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Une couleur par note' })).toContainText('bleu')
  await page.goto('./#/jouer')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Sol, bleu' })).toBeVisible()
  await page.goto('./#/parents/gommettes')
  await page.getByRole('radio', { name: 'Mon piano : ronds et lapins' }).check()
  await page.goto('./#/jouer')
  await expect(page.getByRole('button', { name: 'Sol, vert' })).toBeVisible()
})

test('un appareil qui avait choisi ses couleurs les garde', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('doremi.couleurs', JSON.stringify({ Do: 'rouge', Ré: 'orange', Mi: 'jaune', Fa: 'vert', Sol: 'bleu-clair', La: 'rose', Si: 'violet' })))
  await page.goto('./#/jouer')
  await expect(page.getByRole('button', { name: 'Sol, bleu clair' })).toBeVisible()
  await page.goto('./#/parents/gommettes')
  await expect(page.getByRole('radio', { name: 'Sept gommettes' })).toBeChecked()
})

test('par défaut, les phrases, la ronde et le morceau parlent comme le piano', async ({ page }) => {
  await page.goto('./#/morceaux/coucou')
  await expect(page.getByText('Deux touches seulement : rond vert, lapin orange.')).toBeVisible()
  await page.getByRole('group', { name: 'Le clavier à l\'écran' }).getByRole('button', { name: 'Sol, vert' }).click()
  await expect(page.locator('[aria-current="step"]')).toHaveAccessibleName('Mi, lapin orange, longue')
  // Sol et La sont verts : le rond et le lapin les séparent sur la ronde aussi.
  await page.goto('./#/accords')
  expect(await formes(page.getByRole('button', { name: 'Sol majeur, vert' }))).toEqual(['rond'])
  expect(await formes(page.getByRole('button', { name: 'La mineur, lapin vert' }))).toEqual(['lapin'])
  // La consigne au parent aussi : « la touche vert » en laissait deux (#144).
  for (const [accord, touche] of [['Sol majeur, vert', 'Sol (rond vert)'], ['La mineur, lapin vert', 'La (lapin vert)'], ['Do majeur, rouge', 'Do (rouge)']] as const) {
    await page.getByRole('button', { name: accord }).click()
    await expect(page.getByTestId('chef')).toContainText(`L'enfant appuie sur la touche ${touche}, celle du dessin`)
  }
  await page.goto('./#/parents')
  await expect(page.getByTestId('seance-du-jour')).toContainText('rond vert, lapin orange')
})

for (const [largeur, hauteur] of [[360, 640], [320, 568], [640, 360]] as const) {
  test(`avec le piano, au micro (${largeur} × ${hauteur}) : la note à jouer et sa touche tiennent ensemble à l’écran`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await fauxMicro(page, [])
    await page.goto('./#/morceaux/coucou')
    await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
    const touche = page.locator('.touche.en-avant')
    await expect(page.getByRole('group', { name: 'La touche à jouer, sur le vrai clavier' }).locator('.touche.blanche')).toHaveCount(11)
    await expect(touche).toBeInViewport({ ratio: 1 })
    await expect(page.locator('[aria-current="step"]')).toBeInViewport({ ratio: 1 })
    expect(await depasse(page)).toBeLessThanOrEqual(0)
  })
}

test('avec le piano, le contrôle du clavier montre les onze blanches et entoure la touche demandée, avec la consigne', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await fauxMicro(page, [])
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  const dessin = page.getByRole('group', { name: 'La touche à appuyer' })
  await expect(dessin.locator('.touche.blanche')).toHaveCount(11)
  await expect(dessin.locator('.touche.en-avant')).toHaveCount(1)
  await expect(dessin.locator('.touche.blanche').first()).toHaveClass(/en-avant/)
  await expect(dessin).toBeInViewport({ ratio: 1 })
  await expect(page.getByTestId('consigne').locator('.consigne')).toBeInViewport({ ratio: 1 })
})

test('par défaut, chaque touche du jeu libre a le fond de SON repère', async ({ page }) => {
  await page.goto('./#/jouer')
  const rgb = (hexa: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hexa.slice(i, i + 2), 16)).join(', ')})`
  const fonds = await page.locator('.touche.blanche .gommette').evaluateAll((l) => l.map((e) => getComputedStyle(e).backgroundColor))
  expect(fonds).toEqual(PIANO_DE_LA_FAMILLE.map((t) => rgb(PALETTE[t.couleur].fond)))
})

for (const [quoi, midi, phrase] of [['tel quel', 67, 'j’entends Sol (rond vert).'], ['appris', 68.2, 'j’entends la touche Sol (rond vert) de votre clavier.']] as const) {
  test(`au micro, clavier ${quoi} : la note entendue se dit avec son dessin, pas « vert » tout court (#144)`, async ({ page }) => {
    await fauxMicro(page, [{ midi }])
    if (quoi === 'appris') await page.addInitScript(() => localStorage.setItem('doremi.clavier', '{"hz":[277.2,307.6,343.2,370,420.1,468.9,520.3]}'))
    await page.goto('./#/morceaux/coucou')
    await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
    await expect(page.getByTestId('entendu')).toContainText(phrase, { timeout: 8000 })
  })
}

/** Le milieu de chaque dessin, en hauteur : le rond à jouer bat, son milieu ne bouge pas. */
const milieux = (ronds: Locator) => ronds.evaluateAll((es) => es.map((e) => { const r = e.getBoundingClientRect(); return (r.top + r.bottom) / 2 }))

for (const [largeur, hauteur] of [[360, 640], [640, 360]] as const) {
  test(`${largeur} × ${hauteur}, en gris : le Sol est plus haut que le Do sur la partition, et le clavier reste à l’écran (#147)`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await page.goto('./#/morceaux/ah-vous-dirai-je-maman')
    const ligne = page.getByTestId('partition').locator('.ligne').first()
    // Do Do Sol Sol : avec le piano de la famille, quatre fois le même signe.
    expect(new Set(await ligne.locator('svg.signe').evaluateAll((s) => s.map((x) => x.getAttribute('data-signe')))).size).toBe(1)
    const [do1, do2, sol1, sol2] = await milieux(ligne.locator('.ronde'))
    expect(do1! - do2!).toBeCloseTo(0, 0)
    expect(sol1! - sol2!).toBeCloseTo(0, 0)
    expect(do1! - sol1!).toBeGreaterThanOrEqual(7.5)
    await expect(page.getByRole('group', { name: 'Le clavier à l\'écran' })).toBeInViewport({ ratio: 1 })
    // Au ras de l'écran, un autre navigateur ou une police plus large le rognerait.
    for (const police of ['', 'DejaVu Sans']) {
      if (police) await page.addStyleTag({ content: `body { font-family: '${police}' !important; }` })
      const ecouter = (await page.getByRole('button', { name: 'Écouter' }).boundingBox())!
      expect(ecouter.y + ecouter.height, police).toBeLessThanOrEqual(hauteur - 12)
    }
  })
}

test('sur une tablette, les ronds grossis montent d’autant : le Sol reste bien plus haut que le Do (#147)', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 })
  await page.goto('./#/morceaux/ah-vous-dirai-je-maman')
  const [do1, , sol] = await milieux(page.getByTestId('partition').locator('.ligne').first().locator('.ronde'))
  expect(do1! - sol!).toBeGreaterThanOrEqual(11.5)
})

test('à la guitare aussi, plus la corde est aiguë, plus son rond est haut (#147)', async ({ page }) => {
  await page.goto('./#/morceaux/escalier-trois-cordes')
  const [sol, si, mi] = await milieux(page.getByTestId('partition').locator('.ligne').first().locator('.ronde'))
  expect(sol! - si!).toBeGreaterThanOrEqual(3.5)
  expect(si! - mi!).toBeGreaterThanOrEqual(5.5)
})

for (const largeur of [320, 360, 412]) {
  test(`liste des morceaux, en gris, ${largeur} px : les cinq ronds de chaque aperçu tiennent sur une rangée, les aigus plus haut (#147)`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 800 })
    await page.goto('./#/morceaux')
    const cartes = page.locator('.carte-morceau')
    await expect(cartes).toHaveCount(MORCEAUX.length)
    const vues = await cartes.evaluateAll((cs) => cs.map((c) => {
      const cadre = c.querySelector('.apercu')!.getBoundingClientRect()
      return {
        titre: c.querySelector('strong')!.textContent!,
        cadre: { gauche: cadre.left, droite: cadre.right, haut: cadre.top, bas: cadre.bottom },
        ronds: [...c.querySelectorAll('.apercu .pastille')].map((p) => { const r = p.getBoundingClientRect(); return { x: r.left, y: r.top, large: r.width, haut: r.height, signe: p.querySelector('.signe')!.getBoundingClientRect().width } }),
      }
    }))
    for (const { titre, cadre, ronds } of vues) {
      const notes = apercuDe(MORCEAUX.find((m) => m.titre === titre)!)
      expect(ronds, titre).toHaveLength(notes.length)
      ronds.forEach((r, i) => {
        expect(r.large - r.haut, titre).toBeCloseTo(0, 0)
        expect(r.signe, titre).toBeGreaterThan(9)
        expect(r.x, titre).toBeGreaterThanOrEqual(cadre.gauche - 0.5)
        expect(r.x + r.large, titre).toBeLessThanOrEqual(cadre.droite + 0.5)
        expect(r.y, titre).toBeGreaterThanOrEqual(cadre.haut - 0.5)
        expect(r.y + r.haut, titre).toBeLessThanOrEqual(cadre.bas + 0.5)
        // Une seule rangée : chacun à droite du précédent, sans le toucher.
        if (i > 0) expect(r.x, titre).toBeGreaterThan(ronds[i - 1]!.x + ronds[i - 1]!.large)
        ronds.forEach((autre, j) => {
          const [ici, la] = [r.y + r.haut / 2, autre.y + autre.haut / 2]
          if (notes[i]!.midi > notes[j]!.midi) expect(la - ici, titre).toBeGreaterThanOrEqual(0.9)
          if (notes[i]!.midi === notes[j]!.midi) expect(la - ici, titre).toBeCloseTo(0, 0)
        })
      })
      // L'ours reste le plus gros.
      const [ours, autres] = [true, false].map((o) => ronds.filter((_, i) => estOurs(notes[i]!.midi) === o).map((r) => r.large))
      if (ours!.length && autres!.length) expect(Math.min(...ours!), titre).toBeGreaterThan(Math.max(...autres!))
    }
  })
}
