import type { Page } from '@playwright/test'
import { morceau } from '../../src/core/morceaux'
import { deplier, expect, test } from './banc'
import { fauxMicro } from './faux-micro'

async function huitFaites(page: Page) {
  await page.addInitScript(() => {
    if (localStorage.getItem('doremi.seances')) return
    localStorage.setItem('doremi.seances', '[1,2,3,4,5,6,7,8]')
    localStorage.setItem('doremi.etoiles', '{"coucou":2}')
  })
}

test('après les huit séances : l’accueil propose encore une séance du jour, qui se fait et se finit (lot 21)', async ({ page }) => {
  await huitFaites(page)
  await page.goto('./')
  await expect(page.getByTestId('annonce')).toContainText('Séance du jour · 5 minutes')
  await expect(page.getByTestId('annonce')).toContainText('Un air connu, un peu de neuf')
  await expect(page.getByTestId('annonce')).not.toHaveClass(/faite/)
  await page.getByTestId('annonce').click()
  const seance = page.getByTestId('seance-du-jour')
  await expect(seance).toContainText('Séance du jour · 5 minutes')
  await expect(seance).not.toContainText('n° 0')
  await seance.getByRole('link', { name: 'Ouvrir « Coucou ! »' }).click()
  const bravo = page.getByTestId('bravo')
  for (let pas = 0; pas < 20 && !(await bravo.isVisible()); pas++) await page.locator('.touche.blanche.en-avant').click()
  await bravo.getByRole('link', { name: 'Revenir à la séance' }).click()
  // La même séance, à la même place.
  await expect(seance.getByRole('link', { name: 'Ouvrir « Coucou ! »' })).toBeVisible()
  await seance.getByRole('button', { name: 'C\'est fait pour aujourd\'hui' }).click()
  await expect(seance).toContainText('à demain')
  await expect(seance).toContainText('Demain, un autre jeu')
  await page.reload()
  await expect(seance).toContainText('à demain')
  await page.goto('./')
  await expect(page.getByTestId('annonce')).toContainText('à demain')
  // « C'est fait » touché trop tôt : la séance se retrouve.
  await page.getByTestId('annonce').click()
  await seance.getByRole('button', { name: 'Touché trop tôt ? Annuler' }).click()
  await expect(seance.getByRole('link', { name: 'Ouvrir « Coucou ! »' })).toBeVisible()
})

test('après les huit séances : une ancienne séance s’ouvre à la demande, et l’on revient à celle du jour (lot 21)', async ({ page }) => {
  await huitFaites(page)
  await page.goto('./#/parents')
  const seance = page.getByTestId('seance-du-jour')
  await deplier(page, 'seances')
  await page.getByRole('button', { name: 'Ouvrir la séance 8, Le concert' }).click()
  await expect(seance).toContainText('Séance à la demande · 5 minutes · n° 8 sur 8')
  await seance.getByRole('button', { name: 'Revenir à la séance du jour' }).click()
  await expect(seance).toContainText('Un air connu, un peu de neuf')
  // Tout remettre à zéro : la première séance revient.
  await deplier(page, 'etoiles')
  await page.getByRole('button', { name: 'Tout remettre à zéro' }).click()
  await expect(seance).toContainText('n° 1 sur 8')
  expect(await page.evaluate(() => localStorage.getItem('doremi.ensuite'))).toBeNull()
})

test('« une seule ligne » : l’écran ne montre qu’elle, la fête, ramène à la séance, et propose la suivante le lendemain (revue du lot 21)', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-10T10:00:00'))
  await huitFaites(page)
  await page.goto('./#/parents')
  const seance = page.getByTestId('seance-du-jour')
  await seance.getByRole('link', { name: 'Ouvrir la ligne 1' }).click()
  await expect(page.getByRole('heading', { name: 'Je descends l’escalier' })).toBeVisible()
  const partition = page.getByTestId('partition')
  await expect(partition.locator('.ronde')).toHaveCount(3)
  await expect(page.getByText('la ligne 1 sur 4')).toBeVisible()
  // Le conseil du morceau entier parle de lignes qui ne sont pas là.
  await expect(page.getByText(/La troisième ligne/)).toHaveCount(0)
  // La flèche ramène à la séance, pas à la liste des morceaux.
  await page.getByRole('link', { name: 'Retour' }).click()
  await seance.getByRole('link', { name: 'Ouvrir la ligne 1' }).click()
  for (let i = 0; i < 3; i++) await page.locator('.touche.blanche.en-avant').click()
  const bravo = page.getByTestId('bravo')
  await expect(bravo).toBeVisible()
  // Une ligne n'est pas le morceau : pas d'étoile de morceau.
  expect(await page.evaluate(() => localStorage.getItem('doremi.etoiles'))).toBe('{"coucou":2}')
  await expect(bravo.getByRole('link', { name: 'Revenir à la séance' })).toBeInViewport()
  await bravo.getByRole('link', { name: 'Revenir à la séance' }).click()
  // Le même jour, la séance ne bouge pas ; le lendemain, la ligne différente suivante (la 2 répète la 1).
  await expect(seance.getByRole('link', { name: 'Ouvrir la ligne 1' })).toBeVisible()
  await page.clock.setFixedTime(new Date('2027-01-11T10:00:00'))
  // Par l'accueil, comme une famille : c'est lui qui compose la séance le premier.
  await page.goto('./')
  await page.reload()
  await page.getByTestId('annonce').click()
  await expect(seance.getByRole('link', { name: 'Ouvrir la ligne 3' })).toBeVisible()
})

test('une adresse de ligne qui n’existe pas ouvre le morceau entier', async ({ page }) => {
  for (const n of ['0', '99', 'x']) {
    await page.goto(`./#/morceaux/mi-re-do/ligne/${n}`)
    await expect(page.getByRole('img', { name: '0 ligne sur 4' })).toBeVisible()
    await page.goto('./#/')
  }
})

test('une ligne au micro : elle se joue jusqu’au bout, et changer de ligne rend le micro et repart du début', async ({ page }) => {
  const midis = morceau('mi-re-do')!.lignes[0]!.map((n) => n.midi)
  await fauxMicro(page, midis.map((midi, i) => ({ midi, debut: 0.5 + i * 1.1, duree: 0.8 })))
  // Adresse ouverte directement, sans passer par la séance : « Bravo ! » y ramène quand même.
  await page.goto('./#/morceaux/mi-re-do/ligne/1')
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect(page.getByTestId('bravo').getByRole('link', { name: 'Revenir à la séance' })).toBeVisible({ timeout: 15_000 })
  await page.goto('./#/morceaux/mi-re-do/ligne/3')
  await expect(page.getByTestId('partition').locator('.ronde')).toHaveCount(8)
  await expect(page.getByTestId('partition').locator('.ronde').first()).toHaveAttribute('aria-current', 'step')
  await expect.poll(() => page.evaluate(() => (window as unknown as { fauxFlux: MediaStream }).fauxFlux.getTracks().every((t) => t.readyState === 'ended'))).toBe(true)
})
