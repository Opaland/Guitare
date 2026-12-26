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
  await expect(page.getByRole('link', { name: /Séance faite, à demain ! Ensuite : n° 2, Les gommettes/ })).toBeVisible()
  await page.reload()
  await page.getByRole('link', { name: /Séance faite, à demain/ }).click()
  await expect(seance).toContainText('C\'est noté, à demain !')
  // Le parent peut quand même regarder la suite.
  await seance.getByRole('link', { name: 'Voir la prochaine séance' }).click()
  await expect(seance).toContainText('n° 2 sur 8')
  // Partir sur une étape et revenir : c'est toujours la séance 2, pas « à demain » (relecture adverse du lot 7).
  await seance.getByRole('link', { name: 'Voir où coller' }).click()
  await expect(seance).toContainText('n° 2 sur 8')
  await seance.getByRole('link', { name: 'Ouvrir « Coucou ! »' }).click()
  await page.getByRole('link', { name: /^Revenir à la séance/ }).last().click()
  await expect(seance).toContainText('n° 2 sur 8')
  await expect(seance).toContainText('Il vous faut')
  await seance.getByRole('link', { name: 'Revenir à la séance du jour' }).click()
  await expect(seance).toContainText('C\'est noté, à demain !')
  // Le lendemain matin, l'application étant restée ouverte : au retour au premier plan, sans recharger,
  // la séance 2 est celle du jour, partout (revue du lot 7, Samia).
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page.getByRole('link', { name: /Séance faite, à demain/ })).toBeVisible()
  await page.clock.setFixedTime(new Date(2026, 11, 28, 8, 0))
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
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
  const ouvrir = page.getByRole('link', { name: /^4\. Je descends l’escalier/ })
  expect((await ouvrir.boundingBox())!.height).toBeGreaterThanOrEqual(48)
  await ouvrir.click()
  await expect(seance).toContainText('Séance à la demande · 5 minutes · n° 4 sur 8')
  // La page remonte sur la séance ouverte, et l'on peut revenir à celle du jour.
  await expect(seance.getByRole('heading', { level: 2 })).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await expect(seance.getByRole('link', { name: 'Revenir à la séance du jour' })).toHaveAttribute('href', '#/parents')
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

// —— Revue de personas du lot 7 ——

test('« Voir où coller » depuis une séance à la demande : c’est encore elle au-dessus des gommettes', async ({ page }) => {
  await page.goto('./#/parents/seance/5')
  const seance = page.getByTestId('seance-du-jour')
  await expect(seance).toContainText('n° 5 sur 8')
  await seance.getByRole('link', { name: 'Voir où coller' }).click()
  await expect(page.getByRole('heading', { name: 'Les gommettes' })).toBeInViewport()
  await expect(seance).toContainText('Séance à la demande · 5 minutes · n° 5 sur 8')
  // Et cela tient quand l'application revient au premier plan.
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(seance).toContainText('n° 5 sur 8')
})

test('la séance du jour ouverte depuis la liste reste « du jour » ; une séance déjà faite se rejoue et clôt la journée', async ({ page }) => {
  await page.goto('./#/parents')
  await page.evaluate(() => localStorage.setItem('doremi.seances', '[1]'))
  await page.reload()
  const seance = page.getByTestId('seance-du-jour')
  await page.getByRole('link', { name: /^2\. Les gommettes/ }).click()
  await expect(seance).toContainText('Séance du jour · 5 minutes · n° 2 sur 8')
  await expect(seance.getByRole('link', { name: 'Revenir à la séance du jour' })).toHaveCount(0)
  await expect(seance).toContainText('Il vous manque quelque chose ?')
  await page.getByRole('link', { name: /^1\. Coucou !/ }).click()
  await expect(seance).toContainText('Séance à la demande · 5 minutes · n° 1 sur 8')
  await seance.getByRole('button', { name: 'C\'est fait pour aujourd\'hui' }).click()
  await expect(seance).toContainText('C\'est noté, à demain !')
  expect(await page.evaluate(() => localStorage.getItem('doremi.seances'))).toBe('[1]')
})

for (const fait of [false, true]) {
  test(`texte agrandi à 200 %, petit téléphone${fait ? ', séance faite' : ''} : la séance du jour et une tuile entière sont à l’écran à l’ouverture`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await page.clock.install({ time: new Date(2026, 11, 27, 18, 0) })
    await page.addInitScript((f) => {
      if (f) {
        localStorage.setItem('doremi.seances', '[1]')
        localStorage.setItem('doremi.seance-jour', '2026-12-27')
      }
      document.addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = '200%'))
    }, fait)
    await page.goto('./')
    await expect(page.getByRole('link', { name: fait ? /Séance faite, à demain/ : /Séance du jour/ })).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('link', { name: /Jouer un morceau/ })).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })
}

test('une adresse de séance fausse retombe sur la séance du jour ; les huit séances faites : le concert se rejoue', async ({ page }) => {
  for (const faux of ['9', '0', 'abc', '1e0', '0x2', '2.5']) {
    await page.goto(`./#/parents/seance/${faux}`)
    await expect(page.getByTestId('seance-du-jour'), faux).toContainText('Séance du jour · 5 minutes · n° 1 sur 8')
  }
  await page.clock.install({ time: new Date(2026, 11, 27, 18, 0) })
  await page.evaluate(() => {
    localStorage.setItem('doremi.seances', '[1,2,3,4,5,6,7,8]')
    localStorage.setItem('doremi.seance-jour', '2026-12-27')
  })
  await page.goto('./#/parents')
  await page.reload()
  const seance = page.getByTestId('seance-du-jour')
  await expect(seance).toContainText('Les huit séances sont faites')
  await seance.getByRole('link', { name: 'Rejouer le concert' }).click()
  await expect(seance).toContainText('Le concert')
  await expect(seance).toContainText('Il vous faut')
})

test('chacune des huit séances s’ouvre depuis la liste', async ({ page }) => {
  await page.goto('./#/parents')
  await page.evaluate(() => localStorage.setItem('doremi.seances', '[1,2,3]'))
  await page.reload()
  const seance = page.getByTestId('seance-du-jour')
  for (const n of [1, 2, 3, 5, 6, 7, 8]) {
    await page.getByRole('link', { name: new RegExp(`^${n}\\. .* — ouvrir cette séance$`) }).click()
    await expect(seance, `séance ${n}`).toContainText(`Séance à la demande · 5 minutes · n° ${n} sur 8`)
  }
  // La 4 est celle du jour : elle le reste.
  await page.getByRole('link', { name: /^4\. / }).click()
  await expect(seance).toContainText('Séance du jour · 5 minutes · n° 4 sur 8')
})

test('minuit et demie, heure de la maison : c’est déjà le lendemain', async ({ page }) => {
  // Le jour se compte à l'heure de l'appareil (Paris dans ces parcours), pas en temps universel.
  await page.clock.install({ time: new Date('2026-12-27T22:30:00Z') })
  await page.goto('./#/parents')
  await page.getByTestId('seance-du-jour').getByRole('button', { name: 'C\'est fait pour aujourd\'hui' }).click()
  expect(await page.evaluate(() => localStorage.getItem('doremi.seance-jour'))).toBe('2026-12-27')
  await page.clock.setFixedTime(new Date('2026-12-27T23:30:00Z'))
  await page.goto('./')
  await expect(page.getByRole('link', { name: /Séance du jour \(5 minutes\) : n° 2/ })).toBeVisible()
})
