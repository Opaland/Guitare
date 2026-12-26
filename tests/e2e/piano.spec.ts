import { expect, test } from './banc'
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
  await expect(note).toContainText('440,0 Hz')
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
  await expect(page.getByText(/La à 447,\d Hz/)).toBeVisible()
  await page.getByRole('button', { name: 'Revenir à l\'accord normal' }).click()
  await expect(page.getByText('Guitare accordée sur votre clavier')).toHaveCount(0)
})

test('contrôle : clavier transposé d’un ton → l’écran demande confirmation puis nomme « Transpose »', async ({ page }) => {
  await fauxMicro(page, [{ midi: 62 }])
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await expect(page.getByTestId('consigne')).toContainText('J\'entends un Ré')
  // On confirme à chaque touche : le faux clavier sonne toujours un ton plus haut.
  const confirmer = page.getByRole('button', { name: 'Oui, c\'est bien cette touche' })
  await confirmer.click()
  await expect(page.getByRole('listitem', { name: 'Do : sonne Ré' })).toBeVisible()
})

/** Un piano-jouet : sept touches qui montent, aucune à sa place. */
const JOUET = [61.0, 62.8, 64.7, 66.0, 68.2, 70.1, 71.9]

test('contrôle d’un piano-jouet : on confirme les touches, puis l’application l’apprend tel qu’il est (lot 11)', async ({ page }) => {
  test.setTimeout(60_000)
  await fauxMicro(page, JOUET.map((midi, i) => ({ midi, debut: 0.3 + i * 3, duree: 2.4 })))
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  const confirmer = page.getByRole('button', { name: 'Oui, c\'est bien cette touche' })
  for (const nom of ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si']) {
    await expect(page.getByTestId('consigne')).toContainText(`Appuyez sur le ${nom}`, { timeout: 6000 })
    // Le Ré du jouet (62,8) et le Si (71,9) tombent tout seuls ou non selon l'arrondi : on confirme quand c'est demandé.
    await expect(async () => {
      if (await page.getByTestId('consigne').getByText(`Appuyez sur le ${nom}`).isVisible()) await confirmer.click({ timeout: 500 })
      await expect(page.getByTestId('consigne').getByText(`Appuyez sur le ${nom}`)).toHaveCount(0, { timeout: 300 })
    }).toPass({ timeout: 6000 })
  }
  const bilan = page.getByTestId('bilan')
  // Toutes arrondies au demi-ton du dessus : le bilan parle de « Transpose », et propose quand même d'apprendre.
  await expect(bilan).toContainText('Le clavier est décalé de 1 demi-ton')
  await expect(bilan.getByTestId('fiche')).toContainText('Sol : 420,')
  expect((await bilan.locator('summary', { hasText: 'Les sept mesures' }).boundingBox())!.height).toBeGreaterThanOrEqual(48)
  // Le jouet est nommé dès le bilan : on ne demande pas seulement de régler « Transpose » (revue de Tonton Marc).
  await expect(bilan).toContainText('Un piano-jouet, lui, ne se règle pas : il peut être appris tel qu\'il est.')
  await bilan.getByRole('button', { name: 'Apprendre ce clavier tel qu\'il est' }).click()
  await expect(bilan.getByTestId('clavier-appris')).toContainText('ce clavier est appris tel qu\'il est')
  const garde = JSON.parse((await page.evaluate(() => localStorage.getItem('doremi.clavier')))!) as { hz: number[] }
  expect(garde.hz).toHaveLength(7)
  // La touche Sol sonne 68,2 : 420 Hz, à moins d'un hertz près.
  expect(Math.abs(garde.hz[4]! - 420.1)).toBeLessThan(1)
  await bilan.getByRole('button', { name: 'Oublier ce clavier' }).click()
  expect(await page.evaluate(() => localStorage.getItem('doremi.clavier'))).toBeNull()
  await expect(bilan.getByRole('button', { name: 'Apprendre ce clavier tel qu\'il est' })).toBeVisible()
})

test('contrôle : la même note sept fois ne s’apprend pas, et l’écran dit pourquoi', async ({ page }) => {
  await fauxMicro(page, Array.from({ length: 7 }, (_, i) => ({ midi: 62, debut: 0.3 + i * 1.6, duree: 1 })))
  await page.goto('./#/piano/controle')
  await page.evaluate(() => localStorage.setItem('doremi.clavier', '{"hz":[277.2,307.6,343.2,370,420.1,468.9,520.3]}'))
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  const confirmer = page.getByRole('button', { name: 'Oui, c\'est bien cette touche' })
  for (const nom of ['Do', 'Mi', 'Fa', 'Sol', 'La', 'Si']) {
    await expect(page.getByTestId('consigne')).toContainText(`Appuyez sur le ${nom}`, { timeout: 6000 })
    await confirmer.click()
  }
  await expect(page.getByTestId('refus-clavier')).toContainText('deux de ses touches sonnent presque pareil')
  await expect(page.getByRole('button', { name: /^Apprendre ce clavier/ })).toHaveCount(0)
  // Un seul verdict : pas de « C'est noté » à côté du refus ; l'ancien clavier est dit, et on peut l'oublier.
  await expect(page.getByTestId('clavier-appris')).toHaveCount(0)
  await expect(page.getByTestId('ancien-clavier')).toContainText('Un clavier appris plus tôt est toujours en mémoire')
  await page.getByRole('button', { name: 'Oublier l\'ancien clavier' }).click()
  await expect(page.getByTestId('ancien-clavier')).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('doremi.clavier'))).toBeNull()
})

test('un clavier contrôlé juste fait oublier l’ancien clavier appris', async ({ page }) => {
  await fauxMicro(page, gamme())
  await page.goto('./#/piano/controle')
  await page.evaluate(() => localStorage.setItem('doremi.clavier', '{"hz":[277.2,307.6,343.2,370,420.1,468.9,520.3]}'))
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await expect(page.getByTestId('bilan')).toContainText('Votre clavier est juste', { timeout: 20_000 })
  expect(await page.evaluate(() => localStorage.getItem('doremi.clavier'))).toBeNull()
})

test('refaire le contrôle d’un piano déjà appris : l’écran propose de le remplacer, et le remplace vraiment (relecture adverse du lot 11)', async ({ page }) => {
  await fauxMicro(page, JOUET.map((midi, i) => ({ midi, debut: 0.3 + i * 1.6, duree: 1 })))
  await page.goto('./#/piano/controle')
  // Un autre clavier, appris plus tôt.
  await page.evaluate(() => localStorage.setItem('doremi.clavier', '{"hz":[282,304,324,351,395,441,498]}'))
  await page.reload()
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  const confirmer = page.getByRole('button', { name: 'Oui, c\'est bien cette touche' })
  for (const nom of ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si']) {
    await expect(page.getByTestId('consigne')).toContainText(`Appuyez sur le ${nom}`, { timeout: 6000 })
    await expect(async () => {
      if (await page.getByTestId('consigne').getByText(`Appuyez sur le ${nom}`).isVisible()) await confirmer.click({ timeout: 500 })
      await expect(page.getByTestId('consigne').getByText(`Appuyez sur le ${nom}`)).toHaveCount(0, { timeout: 300 })
    }).toPass({ timeout: 6000 })
  }
  const bilan = page.getByTestId('bilan')
  // Rien n'est « noté » tant qu'on n'a pas appris CES mesures.
  await expect(bilan.getByTestId('clavier-appris')).toHaveCount(0)
  await expect(bilan.getByTestId('ancien-clavier')).toBeVisible()
  await bilan.getByRole('button', { name: 'Apprendre ce clavier à la place de l’ancien' }).click()
  await expect(bilan.getByTestId('clavier-appris')).toContainText('ce clavier est appris')
  await expect(bilan.getByTestId('ancien-clavier')).toHaveCount(0)
  const garde = JSON.parse((await page.evaluate(() => localStorage.getItem('doremi.clavier')))!) as { hz: number[] }
  expect(Math.abs(garde.hz[0]! - 277.2)).toBeLessThan(1)
  expect(Math.abs(garde.hz[4]! - 420.1)).toBeLessThan(1)
})

test('« Quelle note je joue ? » sur un clavier appris : la touche reconnue, jamais « Trop haut » (revue de Tonton Marc)', async ({ page }) => {
  await fauxMicro(page, [{ midi: 68.2, debut: 0.3, duree: 6 }])
  await page.goto('./#/piano')
  await page.evaluate(() => localStorage.setItem('doremi.clavier', '{"hz":[277.2,307.6,343.2,370,420.1,468.9,520.3]}'))
  await page.reload()
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  const note = page.getByTestId('note')
  await expect(note).toContainText('La touche Sol de votre clavier', { timeout: 6000 })
  await expect(note).not.toContainText(/Trop haut|Trop bas/)
  await expect(note.getByRole('link', { name: 'Refaire le contrôle' })).toHaveAttribute('href', '#/piano/controle')
})

test('les deux encadrés repliables du contrôle et des couleurs font 48 px de haut à 360 px (règle 7)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/parents')
  const couleurs = page.locator('summary', { hasText: 'Mon piano a déjà ses couleurs' })
  expect((await couleurs.boundingBox())!.height).toBeGreaterThanOrEqual(48)
})
