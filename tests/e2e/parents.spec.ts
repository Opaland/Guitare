import { expect, test } from './banc'

test('première ouverture : la séance du jour est annoncée dès l’accueil, sans matériel, et mène au premier morceau', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./')
  // Visible à l'ouverture, sans faire défiler (revue globale, Samia).
  await expect(page.getByRole('link', { name: /Séance du jour \(5 minutes\) : n° 1, Coucou !/ })).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await page.getByRole('link', { name: /Séance du jour \(5 minutes\) : n° 1, Coucou !/ }).click()
  const seance = page.getByTestId('seance-du-jour')
  await expect(seance).toContainText('n° 1 sur 8')
  await expect(seance).toContainText('rien d’autre')
  await seance.getByRole('link', { name: 'Ouvrir « Coucou ! »' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Coucou !' })).toBeVisible()
})

test('« C’est fait » : à demain jusqu’au lendemain, sur l’accueil comme au coin des parents', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 11, 27, 18, 0) })
  await page.goto('./#/parents')
  const seance = page.getByTestId('seance-du-jour')
  await seance.getByRole('button', { name: 'C\'est fait pour aujourd\'hui' }).click()
  // On félicite d'abord ; la séance de demain ne s'affiche pas toute seule.
  await expect(seance).toContainText('C\'est noté, à demain !')
  await expect(seance).toContainText('La prochaine fois : séance n° 2, « Les gommettes »')
  await expect(seance).not.toContainText('Il vous faut')
  await expect(page.getByRole('button', { name: 'Séance 1, Coucou ! : faite' })).toBeVisible()
  // Le même soir, l'accueil dit « à demain », et le coin des parents aussi quand on y revient.
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page.getByRole('link', { name: /Séance du jour : c’est fait, à demain ! Ensuite : n° 2, Les gommettes/ })).toBeVisible()
  await page.reload()
  await page.getByRole('link', { name: /c’est fait, à demain/ }).click()
  await expect(seance).toContainText('C\'est noté, à demain !')
  // Le parent peut quand même regarder la suite.
  await seance.getByRole('button', { name: 'Voir la prochaine séance' }).click()
  await expect(seance).toContainText('n° 2 sur 8')
  // Le lendemain matin : la séance 2 est celle du jour, partout.
  await page.clock.setFixedTime(new Date(2026, 11, 28, 8, 0))
  await page.goto('./')
  await page.reload()
  await page.getByRole('link', { name: /Séance du jour \(5 minutes\) : n° 2, Les gommettes/ }).click()
  await expect(seance).toContainText('n° 2 sur 8')
  await expect(seance).toContainText('Il vous faut')
})

test('décocher une séance cochée par erreur la remet au jour, sans « à demain »', async ({ page }) => {
  await page.goto('./#/parents')
  const seance = page.getByTestId('seance-du-jour')
  await seance.getByRole('button', { name: 'C\'est fait pour aujourd\'hui' }).click()
  await expect(seance).toContainText('C\'est noté, à demain !')
  await page.getByRole('button', { name: 'Séance 1, Coucou ! : faite' }).click()
  await expect(seance).toContainText('n° 1 sur 8')
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page.getByRole('link', { name: /Séance du jour \(5 minutes\) : n° 1, Coucou !/ })).toBeVisible()
})

test('ouvrir une autre séance que celle du jour, sans rien cocher à tort', async ({ page }) => {
  await page.goto('./#/parents')
  await page.evaluate(() => localStorage.setItem('doremi.seances', '[1]'))
  await page.reload()
  const seance = page.getByTestId('seance-du-jour')
  await expect(seance).toContainText('n° 2 sur 8')
  // Pas de gommettes à la maison : on fait la 4 aujourd'hui.
  const ouvrir = page.getByRole('link', { name: 'Ouvrir la séance 4, Je descends l’escalier' })
  expect((await ouvrir.boundingBox())!.height).toBeGreaterThanOrEqual(48)
  await ouvrir.click()
  await expect(seance).toContainText('Séance à la demande · 5 minutes · n° 4 sur 8')
  await expect(seance).toBeInViewport()
  // Depuis une étape, on revient à cette séance-là, pas à celle du jour.
  await seance.getByRole('link', { name: 'Ouvrir le morceau' }).click()
  await page.getByRole('link', { name: 'Revenir à la séance' }).click()
  await expect(seance).toContainText('n° 4 sur 8')
  await seance.getByRole('button', { name: 'C\'est fait pour aujourd\'hui' }).click()
  await expect(seance).toContainText('C\'est noté, à demain !')
  await expect(seance).toContainText('La prochaine fois : séance n° 2, « Les gommettes »')
  await expect(page.getByRole('button', { name: 'Séance 4, Je descends l’escalier : faite' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Séance 2, Les gommettes : à faire' })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('doremi.seances'))).toBe('[1,4]')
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
