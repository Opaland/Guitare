import type { Page } from '@playwright/test'
import { deplier, expect, test } from './banc'

const ALERTE = /ce navigateur refuse de garder/i
const RISQUE = /presque pleine.*la suite risque d'être oubliée/

test('un navigateur qui ne garde rien : dit à l’accueil et dans le coin des parents, avant de perdre des étoiles (lot 19)', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('plein', 'QuotaExceededError') }
  })
  for (const adresse of ['./', './#/parents']) {
    await page.goto(adresse)
    await expect(page.getByTestId('rien-garde')).toContainText(ALERTE)
    // Ce qui est perdu, et quoi faire.
    await expect(page.getByTestId('rien-garde')).toContainText('étoiles')
    await expect(page.getByTestId('rien-garde')).toContainText('données de site')
    // La navigation privée, elle, accepte d'écrire puis efface : l'écran ne prétend pas la reconnaître.
    await expect(page.getByTestId('rien-garde')).not.toContainText(/privée/)
  }
})

test('un navigateur ordinaire : aucune alerte (lot 19)', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('navigation', { name: 'Se repérer' })).toBeVisible()
  await expect(page.getByTestId('rien-garde')).toHaveCount(0)
  await page.goto('./#/parents')
  await expect(page.getByRole('heading', { name: 'Repartir de zéro' })).toBeVisible()
  await expect(page.getByTestId('rien-garde')).toHaveCount(0)
})

/**
 * Une mémoire presque pleine : `placeRestante` caractères de libres (clé comprise), puis l'écriture est refusée.
 * Simulée : chaque navigateur a sa propre limite. Elle tient d'un rechargement à l'autre (`sessionStorage`).
 */
async function memoireAPlace(page: Page) {
  await page.addInitScript(() => {
    const vrai = Storage.prototype.setItem
    Storage.prototype.setItem = function (cle: string, valeur: string) {
      const libres = this === sessionStorage ? null : sessionStorage.getItem('place-restante')
      if (libres !== null && cle.length + valeur.length > Number(libres)) throw new DOMException('plein', 'QuotaExceededError')
      vrai.call(this, cle, valeur)
    }
  })
  return (libres: number | null) => page.evaluate((l) => (l === null ? sessionStorage.removeItem('place-restante') : sessionStorage.setItem('place-restante', String(l))), libres)
}
const seance = (page: Page) => page.getByTestId('seance-du-jour')
const alerte = (page: Page) => page.getByTestId('rien-garde')

test('mémoire presque pleine : une séance refusée n’est pas « notée », l’alerte se voit ; la place revenue, tout est gardé (#153)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  const laisserLibre = await memoireAPlace(page)
  await page.goto('./#/parents')
  await expect(seance(page)).toContainText('n° 1 sur 8')
  await expect(alerte(page)).toHaveCount(0)
  await laisserLibre(16)
  await page.getByRole('button', { name: 'C\'est fait pour aujourd\'hui' }).click()
  await expect(seance(page)).toContainText('à demain')
  await expect(page.getByText(/C'est noté/)).toHaveCount(0)
  await expect(alerte(page)).toContainText(ALERTE)
  await expect(alerte(page)).toBeInViewport({ ratio: 1 })
  // Rouverte, elle proposera encore la n° 1 : l'écran ne promet pas la n° 2 pour la prochaine fois.
  await expect(seance(page)).toContainText('Cette séance n\'est pas gardée : en rouvrant, l\'application proposera la n° 1. Ensuite vient la n° 2')
  await expect(seance(page)).not.toContainText('La prochaine fois')
  // Rouverte, l'application a vraiment oublié ; et cette fois, elle prévient d'avance.
  await page.reload()
  await expect(seance(page)).toContainText('n° 1 sur 8')
  await expect(alerte(page)).toContainText(RISQUE)
  await page.getByRole('button', { name: 'C\'est fait pour aujourd\'hui' }).click()
  await expect(page.getByText(/C'est noté/)).toHaveCount(0)
  // De la place : l'écriture suivante réussit, et ce qui attendait s'écrit avec elle.
  await laisserLibre(null)
  await deplier(page, 'seances')
  await page.getByRole('button', { name: /^Séance 3, .* à faire$/ }).click()
  await expect(alerte(page)).toHaveCount(0)
  await expect(page.getByRole('heading', { name: /C'est noté, à demain/ })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: /C'est noté, à demain/ })).toBeVisible()
  await deplier(page, 'seances')
  await expect(page.getByRole('button', { name: /^Séance 3, .* faite$/ })).toBeVisible()
})

test('mémoire presque pleine : l’étoile refusée se voit dans la liste, avec l’alerte ; la place revenue, elle est gardée (#153)', async ({ page }) => {
  const laisserLibre = await memoireAPlace(page)
  await page.goto('./#/morceaux/coucou')
  await laisserLibre(16)
  for (let i = 0; i < 7; i++) await page.locator('.touche.en-avant').click()
  await expect(page.getByTestId('bravo')).toBeVisible()
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page.getByRole('link', { name: 'Coucou !, 1 étoile' })).toBeVisible()
  await expect(alerte(page)).toContainText('Étoiles pas gardées.')
  await laisserLibre(null)
  // Un autre écran qui regarde : l'étoile s'écrit, l'alerte n'a plus lieu d'être.
  await page.goto('./#/')
  await expect(page.getByRole('navigation', { name: 'Se repérer' })).toBeVisible()
  await expect(alerte(page)).toHaveCount(0)
  await page.reload()
  await page.goto('./#/morceaux')
  await expect(page.getByRole('link', { name: 'Coucou !, 1 étoile' })).toBeVisible()
})

test('presque pleine, mais la séance passe : « C’est noté », et l’alerte parle de la suite, pas de refus (#153)', async ({ page }) => {
  const laisserLibre = await memoireAPlace(page)
  await page.goto('./#/parents')
  await laisserLibre(200)
  await page.getByRole('button', { name: 'C\'est fait pour aujourd\'hui' }).click()
  await expect(page.getByRole('heading', { name: /C'est noté, à demain/ })).toBeVisible()
  await expect(seance(page)).toContainText('La prochaine fois : séance n° 2')
  await expect(alerte(page)).toContainText(RISQUE)
  await expect(alerte(page)).toContainText('Ce qui est déjà noté est gardé')
  await expect(alerte(page)).not.toContainText(/refuse|sera oublié/)
  await page.reload()
  await expect(page.getByRole('heading', { name: /C'est noté, à demain/ })).toBeVisible()
})

for (const numero of [3, 8]) {
  test(`une case refusée dans la liste, séance ${numero} : dit « pas gardé » là où l’on touche ; gardée, elle redevient « ✓ faite » (#153)`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    const laisserLibre = await memoireAPlace(page)
    await page.goto('./#/parents')
    await deplier(page, 'seances')
    await laisserLibre(16)
    const ligne = page.locator('.liste-seances li').nth(numero - 1)
    const case_ = ligne.getByRole('button', { name: new RegExp(`^Séance ${numero}, `) })
    await case_.click()
    await expect(case_).toHaveAccessibleName(/ : faite, pas gardé$/)
    await expect(case_).toHaveText('pas gardé')
    const phrase = ligne.getByRole('status')
    await expect(phrase).toHaveText(/oublié en fermant/)
    // L'alerte, elle, est arrivée tout en haut : la page ne perd pas le geste, et la barre du bas ne le cache pas.
    await expect(alerte(page)).toContainText(ALERTE)
    await expect(case_).toBeInViewport({ ratio: 1 })
    await expect(phrase).toBeInViewport({ ratio: 1 })
    const barre = (await page.locator('.barre').boundingBox())!
    const dite = (await phrase.boundingBox())!
    expect(dite.y + dite.height).toBeLessThanOrEqual(barre.y)
    await expect(page.locator('.liste-seances .pas-gardee')).toHaveCount(1)
    await laisserLibre(null)
    await page.getByRole('button', { name: /^Séance 2, .* à faire$/ }).click()
    await expect(case_).toHaveText('✓ faite')
    await expect(phrase).toHaveCount(0)
  })
}

test('« à demain » refusé, puis tout remis à zéro dans un autre onglet : l’écran revient à la séance 1, sans dire « noté » (#153)', async ({ page, context }) => {
  const laisserLibre = await memoireAPlace(page)
  await page.goto('./#/parents')
  // L'autre onglet a fait la 2, puis efface tout ; ici, la 1 est refusée entre les deux.
  await page.evaluate(() => localStorage.setItem('doremi.seances', '[2]'))
  await page.reload()
  await laisserLibre(16)
  await page.getByRole('button', { name: 'C\'est fait pour aujourd\'hui' }).click()
  await expect(seance(page)).toContainText('à demain')
  const autre = await context.newPage()
  await autre.goto('./#/parents/etoiles')
  await autre.getByRole('button', { name: 'Tout remettre à zéro' }).click()
  await laisserLibre(null)
  await deplier(page, 'gommettes')
  await page.getByRole('radio', { name: 'Sept gommettes' }).check()
  await expect(alerte(page)).toHaveCount(0)
  await expect(seance(page)).toContainText('n° 1 sur 8')
  await expect(page.getByText(/C'est noté/)).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('doremi.seances'))).toBeNull()
})

for (const [largeur, hauteur] of [[360, 640], [320, 568]] as const) for (const police of ['', 'DejaVu Sans']) {
  test(`liste des morceaux, texte à 200 %, ${largeur} × ${hauteur} ${police} : l’alerte tient en peu de place, une chanson reste à l’écran (#153)`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await page.addInitScript(() => {
      Storage.prototype.setItem = () => { throw new DOMException('plein', 'QuotaExceededError') }
    })
    await page.goto('./#/morceaux')
    await expect(alerte(page)).toContainText('Étoiles pas gardées.')
    await page.addStyleTag({ content: `html { font-size: 200% !important; } ${police && `body { font-family: '${police}' !important; }`}` })
    await expect(page.locator('.carte-morceau').first()).toBeInViewport({ ratio: 1 })
    const lien = alerte(page).getByRole('link', { name: 'Que faire ?' })
    expect((await lien.boundingBox())!.height).toBeGreaterThanOrEqual(48)
    // Le texte entier est chez les parents.
    await lien.click()
    await expect(alerte(page)).toContainText('données de site')
  })
}

test('un réglage refusé au coin des parents : l’alerte arrive au moment du refus (#153)', async ({ page }) => {
  const laisserLibre = await memoireAPlace(page)
  await page.goto('./#/parents/gommettes')
  await expect(alerte(page)).toHaveCount(0)
  await laisserLibre(16)
  await page.getByRole('radio', { name: 'Sept gommettes' }).check()
  await expect(alerte(page)).toContainText(ALERTE)
  await laisserLibre(null)
  await page.getByRole('radio', { name: /piano/i }).check()
  await expect(alerte(page)).toHaveCount(0)
})

test('mémoire interdite : la séance se finit sans être dite « notée », et rien ne casse (#153)', async ({ page }) => {
  const pannes: string[] = []
  page.on('pageerror', (e) => pannes.push(e.message))
  await page.addInitScript(() => {
    for (const nom of ['localStorage', 'sessionStorage']) Object.defineProperty(window, nom, { get() { throw new DOMException('interdit', 'SecurityError') } })
  })
  await page.goto('./#/parents')
  await page.getByRole('button', { name: 'C\'est fait pour aujourd\'hui' }).click()
  await expect(seance(page)).toContainText('à demain')
  await expect(page.getByText(/C'est noté/)).toHaveCount(0)
  await expect(alerte(page)).toContainText(ALERTE)
  await page.getByRole('button', { name: /Annuler/ }).click()
  await expect(seance(page)).toContainText('n° 1 sur 8')
  expect(pannes).toEqual([])
})
