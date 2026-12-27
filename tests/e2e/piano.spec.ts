import { expect, test } from './banc'
import { COULEURS } from '../../src/core/notes'
import { fauxMicro, type NoteJouee } from './faux-micro'

const BLANCHES = [60, 62, 64, 65, 67, 69, 71]

/** Les sept touches blanches l'une après l'autre, décalées de `ecart` demi-tons. */
function gamme(ecart = 0): NoteJouee[] {
  return BLANCHES.map((m, i) => ({ midi: m + ecart, debut: 0.3 + i * 1.6, duree: 1 }))
}

test('quelle note je joue : le La du diapason s’affiche juste, avec sa couleur', async ({ page }) => {
  await fauxMicro(page, [{ midi: 69 }])
  await page.goto('./')
  await page.getByRole('link', { name: /Vérifier le piano/ }).click()
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  const note = page.getByTestId('note')
  await expect(note.getByRole('img', { name: 'La, violet' })).toBeVisible()
  await expect(note).toContainText('Juste')
  await expect(note).toContainText('La 3')
  // Les chiffres sont rangés : rien à lire qu'un parent ne comprenne (revue globale, M2).
  await expect(note.getByText(/440,0 Hz/)).toBeHidden()
  await expect(note.locator('.detail')).toHaveText('La 3')
  await note.getByText('Pour les curieux').click()
  await expect(note.getByText('440,0 Hz · 0 centièmes de demi-ton')).toBeVisible()
  expect((await note.getByText('Pour les curieux').boundingBox())!.height).toBeGreaterThanOrEqual(48)
})

test('quelle note je joue : une touche 40 centièmes trop haut est dite « trop haut »', async ({ page }) => {
  await fauxMicro(page, [{ midi: 60.4 }])
  await page.goto('./#/piano')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await expect(page.getByTestId('note')).toContainText('Trop haut')
  await expect(page.getByTestId('note').getByRole('img', { name: 'Do, rouge' })).toBeVisible()
})

test('contrôle : sept touches justes, le clavier est déclaré juste', async ({ page }) => {
  await fauxMicro(page, gamme())
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await expect(page.getByTestId('consigne')).toContainText('Appuyez sur le Do')
  await expect(page.getByTestId('bilan')).toContainText('Votre clavier est juste', { timeout: 20_000 })
})

test('contrôle : un clavier redevenu juste efface l’ancien réglage « guitare accordée sur le clavier »', async ({ page }) => {
  await fauxMicro(page, gamme())
  await page.goto('./#/piano/controle')
  await page.evaluate(() => localStorage.setItem('doremi.la', '447.7'))
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await expect(page.getByTestId('bilan')).toContainText('Votre clavier est juste', { timeout: 20_000 })
  expect(await page.evaluate(() => localStorage.getItem('doremi.la'))).toBeNull()
})

test('contrôle : clavier 30 centièmes trop haut → on accorde la guitare dessus, et l’accordeur le sait', async ({ page }) => {
  await fauxMicro(page, gamme(0.3))
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  const bilan = page.getByTestId('bilan')
  await expect(bilan).toContainText('un peu trop haut partout', { timeout: 20_000 })
  await bilan.getByRole('button', { name: 'Accorder la guitare sur ce clavier' }).click()
  await bilan.getByRole('link', { name: /accorder la guitare/ }).click()
  // Le parent le sait avant même d'ouvrir le micro.
  await expect(page.getByText('Guitare accordée sur votre clavier')).toBeVisible()
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await expect(page.getByTestId('verdict')).toBeVisible()
  await expect(page.getByText(/qui sonne un peu plus haut que la normale/)).toBeVisible()
  await expect(page.getByText(/Hz/)).toHaveCount(0)
  await page.getByRole('button', { name: 'Revenir à l\'accord normal' }).click()
  await expect(page.getByText('Guitare accordée sur votre clavier')).toHaveCount(0)
})

test('contrôle : clavier transposé d’un ton → l’écran demande confirmation puis nomme « Transpose »', async ({ page }) => {
  await fauxMicro(page, [{ midi: 62 }])
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await expect(page.getByTestId('consigne')).toContainText('J\'entends un Ré')
  // La touche à appuyer est « entourée » : ni le mot « jaune », ni la couleur d'une note (revue globale, C4).
  await expect(page.getByTestId('consigne')).toContainText('la touche entourée à l\'écran')
  await expect(page.getByTestId('consigne')).not.toContainText(/jaune/i)
  const fond = await page.locator('.clavier .touche.en-avant').first().evaluate((e) => getComputedStyle(e).backgroundColor)
  const notes = await page.evaluate((couleurs: string[]) => couleurs.map((c) => { const d = document.createElement('i'); d.style.color = c; document.body.append(d); const v = getComputedStyle(d).color; d.remove(); return v }), Object.values(COULEURS).map((c) => c.fond))
  expect(notes.length).toBeGreaterThanOrEqual(7)
  expect(notes).not.toContain(fond)
  // Elle bat par son bord, pas par une couleur : le fond reste le même tout au long de l'animation.
  const touche = page.locator('.clavier .touche.en-avant').first()
  expect(await touche.evaluate((e) => getComputedStyle(e).animationName)).toBe('appel-bord')
  const fonds = new Set<string>()
  for (let i = 0; i < 12; i++) {
    fonds.add(await touche.evaluate((e) => getComputedStyle(e).backgroundColor))
    await page.waitForTimeout(90)
  }
  expect([...fonds]).toEqual([fond])
  // À 360 × 640, la touche entourée et la consigne se voient ensemble (le bouton « Oui » est juste dessous).
  await page.setViewportSize({ width: 360, height: 640 })
  await expect(touche).toBeInViewport({ ratio: 1 })
  await expect(page.getByTestId('consigne').locator('.consigne')).toBeInViewport({ ratio: 1 })
  // On confirme à chaque touche : le faux clavier sonne toujours un ton plus haut.
  const confirmer = page.getByRole('button', { name: 'Oui, c\'est bien cette touche' })
  await confirmer.click()
  await expect(page.getByRole('listitem', { name: 'Do : sonne Ré' })).toBeVisible()
})

test('la corde à jouer et la touche noire montrées ne prennent jamais la couleur d’une note (relecture des tests du lot 9a)', async ({ page }) => {
  const notes = Object.values(COULEURS).map((c) => `rgb(${[1, 3, 5].map((i) => parseInt(c.fond.slice(i, i + 2), 16)).join(', ')})`)
  await page.goto('./#/morceaux/petit-train')
  const corde = page.locator('.fil.en-avant')
  expect(await corde.evaluate((e) => getComputedStyle(e).animationName)).toBe('appel-fil')
  const fonds = new Set<string>()
  for (let i = 0; i < 8; i++) {
    fonds.add(await corde.evaluate((e) => getComputedStyle(e).backgroundColor))
    await page.waitForTimeout(130)
  }
  // Blanc voilé, le même tout au long du battement.
  expect([...fonds]).toEqual(['rgba(255, 255, 255, 0.75)'])
  // La règle de la touche noire montrée, lue telle que le navigateur l'applique.
  const noire = await page.evaluate(() => {
    const e = document.createElement('button')
    e.className = 'touche noire en-avant'
    const clavier = document.createElement('div')
    clavier.className = 'clavier'
    clavier.append(e)
    document.body.append(clavier)
    return getComputedStyle(e).backgroundColor
  })
  expect(notes).not.toContain(noire)
  expect(noire).toBe('rgb(43, 33, 64)')
})
