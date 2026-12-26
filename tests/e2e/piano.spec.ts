import { expect, test } from '@playwright/test'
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
