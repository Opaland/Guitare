import type { Page } from '@playwright/test'
import { lignesDifferentes, MORCEAUX, type Note } from '../../src/core/morceaux'
import { expect, test } from './banc'
import { fauxMicro } from './faux-micro'

/** Lot 68 : la vraie portée, au choix du parent. */

const choix = (page: Page) => page.getByRole('button', { name: 'Sur une vraie portée', exact: true })
const surPortee = (page: Page) => page.addInitScript(() => localStorage.setItem('doremi.portee', 'oui'))
const AU_PIANO = MORCEAUX.filter((m) => m.instrument === 'clavier')

/** Pour chaque rangée : la clé et chaque rond, mesurés à l'écran contre les lignes dessinées, en interlignes depuis celle du bas. */
const mesurer = (page: Page) => page.locator('.sur-portee .ligne:not(.partie)').evaluateAll((rangees) => rangees.map((l) => {
  const milieu = (e: Element) => (e.getBoundingClientRect().top + e.getBoundingClientRect().bottom) / 2
  const traits = [...l.querySelectorAll('.portee line')]
  const lignes = traits.map(milieu)
  const inter = (lignes[0]! - lignes[4]!) / 4
  const cadre = l.querySelector('.portee')!.getBoundingClientRect()
  const cle = l.querySelector('.portee path')!.getBoundingClientRect()
  return {
    traits: traits.filter((t) => getComputedStyle(t).stroke !== 'none' && parseFloat(getComputedStyle(t).strokeWidth) >= 1).length,
    cle: { droite: cle.right, haut: (lignes[0]! - cle.top) / inter, bas: (lignes[0]! - cle.bottom) / inter },
    ronds: [...l.querySelectorAll<HTMLElement>('.ronde')].map((e) => {
      const r = e.getBoundingClientRect()
      const x = (r.left + r.right) / 2
      return {
        place: (lignes[0]! - milieu(e)) / inter, gauche: x - e.offsetWidth / 2, droite: x + e.offsetWidth / 2, bord: cadre.right,
        taille: e.offsetHeight / inter,
        petites: [...e.querySelectorAll<HTMLElement>('.ligne-ajoutee')].map((p) => ({ place: (lignes[0]! - milieu(p)) / inter, depasse: (p.offsetWidth - e.offsetWidth) / 2, visible: p.offsetHeight >= 1 && getComputedStyle(p).backgroundImage + getComputedStyle(p).backgroundColor !== 'nonergba(0, 0, 0, 0)' })),
      }
    }),
  }
}))

/** Les places justes, en interlignes depuis la ligne du bas (le Mi) ; écrites à la main. */
const PLACES: Record<number, number> = { 55: -2.5, 59: -1.5, 60: -1, 62: -0.5, 64: 0, 65: 0.5, 67: 1, 69: 1.5, 71: 2, 72: 2.5, 74: 3, 76: 3.5, 77: 4 }
const PETITES: Record<number, number[]> = { 55: [-1, -2], 59: [-1], 60: [-1] }

function verifier(ou: string, vues: Awaited<ReturnType<typeof mesurer>>, lignes: readonly (readonly Note[])[]) {
  expect(vues.length, ou).toBeGreaterThan(0)
  vues.forEach(({ traits, cle, ronds }, l) => {
    expect(traits, ou).toBe(5)
    // La clé de sol s'enroule sur la deuxième ligne : elle monte à 4,4 interlignes au-dessus et descend à 2,6 au-dessous.
    expect(cle.haut, ou).toBeCloseTo(5.4, 0)
    expect(cle.bas, ou).toBeCloseTo(-1.6, 0)
    expect(ronds, ou).toHaveLength(lignes[l]!.length)
    ronds.forEach((r, i) => {
      const { midi, temps } = lignes[l]![i]!
      const note = `${ou}, note ${i + 1}`
      expect(Math.abs(r.place - PLACES[midi]!), `${note} : ${midi} vu à ${r.place}`).toBeLessThan(0.1)
      if (temps >= 1) expect(Math.abs(r.taille - 1), `${note} : un interligne`).toBeLessThan(0.08)
      // À leur place exacte, même autour de la note à jouer : elles s'alignent d'une note à l'autre (lot 70).
      expect(r.petites, note).toHaveLength((PETITES[midi] ?? []).length)
      r.petites.forEach((p, j) => expect(Math.abs(p.place - PETITES[midi]![j]!), `${note} : petite ligne ${j + 1} à ${p.place}`).toBeLessThan(0.04))
      for (const p of r.petites) expect(p.visible && p.depasse >= 1.5, note).toBe(true)
      expect(r.gauche, `${note} : après la clé`).toBeGreaterThan(i === 0 ? cle.droite : ronds[i - 1]!.droite + (r.petites[0]?.depasse ?? 0) + (ronds[i - 1]!.petites[0]?.depasse ?? 0) + 1)
      expect(r.droite, note).toBeLessThanOrEqual(r.bord + 1)
    })
  })
}

test('« Sur une vraie portée » pose les mêmes ronds et lapins sur les cinq lignes, se retient, et s’enlève', async ({ page }) => {
  await page.goto('./#/morceaux/ah-vous-dirai-je-maman')
  await expect(page.locator('.portee')).toHaveCount(0)
  await expect(choix(page)).toHaveAttribute('aria-pressed', 'false')
  await choix(page).click()
  await expect(choix(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.portee').first().locator('line')).toHaveCount(5)
  await page.reload()
  await expect(page.locator('.portee').first()).toBeVisible()
  await expect(page.locator('.ronde').first()).toHaveAccessibleName(/^Do, /)
  await page.goto('./#/morceaux/coucou')
  await expect(page.locator('.portee').first()).toBeVisible()
  await expect(page.locator('.ronde .signe[data-signe="lapin"]').first()).toBeVisible()
  await choix(page).click()
  await expect(page.locator('.portee')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.ronde').first()).toBeVisible()
  await expect(page.locator('.portee')).toHaveCount(0)
})

test('un morceau commencé garde sa place quand la portée s’affiche', async ({ page }) => {
  await page.goto('./#/morceaux/au-clair-de-la-lune')
  for (let i = 0; i < 2; i++) await page.locator('.touche.en-avant').click()
  await choix(page).click()
  await expect(page.locator('.ronde-faite')).toHaveCount(2)
  await expect(page.locator('.sur-portee .ronde-active')).toHaveAccessibleName(/^Do, /)
})

test('à la guitare, pas de portée : la clé de sol est celle du piano', async ({ page }) => {
  await surPortee(page)
  await page.goto('./#/morceaux/petit-train')
  await expect(page.locator('.ronde').first()).toBeVisible()
  await expect(page.locator('.portee')).toHaveCount(0)
  await expect(choix(page)).toHaveCount(0)
})

for (const [largeur, hauteur] of [[360, 640], [320, 568], [640, 360], [568, 320], [393, 851], [800, 1280]] as const) {
  test(`portée, ${largeur} × ${hauteur} : chaque note à sa place, et la note, sa touche et « Écouter » à l’écran ensemble`, async ({ page }) => {
    test.slow()
    await page.setViewportSize({ width: largeur, height: hauteur })
    await surPortee(page)
    for (const m of AU_PIANO) {
      await page.goto(`./#/morceaux/${m.id}`)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(m.titre)
      await expect(page.locator('.sur-portee .ronde-active'), m.id).toBeInViewport({ ratio: 1 })
      await expect(page.locator('.touche.en-avant'), m.id).toBeInViewport({ ratio: 1 })
      await expect(page.getByRole('button', { name: 'Écouter' }), m.id).toBeInViewport({ ratio: 1 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth), m.id).toBeLessThanOrEqual(largeur)
      verifier(m.id, await mesurer(page), m.lignes)
    }
  })
}

for (const [largeur, hauteur] of [[360, 640], [640, 360]] as const) {
  test(`portée, ${largeur} × ${hauteur} : toutes les lignes, jouées seules, gardent les notes à leur place`, async ({ page }) => {
    test.slow()
    await page.setViewportSize({ width: largeur, height: hauteur })
    await surPortee(page)
    for (const m of AU_PIANO) for (const ligne of lignesDifferentes(m).slice(1)) {
      await page.goto(`./#/morceaux/${m.id}/ligne/${ligne}`)
      await expect(page.getByText(`la ligne ${ligne} sur ${m.lignes.length}`)).toBeVisible()
      await expect(page.locator('.ronde')).toHaveCount(m.lignes[ligne - 1]!.length)
      verifier(`${m.id}, ligne ${ligne}`, await mesurer(page), [m.lignes[ligne - 1]!])
    }
  })
}

test('sur la portée, le vrai clavier fait avancer la note, et l’anneau la montre', async ({ page }) => {
  await surPortee(page)
  await fauxMicro(page, [67, 64, 67].map((midi, i) => ({ midi, debut: 0.5 + i * 1.1, duree: 0.6 })))
  await page.goto('./#/morceaux/coucou')
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect(page.locator('.sur-portee .ligne:not(.partie) .ronde-faite')).toHaveCount(1, { timeout: 20_000 })
  // L'anneau bat, de 4 à 7 px.
  const anneau = await page.locator('.ronde-active').evaluate((e) => Math.max(...[...getComputedStyle(e).boxShadow.matchAll(/([\d.]+)px/g)].map((m) => Number(m[1]))))
  expect(anneau).toBeGreaterThanOrEqual(4)
  expect(anneau).toBeLessThanOrEqual(7)
  // Le rond s'efface en douceur : on attend la fin du fondu (rouge en CI le 31/12, lu à mi-chemin).
  await expect.poll(() => page.locator('.ligne:not(.partie) .ronde-faite').first().evaluate((e) => Number(getComputedStyle(e).opacity))).toBeLessThan(0.6)
})

for (const [largeur, hauteur] of [[320, 568], [360, 640], [393, 851]] as const) {
  test(`portée au micro, ${largeur} × ${hauteur} : la note, sa touche, ce qu’on entend et « Écouter » à l’écran ensemble`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await surPortee(page)
    await fauxMicro(page, [])
    for (const id of ['coucou', 'au-clair-de-la-lune', 'ah-vous-dirai-je-maman', 'frere-jacques', 'a-la-claire-fontaine', 'vive-le-vent']) {
      await page.goto('about:blank')
      await page.goto(`./#/morceaux/${id}`)
      await page.addStyleTag({ content: ':root { letter-spacing: 0.05em; }' })
      await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
      for (const quoi of [page.getByTestId('entendu'), page.locator('.ronde-active'), page.locator('.touche.en-avant'), page.getByRole('button', { name: 'Écouter' })]) await expect(quoi, id).toBeInViewport({ ratio: 1 })
    }
  })
}

test('la portée avance ligne à ligne, et l’instrument ne bouge pas sous le doigt', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await surPortee(page)
  await page.goto('./#/morceaux/coucou')
  const haut = () => page.locator('.clavier').evaluate((e) => Math.round(e.getBoundingClientRect().top + window.scrollY))
  const avant = await haut()
  for (let i = 0; i < 2; i++) await page.locator('.touche.en-avant').click()
  await expect(page.locator('.lignes')).toHaveAttribute('data-premiere', '1')
  await expect(page.locator('.ligne.partie .portee')).toHaveCount(1)
  expect(await haut()).toBe(avant)
})

test('les deux repères donnés au parent sont justes, et sans ambiguïté sur les deux verts', async ({ page }) => {
  await surPortee(page)
  await page.goto('./#/morceaux/coucou')
  await expect(page.getByRole('region', { name: 'Pour le parent' })).toContainText(/le Mi \(lapin orange\) est sur la ligne du bas, le Sol \(rond vert\) sur la deuxième/)
})

test('un appareil qui refuse de garder le choix le dit', async ({ page }) => {
  await page.goto('./#/morceaux/coucou')
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('plein') } })
  await choix(page).click()
  await expect(page.locator('.portee').first()).toBeVisible()
  await expect(page.getByRole('alert').filter({ hasText: 'Ce choix n’a pas pu être gardé' })).toBeVisible()
})
