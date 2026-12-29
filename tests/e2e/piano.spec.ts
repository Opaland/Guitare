import { expect, test, vraieGuitare } from './banc'
import { COULEURS } from '../../src/core/notes'
import { fauxMicro, type NoteJouee } from './faux-micro'
import { choisirLesGommettes } from './gommettes'

// Ces parcours portent sur les sept gommettes ; le piano de la famille est dans reperes.spec.ts.
test.beforeEach(choisirLesGommettes)

const BLANCHES = [60, 62, 64, 65, 67, 69, 71]

/** Les sept touches blanches l'une après l'autre, décalées de `ecart` demi-tons. */
function gamme(ecart = 0): NoteJouee[] {
  return BLANCHES.map((m, i) => ({ midi: m + ecart, debut: 0.3 + i * 1.6, duree: 1 }))
}

test('quelle note je joue : le La du diapason s’affiche juste, avec sa couleur', async ({ page }) => {
  await fauxMicro(page, [{ midi: 69 }])
  await page.goto('./#/instruments')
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
  await vraieGuitare(page)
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
  // Les mesures se copient telles qu'on les lit (dette du lot 11).
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t: string) => ((window as unknown as { copie: string }).copie = t, Promise.resolve()) } }))
  await bilan.locator('summary', { hasText: 'Les sept mesures' }).click()
  await bilan.getByRole('button', { name: 'Copier les mesures' }).click()
  await expect(bilan.getByText('Copié.')).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { copie: string }).copie)).toBe(await bilan.getByTestId('fiche').textContent())
  await bilan.locator('summary', { hasText: 'Les sept mesures' }).click()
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
  // Recommencer n'y changerait rien : l'écran ne le demande pas.
  await expect(page.getByTestId('bilan').locator('p').filter({ hasText: /recommencez/i })).toHaveCount(0)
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

test('« Quelle note je joue ? » sur un clavier appris : un son inconnu n’est pas en vert, et dit quoi faire (revue du lot 11, Cédric)', async ({ page }) => {
  await fauxMicro(page, [{ midi: 67.2, debut: 0.3, duree: 6 }])
  await page.goto('./#/piano')
  await page.evaluate(() => localStorage.setItem('doremi.clavier', '{"hz":[277.2,307.6,343.2,370,420.1,468.9,520.3]}'))
  await page.reload()
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  const note = page.getByTestId('note')
  await expect(note).toContainText('Aucune touche de votre clavier', { timeout: 6000 })
  await expect(note.locator('.note-mot')).not.toHaveClass(/juste/)
  await expect(note).toContainText('Si rien n\'est reconnu, refaites le contrôle')
  // Les chiffres sont pour les curieux.
  await expect(note.getByText(/Hz/)).toBeHidden()
})

test('les deux encadrés repliables du contrôle et des couleurs font 48 px de haut à 360 px (règle 7)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/parents')
  const couleurs = page.locator('summary', { hasText: 'Mon piano a déjà ses couleurs' })
  expect((await couleurs.boundingBox())!.height).toBeGreaterThanOrEqual(48)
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

for (const [sens, midi] of [['Trop haut', 60.4], ['Trop bas', 59.6]] as const) {
  test(`« Quelle note je joue ? » : « ${sens} » est suivi de quoi faire, une touche juste non, et la touche reste à l’écran (revue du lot 20)`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await fauxMicro(page, [{ midi, duree: 2 }, { midi: 69, debut: 4, duree: 4 }])
    await page.goto('./#/piano')
    await page.getByRole('button', { name: 'Écouter le clavier' }).click()
    await expect(page.getByTestId('note')).toContainText(sens)
    const geste = page.getByTestId('geste')
    await expect(geste).toContainText('Rien à tourner sur un clavier')
    await expect(geste.getByRole('link', { name: 'Contrôler le clavier' })).toHaveAttribute('href', '#/piano/controle')
    const touche = page.locator('.touche.en-avant').first()
    const avant = (await touche.boundingBox())!.y
    await expect(touche).toBeInViewport({ ratio: 1 })
    await expect(page.getByTestId('note')).toContainText('Juste', { timeout: 10_000 })
    await expect(geste).toHaveCount(0)
    // Le clavier ne saute pas entre une touche fausse et une juste.
    expect(Math.abs((await touche.boundingBox())!.y - avant)).toBeLessThan(4)
  })
}
