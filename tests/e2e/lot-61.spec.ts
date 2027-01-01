import type { Page } from '@playwright/test'
import { apercuDe, lignesDifferentes, MORCEAUX, rangBlanche, type Morceau } from '../../src/core/morceaux'
import { expect, test } from './banc'
import { fauxMicro } from './faux-micro'

/** Lot 61 (#179) : dans un morceau, une note est toujours à la même hauteur, et deux voisines s'écartent assez pour se voir en gris. */

/** Le cadre des ronds de chaque rangée, sans transformation : le rond à jouer bat, et la partition glisse d'une ligne à l'autre. */
const rangees = (page: Page) => page.getByTestId('partition').locator('.ligne:not(.partie)').evaluateAll((ls) => ls.map((l) => {
  const haut = l.getBoundingClientRect().top
  return [...l.querySelectorAll<HTMLElement>('.ronde')].map((e) => {
    const r = e.getBoundingClientRect()
    const mot = e.parentElement!.querySelector('.syllabe')?.getBoundingClientRect()
    return { milieu: (r.top + r.bottom) / 2 - haut, bas: (r.top + r.bottom) / 2 - haut + e.offsetHeight / 2, gauche: (r.left + r.right) / 2 - e.offsetWidth / 2, droite: (r.left + r.right) / 2 + e.offsetWidth / 2, taille: e.offsetHeight, mot: mot && mot.top - haut }
  })
}))

/** Vérifie des rangées contre les hauteurs déjà vues du morceau, et les y ajoute. */
function comparer(m: Morceau, vues: Awaited<ReturnType<typeof rangees>>, premiere: number, hauteurs: Map<number, number>) {
  vues.forEach((ronds, l) => {
    const ligne = m.lignes[premiere + l]!
    const ou = `${m.id}, ligne ${premiere + l + 1}`
    expect(ronds, ou).toHaveLength(ligne.length)
    const tailles = new Map<string, number>()
    ronds.forEach((r, i) => {
      const { midi, temps } = ligne[i]!
      const deja = hauteurs.get(midi) ?? r.milieu
      expect(Math.abs(r.milieu - deja), `${ou}, note ${i + 1} : même hauteur`).toBeLessThanOrEqual(1)
      hauteurs.set(midi, deja)
      const genre = `${midi < 52}${temps < 1}`
      expect(Math.abs(r.taille - (tailles.get(genre) ?? r.taille)), `${ou}, note ${i + 1} : même taille`).toBeLessThanOrEqual(1)
      tailles.set(genre, r.taille)
      if (i > 0) expect(r.gauche, `${ou}, note ${i + 1} : à côté, pas dessus`).toBeGreaterThan(ronds[i - 1]!.droite + 3)
      if (r.mot !== undefined) expect(r.mot, `${ou}, note ${i + 1} : le mot dessous`).toBeGreaterThan(r.bas + 8)
    })
  })
}

function ecarts(m: Morceau, hauteurs: Map<number, number>) {
  const midis = [...hauteurs.keys()].sort((a, b) => a - b)
  midis.slice(1).forEach((midi, i) => {
    const ecart = hauteurs.get(midis[i]!)! - hauteurs.get(midi)!
    expect(ecart, `${m.id} : du ${midis[i]} au ${midi}, ${rangBlanche(midi) - rangBlanche(midis[i]!)} touche(s)`).toBeGreaterThanOrEqual(4.7)
  })
}

const PAR_SIX = [0, 6, 12, 18, 24].map((i) => MORCEAUX.slice(i, i + 6))
if (PAR_SIX.flat().length !== MORCEAUX.length) throw new Error('un morceau échappe aux parcours : ajoutez un groupe')

for (const [largeur, hauteur] of [[360, 640], [320, 568], [640, 360]] as const) for (const groupe of PAR_SIX) {
  test(`${largeur} × ${hauteur}, ${groupe[0]!.id} et la suite : une note garde sa hauteur sur toutes les lignes, même jouées seules ; deux voisines s’écartent`, async ({ page }) => {
    test.slow()
    await page.setViewportSize({ width: largeur, height: hauteur })
    for (const m of groupe) {
      const hauteurs = new Map<number, number>()
      await page.goto(`./#/morceaux/${m.id}`)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(m.titre)
      const vues = await rangees(page)
      expect(vues, m.id).toHaveLength(Math.min(2, m.lignes.length))
      comparer(m, vues, 0, hauteurs)
      for (const ligne of lignesDifferentes(m)) {
        await page.goto(`./#/morceaux/${m.id}/ligne/${ligne}`)
        await expect(page.getByTestId('partition').locator('.ronde')).toHaveCount(m.lignes[ligne - 1]!.length)
        await expect(page.getByText(`la ligne ${ligne} sur ${m.lignes.length}`)).toBeVisible()
        comparer(m, await rangees(page), ligne - 1, hauteurs)
      }
      expect(hauteurs.size, m.id).toBeGreaterThanOrEqual(2)
      ecarts(m, hauteurs)
    }
  })
}

for (const [largeur, hauteur, taille] of [[360, 640, 100], [360, 640, 150], [320, 568, 100], [640, 360, 100], [412, 823, 100], [393, 851, 100]] as const) for (const police of ['', 'DejaVu Sans']) {
  test(`${largeur} × ${hauteur} à ${taille} %${police && `, ${police}`} : tous les morceaux montrent ensemble la note${taille === 100 ? ', la touche et « Écouter »' : ' et la touche'}`, async ({ page }) => {
    test.slow()
    await page.setViewportSize({ width: largeur, height: hauteur })
    await page.goto('./#/')
    await page.addStyleTag({ content: `html { font-size: ${taille}% !important } ${police && `body { font-family: '${police}' !important }`}` })
    for (const m of MORCEAUX) {
      await page.goto(`./#/morceaux/${m.id}`)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(m.titre)
      await expect(page.locator('.ronde-active'), m.id).toBeInViewport({ ratio: 1 })
      await expect(page.locator('.touche.en-avant, .fil.en-avant'), m.id).toBeInViewport({ ratio: 1 })
      // En gros texte, « Écouter » était déjà sous l'écran dans certains morceaux.
      if (taille === 100) expect(hauteur - (await page.getByRole('button', { name: 'Écouter' }).evaluate((b) => b.getBoundingClientRect().bottom)), m.id).toBeGreaterThanOrEqual(8)
      expect(await page.evaluate(() => document.documentElement.scrollWidth), m.id).toBeLessThanOrEqual(largeur)
    }
  })
}

// Droit (320 et 360 px de large), le parcours du lot 16 le vérifie déjà, « Écouter » compris (morceaux.spec.ts).
test('au micro, 640 × 360 : la note, sa touche et ce qu’on entend restent à l’écran, même quand le morceau monte haut', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 })
  await fauxMicro(page, [])
  for (const id of ['ah-vous-dirai-je-maman', 'frere-jacques', 'il-etait-une-bergere']) {
    await page.goto('about:blank')
    await page.goto(`./#/morceaux/${id}`)
    await page.addStyleTag({ content: "body { font-family: 'DejaVu Sans' !important }" })
    await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
    await expect(page.getByTestId('entendu'), id).toBeVisible()
    await expect(page.locator('.ronde-active'), id).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.touche.en-avant'), id).toBeInViewport({ ratio: 1 })
    await expect(page.getByTestId('entendu'), id).toBeInViewport({ ratio: 1 })
  }
})

test('« Je descends l’escalier » : la ligne longue rapetisse seule, les autres gardent leurs gros ronds (revue du lot 61)', async ({ page }) => {
  for (const [largeur, hauteur] of [[360, 640], [1280, 800]] as const) {
    await page.setViewportSize({ width: largeur, height: hauteur })
    // La troisième : huit notes courtes, 72 % d'un rond de 40 px.
    for (const [ligne, taille] of [[1, 56], [3, 29]] as const) {
      await page.goto(`./#/morceaux/mi-re-do/ligne/${ligne}`)
      await expect(page.getByText(`la ligne ${ligne} sur 4`)).toBeVisible()
      expect(Math.max(...(await rangees(page))[0]!.map((r) => r.taille)), `${largeur} × ${hauteur}, ligne ${ligne}`).toBe(taille)
    }
  }
})

for (const largeur of [320, 360, 412]) {
  test(`liste des morceaux, ${largeur} px : sur l’aperçu aussi, deux notes voisines s’écartent d’au moins 5 px, sur une rangée`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 800 })
    await page.goto('./#/morceaux')
    await expect(page.locator('.carte-morceau')).toHaveCount(MORCEAUX.length)
    for (const m of MORCEAUX) {
      const ronds = await page.locator('.carte-morceau').filter({ has: page.getByText(m.titre, { exact: true }) }).locator('.pastille').evaluateAll((ps) => ps.map((p) => {
        const r = p.getBoundingClientRect()
        return { milieu: (r.top + r.bottom) / 2, gauche: r.left, droite: r.right }
      }))
      const notes = apercuDe(m)
      expect(ronds, m.id).toHaveLength(notes.length)
      const hauteurs = new Map<number, number>()
      ronds.forEach((r, i) => {
        const deja = hauteurs.get(notes[i]!.midi) ?? r.milieu
        expect(Math.abs(r.milieu - deja), m.id).toBeLessThanOrEqual(1)
        hauteurs.set(notes[i]!.midi, deja)
        if (i > 0) expect(r.gauche, m.id).toBeGreaterThan(ronds[i - 1]!.droite)
      })
      ecarts(m, hauteurs)
    }
  })
}

test('le coin des parents dit ce que la hauteur des ronds veut dire', async ({ page }) => {
  await page.goto('./#/parents/gommettes')
  await expect(page.getByText(/Dans un morceau, plus le rond est haut.*La même note est à la même hauteur sur toutes les lignes/)).toBeVisible()
})

test('568 × 320 : sur les plus petits ronds, le signe fait au moins 9 px et le nom ne le touche pas (#188)', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 })
  await page.goto('./#/morceaux/le-bon-roi-dagobert')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Le bon roi Dagobert')
  const ronds = await page.getByTestId('partition').locator('.ronde').evaluateAll((l) => l.map((r) => {
    const signe = r.querySelector('.signe')!
    const nom = document.createRange()
    nom.selectNodeContents(r.lastChild!)
    // Le haut des lettres : le milieu de leur ligne moins la moitié du corps (le cadre d'une police déborde de sa taille).
    const n = nom.getBoundingClientRect()
    const corps = parseFloat(getComputedStyle(r).fontSize) * (r.getBoundingClientRect().height / (r as HTMLElement).offsetHeight)
    const s = signe.getBoundingClientRect()
    const b = r.getBoundingClientRect()
    return { dedans: s.top >= b.top - 0.5 && s.bottom <= b.bottom + 0.5, signe: s.width, entre: (n.top + n.bottom) / 2 - corps / 2 - s.bottom }
  }))
  expect(ronds.length).toBeGreaterThan(0)
  for (const r of ronds) {
    expect(r.signe).toBeGreaterThanOrEqual(8.9)
    expect(r.entre).toBeGreaterThanOrEqual(0)
    expect(r.dedans, 'le signe reste dans son rond').toBe(true)
  }
})

test('lecteur d’écran : le Si grave se dit autrement que le Si du haut (#205)', async ({ page }) => {
  const grave = MORCEAUX.find((m) => m.lignes.flat().some((n) => n.midi === 59))!
  await page.goto(`./#/morceaux/${grave.id}/ligne/${grave.lignes.findIndex((l) => l.some((n) => n.midi === 59)) + 1}`)
  await expect(page.getByTestId('partition').getByRole('img', { name: /^Si grave,/ }).first()).toBeAttached()
})

test('lecteur d’écran : « Sol grave » au piano ; à la guitare, la corde de Sol et de Si ne se disent pas « graves » (#205)', async ({ page }) => {
  await page.goto('./#/morceaux/frere-jacques/ligne/7')
  await expect(page.getByTestId('partition').getByRole('img', { name: /^Sol grave,/ }).first()).toBeAttached()
  await page.goto('./#/morceaux/escalier-trois-cordes')
  const partition = page.getByTestId('partition')
  await expect(partition.getByRole('img', { name: /^Sol,/ }).first()).toBeAttached()
  await expect(partition.getByRole('img', { name: /^(Sol|Si) grave,/ })).toHaveCount(0)
})

test('dans la liste, un sapin signale les trois airs de Noël, sans cacher leurs ronds (#205)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/morceaux')
  await expect(page.locator('.carte-morceau .sapin')).toHaveCount(3)
  for (const titre of ['Vive le vent (Jingle Bells)', 'Douce nuit', 'Mon beau sapin']) {
    const carte = page.getByRole('link', { name: `${titre}, air de Noël` })
    const sapin = (await carte.locator('.sapin').boundingBox())!
    for (const rond of await carte.locator('.apercu > span').all()) {
      const r = (await rond.boundingBox())!
      expect(sapin.x + sapin.width <= r.x || r.x + r.width <= sapin.x || sapin.y + sapin.height <= r.y + 1 || r.y + r.height <= sapin.y, titre).toBe(true)
    }
  }
})
