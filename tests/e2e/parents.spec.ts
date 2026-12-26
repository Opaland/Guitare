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

test('effacer les étoiles', async ({ page }) => {
  await page.goto('./#/parents')
  await page.evaluate(() => localStorage.setItem('doremi.etoiles', '{"coucou":2}'))
  await page.getByRole('button', { name: 'Effacer les étoiles' }).click()
  await expect(page.getByText('Les étoiles sont effacées.')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('doremi.etoiles'))).toBeNull()
})
