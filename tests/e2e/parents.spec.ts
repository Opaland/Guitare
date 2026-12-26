import { expect, test } from '@playwright/test'

test('première ouverture : la séance du jour est annoncée dès l’accueil, sans matériel, et mène au premier morceau', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: /Séance du jour \(5 minutes\) : n° 1, Coucou !/ }).click()
  const seance = page.getByTestId('seance-du-jour')
  await expect(seance).toContainText('n° 1 sur 8')
  await expect(seance).toContainText('rien d’autre')
  await seance.getByRole('link', { name: 'Ouvrir « Coucou ! »' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Coucou !' })).toBeVisible()
})

test('« C’est fait » passe à la séance suivante, et l’accueil suit', async ({ page }) => {
  await page.goto('./#/parents')
  const seance = page.getByTestId('seance-du-jour')
  await seance.getByRole('button', { name: 'C\'est fait pour aujourd\'hui' }).click()
  // On félicite d'abord ; la séance de demain ne s'affiche pas toute seule.
  await expect(seance).toContainText('C\'est noté, à demain !')
  await expect(seance).toContainText('La prochaine fois : séance n° 2, « Les gommettes »')
  await expect(seance).not.toContainText('Il vous faut')
  await seance.getByRole('button', { name: 'Voir la prochaine séance' }).click()
  await expect(seance).toContainText('n° 2 sur 8')
  await expect(seance).toContainText('Les gommettes')
  await expect(page.getByRole('button', { name: 'Séance 1, Coucou ! : faite' })).toBeVisible()
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page.getByRole('link', { name: /Séance du jour \(5 minutes\) : n° 2, Les gommettes/ })).toBeVisible()
  // On peut décocher une séance cochée par erreur.
  await page.goto('./#/parents')
  await page.getByRole('button', { name: 'Séance 1, Coucou ! : faite' }).click()
  await expect(seance).toContainText('n° 1 sur 8')
})

test('« Voir où coller » amène sur les gommettes, clavier et guitare', async ({ page }) => {
  await page.goto('./#/parents/gommettes')
  await expect(page.getByRole('heading', { name: 'Les gommettes' })).toBeInViewport()
  await expect(page.getByText(/sur le chevalet/)).toBeVisible()
  await expect(page.getByText(/dessinez deux oreilles/)).toBeVisible()
})

test('tout remettre à zéro efface les étoiles et les séances cochées', async ({ page }) => {
  await page.goto('./#/parents')
  await page.evaluate(() => {
    localStorage.setItem('doremi.etoiles', '{"coucou":2}')
    localStorage.setItem('doremi.seances', '[1,2]')
  })
  await page.reload()
  await expect(page.getByTestId('seance-du-jour')).toContainText('n° 3 sur 8')
  await page.getByRole('button', { name: 'Tout remettre à zéro' }).click()
  await expect(page.getByText('Les étoiles et les séances cochées sont effacées.')).toBeVisible()
  await expect(page.getByTestId('seance-du-jour')).toContainText('n° 1 sur 8')
  expect(await page.evaluate(() => [localStorage.getItem('doremi.etoiles'), localStorage.getItem('doremi.seances')])).toEqual([null, null])
})

// —— Revue de personas du lot 4 ——

test('séance 5 : « Voir le Mi mineur » ouvre bien le Mi mineur, à la guitare', async ({ page }) => {
  await page.goto('./#/parents')
  await page.evaluate(() => localStorage.setItem('doremi.seances', '[1,2,3,4]'))
  await page.reload()
  await page.getByTestId('seance-du-jour').getByRole('link', { name: 'Voir le Mi mineur' }).click()
  await expect(page.getByTestId('chef')).toContainText('Mi mineur')
  await expect(page.getByRole('img', { name: /^Mi mineur, version enfant — .*corde 3 : à vide, corde 2 : à vide, corde 1 : à vide$/ })).toBeVisible()
})

test('depuis une étape de séance, chaque écran propose de revenir à la séance ; hors séance, non', async ({ page }) => {
  await page.goto('./#/parents')
  await page.getByTestId('seance-du-jour').getByRole('link', { name: 'Ouvrir « Coucou ! »' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Coucou !' })).toBeVisible()
  await page.getByRole('link', { name: /Revenir à la séance du jour/ }).click()
  await expect(page.getByTestId('seance-du-jour')).toContainText('n° 1 sur 8')
  // Revenu au coin des parents, la séance n'est plus « en cours ».
  await page.getByRole('link', { name: 'Retour' }).click()
  await page.getByRole('link', { name: /Jouer un morceau/ }).click()
  await page.getByRole('link', { name: /^Coucou !/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Coucou !' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Revenir à la séance du jour/ })).toHaveCount(0)
})
