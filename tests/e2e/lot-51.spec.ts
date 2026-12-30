import type { Locator, Page } from '@playwright/test'
import { accord, ACCORDS, RONDE } from '../../src/core/accords'
import { CORDES } from '../../src/core/guitare'
import { morceau } from '../../src/core/morceaux'
import { nom, PALETTE, type Attribution, type NoteBlanche } from '../../src/core/notes'
import { expect, test, unSonDeLApplication, vraieGuitare } from './banc'
import { fauxMicro } from './faux-micro'
import { appuyerSurLesTouches, decalees } from './touches'

/** Lot 51 : des promesses notées dans docs/LOTS.md, qu'aucun test ne tenait (lots 11 et 40). */

// Aucune n'est à sa couleur d'origine : une note restée aux gommettes de l'application se voit.
const CHOISIES: Attribution = { Do: 'gris', Ré: 'marron', Mi: 'rose', Fa: 'bleu', Sol: 'bleu-clair', La: 'vert', Si: 'violet' }
const choisirSesCouleurs = (page: Page) => page.addInitScript((c) => localStorage.setItem('doremi.couleurs', c), JSON.stringify(CHOISIES))
const rgb = (hexa: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hexa.slice(i, i + 2), 16)).join(', ')})`
const teinte = (midi: number) => PALETTE[CHOISIES[nom(midi) as NoteBlanche]]
const attendues = (midis: readonly number[]) => midis.map((m) => rgb(teinte(m).fond))
const fonds = (l: Locator) => l.evaluateAll((es) => es.map((e) => getComputedStyle(e).backgroundColor))
const SEPT = [60, 62, 64, 65, 67, 69, 71]

test('mes couleurs : chaque rond de la partition les prend, et le dit (lot 11)', async ({ page }) => {
  await choisirSesCouleurs(page)
  // À elles trois, ces lignes ont les sept notes blanches, au clavier et à la guitare.
  const vues = new Set<string>()
  for (const [id, ligne] of [['mi-re-do', 1], ['frere-jacques', 5], ['escalier-trois-cordes', 1]] as const) {
    await page.goto(`./#/morceaux/${id}/ligne/${ligne}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(morceau(id)!.titre)
    const ronds = page.getByTestId('partition').locator('.ronde')
    const midis = morceau(id)!.lignes[ligne - 1]!.map((n) => n.midi)
    expect(await fonds(ronds), id).toEqual(attendues(midis))
    await expect(ronds.first(), id).toHaveAccessibleName(new RegExp(`^${nom(midis[0]!)}, ${teinte(midis[0]!).nom}(,|$)`))
    midis.forEach((m) => vues.add(nom(m)))
  }
  expect([...vues].sort()).toEqual(Object.keys(CHOISIES).sort())
})

test('mes couleurs : les accords, leurs touches, la consigne et les doigts sur le manche les prennent (lot 11)', async ({ page }) => {
  await vraieGuitare(page)
  await choisirSesCouleurs(page)
  await page.goto('./#/accords')
  const ronde = page.getByRole('group', { name: 'Les quatre accords magiques, dans l\'ordre' }).getByRole('button')
  expect(await fonds(ronde)).toEqual(attendues([...RONDE, 'mim' as const].map((id) => accord(id).fondamentale)))
  expect(await fonds(page.getByRole('group', { name: 'Les touches de l\'accord' }).locator('.gommette'))).toEqual(attendues(SEPT))
  await page.getByRole('button', { name: 'Sol majeur, bleu clair' }).click()
  await expect(page.getByTestId('chef')).toContainText('Sol (bleu clair)')
  await expect(page.getByTestId('chef').locator('.pastille')).toHaveCSS('background-color', rgb(PALETTE['bleu-clair'].fond))

  // La main du parent : l'accord entier, avec un doigt sur chaque note qui n'est pas une corde à vide.
  let doigts = 0
  for (const { id } of ACCORDS) {
    await page.goto(`./#/accords/${id}/guitare`)
    await page.getByRole('button', { name: 'Version parent' }).click()
    const midis = accord(id).guitare.complet.flatMap((c, i) => (c > 0 ? [CORDES[i]!.midi + c] : [])).filter((m) => nom(m) in CHOISIES)
    const ronds = page.locator('.diagramme .doigt')
    await expect(page.locator('.diagramme')).toHaveAttribute('aria-label', new RegExp(`^${accord(id).nomComplet}`))
    const vus = await ronds.evaluateAll((es) => es.map((e) => [e.nextElementSibling!.textContent!, getComputedStyle(e).fill]))
    expect(vus.filter(([n]) => n! in CHOISIES), id).toEqual(midis.map((m) => [nom(m), rgb(teinte(m).fond)]))
    doigts += midis.length
  }
  expect(doigts).toBeGreaterThan(5)
})

test('mes couleurs : les cordes à toucher les prennent (lot 11)', async ({ page }) => {
  await vraieGuitare(page)
  await choisirSesCouleurs(page)
  await page.goto('./#/morceaux/petit-train')
  const manche = page.getByRole('group', { name: 'Les cordes de la guitare' })
  // La grosse corde en haut, comme quand on regarde sa guitare.
  const utiles = CORDES.filter((c) => morceau('petit-train')!.lignes.flat().some((n) => n.midi === c.midi)).map((c) => c.midi)
  expect(utiles.length).toBeGreaterThan(1)
  expect(await fonds(manche.locator('.gommette'))).toEqual(attendues(utiles))
})

test('la fiche de mesures ne part pas sur le réseau : on la lit, on la copie, c’est tout (lot 11)', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { balises: string[]; copie: string }
    w.balises = []
    // Une balise part en silence, et tous les navigateurs ne la montrent pas parmi les requêtes.
    Navigator.prototype.sendBeacon = (adresse) => (w.balises.push(String(adresse)), true)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t: string) => ((w.copie = t), Promise.resolve()) } })
  })
  await fauxMicro(page, [])
  const sorties: string[] = []
  page.on('websocket', (s) => sorties.push(s.url()))
  await page.goto('./#/piano/controle')
  await page.evaluate(() => navigator.serviceWorker?.ready)
  await page.waitForLoadState('networkidle')
  // Les sons de l'application finissent parfois d'arriver après le calme du réseau : demander l'un d'eux n'envoie rien.
  page.context().on('request', (r) => {
    if (r.method() !== 'GET' || !unSonDeLApplication(page, r.url())) sorties.push(`${r.method()} ${r.url()}`)
  })
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await appuyerSurLesTouches(page, decalees(0.3))
  const bilan = page.getByTestId('bilan')
  await bilan.locator('summary', { hasText: 'Les sept mesures' }).click()
  await expect(bilan.getByTestId('fiche')).toContainText('La : 447,')
  await bilan.getByRole('button', { name: 'Copier les mesures' }).click()
  await expect(bilan.getByText('Copié.')).toBeVisible()
  // Un envoi peut attendre que l'écran soit calme.
  await page.waitForTimeout(1500)
  expect(sorties).toEqual([])
  expect(await page.evaluate(() => (window as unknown as { balises: string[] }).balises)).toEqual([])
})

// —— Les liens du piano disent d'où l'on vient (revue du lot 40) ——

const titre = (page: Page) => page.getByRole('heading', { level: 1 })
const retour = (page: Page) => page.getByRole('link', { name: 'Retour', exact: true }).click()

for (const [quoi, midi, appris, lien] of [
  ['une touche fausse', 60.4, false, 'Contrôler le clavier'],
  ['un clavier appris', 68.2, true, 'Refaire le contrôle'],
] as const) {
  test(`venu d’un morceau, ${quoi} mène au contrôle : « Retour » ramène au morceau (lot 40)`, async ({ page }) => {
    if (appris) await page.addInitScript(() => localStorage.setItem('doremi.clavier', '{"hz":[277.2,307.6,343.2,370,420.1,468.9,520.3]}'))
    await fauxMicro(page, [{ midi }])
    await page.goto('./#/piano?de=morceaux%2Fcoucou')
    await page.getByRole('button', { name: 'Écouter le clavier' }).click()
    // Le lien de la réponse, pas l'onglet du haut qui porte parfois le même nom.
    await page.locator('[data-testid=geste], [data-testid=note]').getByRole('link', { name: lien }).click()
    // Le micro reste ouvert : le contrôle demande tout de suite sa première touche.
    await expect(page.getByTestId('consigne')).toContainText('Appuyez sur le Do')
    await retour(page)
    await expect(titre(page)).toHaveText('Coucou !')
  })
}

test('du bilan à la guitare : « Retour » ramène au contrôle, puis d’où l’on venait (lot 40)', async ({ page }) => {
  await vraieGuitare(page)
  await fauxMicro(page, [])
  await page.goto('./#/piano/controle?de=morceaux%2Fcoucou')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await appuyerSurLesTouches(page, decalees(0.3))
  await page.getByRole('button', { name: 'Accorder la guitare sur ce clavier' }).click()
  await page.getByRole('link', { name: 'C\'est noté : accorder la guitare' }).click()
  await expect(titre(page)).toHaveText('Accorder la guitare')
  await retour(page)
  await expect(titre(page)).toHaveText('Vérifier le piano')
  await retour(page)
  await expect(titre(page)).toHaveText('Coucou !')
})

test('du bilan aux morceaux : « Retour » ramène au contrôle, puis d’où l’on venait (lot 40)', async ({ page }) => {
  await fauxMicro(page, [])
  await page.goto('./#/piano/controle?de=parents%2Fessai')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await appuyerSurLesTouches(page, decalees(1))
  await page.getByRole('button', { name: 'Apprendre ce clavier tel qu\'il est' }).click()
  await page.getByRole('link', { name: 'Voir les morceaux' }).click()
  await expect(titre(page)).toHaveText('Jouer un morceau')
  await retour(page)
  await expect(titre(page)).toHaveText('Vérifier le piano')
  await retour(page)
  await expect(titre(page)).toHaveText('L\'essai en famille')
})
