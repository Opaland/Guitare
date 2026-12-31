import { deplier, expect, test, vraieGuitare } from './banc'
import { etatDuFauxMicro, fauxMicro } from './faux-micro'
import { choisirLesGommettes } from './gommettes'
import { appuyerSurLesTouches, decalees } from './touches'

test.beforeEach(({ page }) => vraieGuitare(page))

// Une guitare-jouet : toutes les cordes sonnent à peu près pareil, loin de leur note (revue de Tonton Marc).
test('guitare-jouet : après trois cordes très loin de leur note, l’écran propose d’arrêter de l’accorder — et tout suit', async ({ page }) => {
  await fauxMicro(page, [{ midi: 55.35, debut: 0.3, duree: 60 }])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  const issue = page.getByTestId('issue-jouet')
  // L'issue est toujours là, discrète ; elle ne devient une alerte qu'à la troisième corde.
  await expect(issue.getByRole('heading')).toHaveText('Une guitare-jouet ?')
  for (const n of [6, 5]) {
    await page.getByRole('button', { name: new RegExp(`^Corde ${n},`) }).click()
    await expect(page.getByTestId('verdict')).toContainText(/Stop !|Une autre corde \?/)
    // Le verdict doit tenir pour compter : un son qui traîne pendant qu'on change de corde ne suffit pas.
    await page.waitForTimeout(900)
  }
  await expect(issue.getByRole('heading')).toHaveText('Une guitare-jouet ?')
  await page.getByRole('button', { name: /^Corde 4,/ }).click()
  await expect(issue.getByRole('heading')).toHaveText('Est-ce une guitare-jouet ?')
  // La proposition se voit sans faire défiler, là où le parent regarde déjà (revue du lot 11 bis, Tonton Marc).
  const proposition = page.getByTestId('verdict').getByRole('button', { name: 'Est-ce une guitare-jouet ?' })
  await expect(proposition).toBeInViewport({ ratio: 1 })
  await proposition.click()
  for (const nom of ['C\'est une guitare-jouet : ne plus l\'accorder', 'Non, continuer']) await expect(issue.getByRole('button', { name: nom })).toBeInViewport({ ratio: 1 })
  await expect(issue).toContainText('Ne forcez pas, une corde peut casser')

  await issue.getByRole('button', { name: 'C\'est une guitare-jouet : ne plus l\'accorder' }).click()
  const note = page.getByTestId('guitare-jouet')
  // Le « Stop ! » qu'on venait de lire ne se perd pas (règle 4).
  await expect(page.getByTestId('corde-dure')).toContainText('Détendez-la d’abord, doucement')
  await expect(note).toContainText('Rien à tourner, rien à tendre')
  // Plus d'accordeur à l'écran, et le micro est rendu.
  await expect(page.getByTestId('verdict')).toHaveCount(0)
  expect(await etatDuFauxMicro(page)).toBe('ended')
  await expect(note.getByRole('link', { name: 'Les jeux d’oreille' })).toHaveAttribute('href', '#/oreille?de=guitare')

  // Un morceau de guitare ne propose plus la vraie guitare.
  await page.goto('./#/morceaux/grosse-voix-petite-voix')
  await expect(page.getByTestId('guitare-jouet')).toContainText('se joue sur les cordes de l\'écran')
  await expect(page.getByRole('button', { name: 'Jouer sur la vraie guitare' })).toHaveCount(0)

  await expect(page.getByText(/sur le vrai instrument/)).toHaveCount(0)
  // L'accueil n'invite plus à l'accorder.
  await page.goto('./#/instruments')
  const outils = page.getByRole('navigation', { name: 'Préparer les instruments' })
  await expect(outils).toContainText('rien à tourner, rien à tendre')
  await expect(outils).not.toContainText(/accorder/i)

  // Les accords à la guitare préviennent, le clavier non.
  await page.goto('./#/accords/do/guitare')
  await expect(page.getByTestId('guitare-jouet')).toContainText('n\'y sonneront pas comme à l\'écran')
  await page.goto('./#/accords/do/clavier')
  await expect(page.getByTestId('guitare-jouet')).toHaveCount(0)

  // La séance 3 ne demande plus d'accorder : elle mène à l'ours et l'oiseau.
  await page.evaluate(() => localStorage.setItem('doremi.seances', '[1,2]'))
  await page.goto('./#/parents')
  const seance = page.locator('.carte', { hasText: 'Séance du jour' }).first()
  await expect(seance).toContainText('n° 3 sur 8')
  await expect(seance).toContainText('La guitare-jouet, comme elle est')
  await expect(seance.getByRole('link', { name: 'Accorder la guitare' })).toHaveCount(0)
  await expect(seance.getByRole('link', { name: 'Ouvrir « L’ours et l’oiseau »' })).toHaveAttribute('href', '#/oreille?de=parents')

  // Et on peut revenir en arrière : c'était une vraie guitare.
  await page.goto('./#/guitare')
  await page.locator('summary', { hasText: 'Un doute' }).click()
  await page.getByRole('button', { name: 'C\'est une vraie guitare : je veux l\'accorder' }).click()
  await expect(page.getByRole('button', { name: 'Écouter la guitare' })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('doremi.guitare'))).toBe('vraie')
  await page.goto('./#/morceaux/grosse-voix-petite-voix')
  await expect(page.getByRole('button', { name: 'Jouer sur la vraie guitare' })).toBeVisible()
})

test('une vraie guitare qu’on accorde normalement ne déclenche pas l’alerte « jouet »', async ({ page }) => {
  // Corde 6 un peu basse, corde 5 juste : rien de « très loin ».
  await fauxMicro(page, [{ midi: 39.7, debut: 0.3, duree: 3 }, { midi: 45, debut: 4.5, duree: 4 }])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await expect(page.getByTestId('verdict')).toContainText('Trop grave', { timeout: 6000 })
  await page.getByRole('button', { name: /^Corde 5,/ }).click()
  await expect(page.getByTestId('verdict')).toContainText('Juste', { timeout: 8000 })
  await expect(page.getByTestId('issue-jouet').getByRole('heading')).toHaveText('Une guitare-jouet ?')
})

test('vérifier le piano : le chemin vers « mon piano a déjà ses couleurs » est dit avant d’ouvrir le micro', async ({ page }) => {
  await choisirLesGommettes({ page })
  await page.goto('./#/piano')
  await expect(page.getByRole('link', { name: 'Montrez-les à l\'application' })).toHaveAttribute('href', '#/parents/gommettes?de=piano')
})

test('guitare-jouet : un clavier un peu haut ne demande pas d’accorder la guitare dessus', async ({ page }) => {
  test.setTimeout(60_000)
  await fauxMicro(page, [])
  await page.goto('./')
  await page.evaluate(() => localStorage.setItem('doremi.guitare', 'jouet'))
  await page.goto('./#/piano/controle')
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await appuyerSurLesTouches(page, decalees(0.3))
  const bilan = page.getByTestId('bilan')
  await expect(bilan).toContainText('un peu trop haut partout', { timeout: 20_000 })
  await expect(bilan).toContainText('Seul, le clavier sonne bien.')
  await expect(bilan).not.toContainText(/accordez la guitare/i)
  await expect(bilan.getByRole('button', { name: /Accorder la guitare/ })).toHaveCount(0)
})

test('guitare-jouet en navigation privée : l’écran dit que le choix ne sera pas gardé', async ({ page }) => {
  await fauxMicro(page, [{ midi: 55.35, debut: 0.3, duree: 20 }])
  await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error('refusé') } })
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await page.getByRole('button', { name: 'C\'est une guitare-jouet : ne plus l\'accorder' }).click()
  await expect(page.getByRole('alert')).toContainText('il faudra le redire à la prochaine ouverture')
})

test('guitare-jouet : on peut le dire sans micro — avant d’écouter, et quand il est refusé (revue du lot 11 bis)', async ({ page }) => {
  await page.addInitScript(() => {
    MediaDevices.prototype.getUserMedia = () => Promise.reject(new DOMException('refusé', 'NotAllowedError'))
  })
  await page.goto('./#/guitare')
  const bouton = page.getByRole('button', { name: 'C\'est une guitare-jouet : ne plus l\'accorder' })
  await expect(bouton).toBeVisible()
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await expect(page.getByRole('button', { name: 'Réessayer' })).toBeVisible()
  await bouton.click()
  await expect(page.getByTestId('guitare-jouet')).toBeVisible()
})

test('une corde juste suffit : trois autres très loin ne font pas parler de jouet', async ({ page }) => {
  await fauxMicro(page, [{ midi: 45, debut: 0.3, duree: 4 }, { midi: 55.35, debut: 5, duree: 60 }])
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  await page.getByRole('button', { name: /^Corde 5,/ }).click()
  await expect(page.locator('.corde-etat', { hasText: '✓' })).toHaveCount(1, { timeout: 5000 })
  for (const n of [6, 4, 1]) {
    await page.getByRole('button', { name: new RegExp(`^Corde ${n},`) }).click()
    await expect(page.getByTestId('verdict')).toContainText(/j'entends (plutôt )?la (corde )?3/i, { timeout: 8000 })
    await page.waitForTimeout(900)
  }
  await expect(page.getByTestId('issue-jouet').getByRole('heading')).toHaveText('Une guitare-jouet ?')
})

test('trois sons brefs, très loin de la note, ne suffisent pas à parler de jouet', async ({ page }) => {
  await fauxMicro(page, [6, 5, 4].map((_, i) => ({ midi: 55.35, debut: 1 + i * 3, duree: 0.4 })))
  await page.goto('./#/guitare')
  await page.getByRole('button', { name: 'Écouter la guitare' }).click()
  for (const n of [6, 5, 4]) {
    await page.getByRole('button', { name: new RegExp(`^Corde ${n},`) }).click()
    // Le verdict est bien rendu, mais il ne dure pas.
    await expect(page.getByTestId('verdict')).toContainText(/j'entends (plutôt )?la (corde )?3/i, { timeout: 5000 })
    await page.waitForTimeout(700)
  }
  await expect(page.getByTestId('issue-jouet').getByRole('heading')).toHaveText('Une guitare-jouet ?')
})

test('guitare-jouet : plus de gommettes de notes à coller sur ses cordes (audit du lot 25)', async ({ page }) => {
  await choisirLesGommettes({ page })
  await page.goto('./#/parents/gommettes')
  const cordes = page.getByText(/Quatre gommettes en tout, collées sur le chevalet/)
  await expect(cordes).toBeVisible()
  await page.evaluate(() => localStorage.setItem('doremi.guitare', 'jouet'))
  await page.reload()
  await expect(page.getByText(/Trouver le Do/)).toBeVisible()
  await expect(cordes).toHaveCount(0)
  await page.locator('summary', { hasText: 'Mon piano a déjà ses couleurs' }).click()
  await page.getByRole('button', { name: 'Sol en marron' }).click()
  await expect(page.getByRole('button', { name: 'Revenir aux couleurs de l\'application' })).toBeVisible()
  await expect(page.getByTestId('recoller')).toHaveCount(0)
})

test('guitare-jouet : un ancien lien vers les gommettes de la guitare ouvre quand même la carte des gommettes', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('doremi.guitare', 'jouet'))
  await page.goto('./#/parents/gommettes-guitare')
  await expect(page.getByText(/Trouver le Do/)).toBeVisible()
})

test('déclarer la guitare-jouet pendant une séance : la flèche ramène à la séance', async ({ page }) => {
  await page.goto('./#/parents')
  await deplier(page, 'seances')
  await page.getByRole('button', { name: /^Ouvrir la séance 5/ }).click()
  await page.getByTestId('seance-du-jour').getByRole('link', { name: 'Accorder la guitare' }).click()
  await page.evaluate(() => localStorage.setItem('doremi.guitare', 'jouet'))
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'La guitare-jouet' })).toBeVisible()
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page.getByTestId('seance-du-jour')).toBeVisible()
})

test('six cordes de la même grosseur : c’est dit avant d’écouter, et un bouton mène au réglage « jouet » (#134)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/guitare')
  const consigne = page.locator('.carte', { hasText: 'Pas besoin d\'avoir l\'oreille' }).getByRole('paragraph').first()
  await expect(consigne).toContainText('Comparez d\'abord les six cordes')
  await expect(consigne).toContainText('Toutes de la même grosseur ? C\'est un jouet : il ne s\'accorde pas')
  await expect(consigne).toBeInViewport({ ratio: 1 })
  // Et le bouton du micro reste à l'écran : sinon la page défile avant même d'écouter.
  const micro = page.getByRole('button', { name: 'Écouter la guitare' })
  await expect(micro).toBeInViewport({ ratio: 1 })
  // Plus haut que le bouton du micro : on le lit avant d'écouter.
  const [haut, bas] = await Promise.all([consigne.boundingBox(), micro.boundingBox()])
  expect(haut!.y + haut!.height).toBeLessThan(bas!.y)
  const pareilles = page.getByRole('button', { name: 'Oui, toutes pareilles' })
  expect((await pareilles.boundingBox())!.height).toBeGreaterThanOrEqual(48)
  await pareilles.click()
  const jouet = page.getByTestId('guitare-jouet')
  await expect(jouet).toContainText('Rien à tourner, rien à tendre')
  expect(await page.evaluate(() => localStorage.getItem('doremi.guitare'))).toBe('jouet')
  // Et sur la carte du jouet, avant de pouvoir en revenir.
  await page.locator('summary', { hasText: 'Un doute' }).click()
  const rappel = page.getByText(/Toutes pareilles\s: c’est un jouet, il ne s’accorde pas/)
  await expect(rappel).toBeVisible()
  const retour = page.getByRole('button', { name: 'C\'est une vraie guitare : je veux l\'accorder' })
  expect((await rappel.boundingBox())!.y).toBeLessThan((await retour.boundingBox())!.y)
  // Revenu à l'accordeur, la carte du bas le dit encore.
  await retour.click()
  await expect(page.getByTestId('issue-jouet')).toContainText('Si les six sont de la même grosseur, c’est un jouet : il ne s’accorde pas.')
})
