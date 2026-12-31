import { deplier, expect, test, vraieGuitare } from './banc'
import { readFileSync } from 'node:fs'
import { choisirLesGommettes } from './gommettes'

// Ces parcours portent sur les sept gommettes ; le piano de la famille est dans reperes.spec.ts.
test.beforeEach(choisirLesGommettes)

test('première ouverture : la séance du jour est annoncée dès l’accueil, sans matériel, et mène au premier morceau', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByTestId('annonce')).toContainText('Séance du jour · 5 minutes')
  await expect(page.getByTestId('annonce')).toContainText('n° 1 — Coucou !')
  // Le « ! » ne part pas seul à la ligne quand le texte est agrandi : espace insécable (revue du lot 7).
  expect(await page.getByTestId('annonce').evaluate((e) => e.textContent)).toContain('Coucou\u00a0!')
  await page.getByTestId('annonce').click()
  const seance = page.getByTestId('seance-du-jour')
  await expect(seance).toContainText('n° 1 sur 8')
  await expect(seance).toContainText('rien d’autre')
  await seance.getByRole('link', { name: 'Ouvrir « Coucou ! »' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Coucou !' })).toBeVisible()
})

test('petit téléphone (360 × 640) : la séance du jour et les quatre activités sont à l’écran sans faire défiler (revue globale, S1)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./')
  await expect(page.getByTestId('annonce')).toBeInViewport({ ratio: 1 })
  for (const tuile of await page.getByRole('navigation', { name: 'Activités' }).getByRole('link').all()) await expect(tuile).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

test('« C’est fait » : à demain jusqu’au lendemain, sur la page et à l’accueil ; le lendemain, la séance suivante (revue globale, S3)', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-27T18:30:00+01:00'))
  await page.goto('./#/parents')
  const seance = page.getByTestId('seance-du-jour')
  await seance.getByRole('button', { name: 'C\'est fait pour aujourd\'hui' }).click()
  // On félicite d'abord ; la séance de demain ne s'affiche pas toute seule.
  await expect(seance).toContainText('C\'est noté, à demain !')
  await expect(seance).toContainText('La prochaine fois : séance n° 2, « Les gommettes »')
  await expect(seance).not.toContainText('Il vous faut')
  await deplier(page, 'seances')
  await expect(page.getByRole('button', { name: 'Séance 1, Coucou ! : faite' })).toBeVisible()
  // L'accueil dit la même chose, et le redit si on rouvre l'application le soir même.
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page.getByTestId('annonce')).toContainText('à demain')
  await expect(page.getByTestId('annonce')).toContainText('La prochaine fois : n° 2 — Les gommettes')
  await page.clock.setFixedTime(new Date('2026-12-27T23:50:00+01:00'))
  await page.reload()
  await expect(page.getByTestId('annonce')).toContainText('à demain')
  await page.getByTestId('annonce').click()
  await expect(seance).toContainText('C\'est noté, à demain !')
  // La suivante reste ouvrable à la demande.
  await seance.getByRole('button', { name: 'Voir la prochaine séance' }).click()
  await expect(seance).toContainText('Séance à la demande · 5 minutes · n° 2 sur 8')
  // Suivre une étape puis revenir : on retrouve la séance qu'on faisait, pas « à demain ».
  await seance.getByRole('link', { name: 'Ouvrir « Coucou ! »' }).click()
  await page.getByRole('link', { name: /Revenir à la séance/ }).click()
  await expect(seance).toContainText('Séance à la demande · 5 minutes · n° 2 sur 8')
  // Puis une autre, prise dans la liste : c'est elle qui est gardée ouverte, pour ce soir seulement.
  await deplier(page, 'seances')
  await page.getByRole('button', { name: /^Ouvrir la séance 4,/ }).click()
  await expect(seance).toContainText('Séance à la demande · 5 minutes · n° 4 sur 8')
  // L'application reste ouverte sur l'accueil toute la nuit : passé minuit à Paris (encore le 27
  // à Greenwich), sans recharger, la séance suivante devient la séance du jour.
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page.getByTestId('annonce')).toContainText('à demain')
  await page.setViewportSize({ width: 360, height: 640 })
  await expect(page.getByTestId('annonce')).toBeInViewport({ ratio: 1 })
  await page.clock.setFixedTime(new Date('2026-12-28T00:20:00+01:00'))
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  // La séance ouverte à la demande la veille ne tient plus : on trouve celle que l'accueil annonce (revue du lot 7, S1).
  await expect(page.getByTestId('annonce')).toContainText('n° 2 — Les gommettes')
  await page.getByTestId('annonce').click()
  // (La veille, c'est la séance 4 qui était ouverte à la demande : si elle tenait encore, on la verrait ici.)
  await expect(seance).toContainText('Séance du jour · 5 minutes · n° 2 sur 8')
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page.getByTestId('annonce')).toContainText('Séance du jour · 5 minutes')
  await expect(page.getByTestId('annonce')).toContainText('n° 2 — Les gommettes')
  await page.getByTestId('annonce').click()
  await expect(seance).toContainText('Séance du jour · 5 minutes · n° 2 sur 8')
})

test('une séance cochée par erreur se décoche, et ce n’est plus « à demain »', async ({ page }) => {
  await page.goto('./#/parents')
  const seance = page.getByTestId('seance-du-jour')
  await seance.getByRole('button', { name: 'C\'est fait pour aujourd\'hui' }).click()
  await expect(seance).toContainText('à demain')
  await deplier(page, 'seances')
  await page.getByRole('button', { name: 'Séance 1, Coucou ! : faite' }).click()
  await expect(seance).toContainText('Séance du jour · 5 minutes · n° 1 sur 8')
  expect(await page.evaluate(() => localStorage.getItem('doremi.seance-du-jour'))).toBeNull()
  // Recochée depuis la liste : c'est de la tenue de liste, pas une séance finie aujourd'hui.
  await page.getByRole('button', { name: 'Séance 1, Coucou ! : à faire' }).click()
  await expect(seance).toContainText('Séance du jour · 5 minutes · n° 2 sur 8')
})

test('n’importe quelle séance s’ouvre depuis la liste, sans rien cocher à tort (revue globale, S2)', async ({ page }) => {
  await page.goto('./#/parents')
  await page.evaluate(() => localStorage.setItem('doremi.seances', '[1]'))
  await page.reload()
  const seance = page.getByTestId('seance-du-jour')
  await expect(seance).toContainText('Séance du jour · 5 minutes · n° 2 sur 8')
  // Pas de gommettes sous la main : on ouvre la 4.
  await deplier(page, 'seances')
  await page.getByRole('button', { name: 'Ouvrir la séance 4, Je descends l’escalier' }).click()
  await expect(seance).toContainText('Séance à la demande · 5 minutes · n° 4 sur 8')
  await expect(seance).toContainText('Trois touches voisines')
  await expect(seance.getByRole('heading')).toBeInViewport({ ratio: 1 })
  // Suivre une étape et revenir : c'est toujours la séance 4.
  await seance.getByRole('link', { name: 'Ouvrir le morceau' }).click()
  await page.getByRole('link', { name: /Revenir à la séance/ }).click()
  await expect(seance).toContainText('Séance à la demande · 5 minutes · n° 4 sur 8')
  await deplier(page, 'seances')
  await expect(page.getByRole('button', { name: 'Séance 2, Les gommettes : à faire' })).toBeVisible()
  // On peut y renoncer…
  await seance.getByRole('button', { name: 'Revenir à la séance du jour (n° 2)' }).click()
  await expect(seance).toContainText('Séance du jour · 5 minutes · n° 2 sur 8')
  // … ou la faire : c'est elle qui est cochée, pas la 2, qui reste la prochaine.
  await page.getByRole('button', { name: 'Ouvrir la séance 4, Je descends l’escalier' }).click()
  await seance.getByRole('button', { name: 'C\'est fait pour aujourd\'hui' }).click()
  await expect(seance).toContainText('La prochaine fois : séance n° 2, « Les gommettes »')
  await expect(page.getByRole('button', { name: 'Séance 4, Je descends l’escalier : faite' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Séance 2, Les gommettes : à faire' })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('doremi.seances'))).toBe('[1,4]')
})

test('« Voir où coller » amène sur les gommettes, clavier et guitare', async ({ page }) => {
  await vraieGuitare(page)
  await page.goto('./#/parents/gommettes')
  await expect(page.getByRole('heading', { name: 'Les gommettes' })).toBeInViewport()
  await expect(page.getByText(/sur le chevalet/)).toBeVisible()
  await expect(page.getByText(/dessinez deux oreilles/)).toBeVisible()
  // Le signe à dessiner au feutre est montré sur chaque pastille (journal 0.9.0).
  await expect(page.getByText(/Dessinez\s+le signe au feutre sur chaque gommette, même si/)).toBeVisible()
  const signes = page.getByRole('list', { name: 'Une couleur par note' }).locator('svg.signe')
  expect(await signes.evaluateAll((s) => s.map((x) => x.getAttribute('data-signe')))).toEqual(['rond', 'triangle', 'carré', 'étoile', 'cœur', 'lune', 'croix'])
  for (const s of await signes.all()) await expect(s).toBeVisible()
})

test('tout remettre à zéro efface les étoiles et les séances cochées', async ({ page }) => {
  await page.goto('./#/parents')
  await page.evaluate(() => {
    localStorage.setItem('doremi.etoiles', '{"coucou":2}')
    localStorage.setItem('doremi.seances', '[1,2]')
    localStorage.setItem('doremi.seance-du-jour', '{"numero":2,"jour":"2026-12-20"}')
  })
  await page.reload()
  await expect(page.getByTestId('seance-du-jour')).toContainText('n° 3 sur 8')
  await deplier(page, 'etoiles')
  await page.getByRole('button', { name: 'Tout remettre à zéro' }).click()
  await expect(page.getByText('Les étoiles et les séances cochées sont effacées.')).toBeVisible()
  await expect(page.getByTestId('seance-du-jour')).toContainText('n° 1 sur 8')
  expect(await page.evaluate(() => ['doremi.etoiles', 'doremi.seances', 'doremi.seance-du-jour'].map((cle) => localStorage.getItem(cle)))).toEqual([null, null, null])
})

// —— Revue de personas du lot 4 ——

test('séance 5 : « Voir le Mi mineur » ouvre bien le Mi mineur, à la guitare', async ({ page }) => {
  await vraieGuitare(page)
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
  await page.getByRole('link', { name: /Revenir à la séance/ }).click()
  await expect(page.getByTestId('seance-du-jour')).toContainText('n° 1 sur 8')
  // Revenu au coin des parents, la séance n'est plus « en cours ».
  await page.getByRole('link', { name: 'Retour' }).click()
  await page.getByRole('link', { name: /Jouer un morceau/ }).click()
  await page.getByRole('link', { name: /^Coucou !/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Coucou !' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Revenir à la séance/ })).toHaveCount(0)
})

// —— Revue de personas du lot 7 ——

for (const largeur of [360, 320]) {
  test(`texte agrandi à 200 % (${largeur} px) : l’accueil ne défile pas de côté et les titres restent dans leurs tuiles`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 640 })
    await page.goto('./')
    await page.addStyleTag({ content: 'html { font-size: 200%; }' })
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
    for (const tuile of await page.locator('.tuile').all()) {
      expect(await tuile.evaluate((t) => t.scrollWidth - t.clientWidth)).toBeLessThanOrEqual(0)
    }
  })
}

test('téléphone qui refuse le stockage de la visite : une séance s’ouvre quand même depuis la liste (relecture adverse du lot 8)', async ({ page }) => {
  await page.addInitScript(() => {
    const refuser = () => {
      throw new DOMException('stockage refusé', 'SecurityError')
    }
    Storage.prototype.getItem = function (cle: string) {
      if (this === sessionStorage) refuser()
      return Object.getOwnPropertyDescriptor(this, cle)?.value ?? null
    }
    const ecrire = Storage.prototype.setItem
    Storage.prototype.setItem = function (cle: string, valeur: string) {
      if (this === sessionStorage) refuser()
      ecrire.call(this, cle, valeur)
    }
  })
  await page.goto('./#/parents')
  const seance = page.getByTestId('seance-du-jour')
  await expect(seance).toContainText('Séance du jour · 5 minutes · n° 1 sur 8')
  await deplier(page, 'seances')
  await page.getByRole('button', { name: /^Ouvrir la séance 4,/ }).click()
  await expect(seance).toContainText('Séance à la demande · 5 minutes · n° 4 sur 8')
})

test('mon piano a déjà ses couleurs : je les montre une fois, et le morceau, le clavier et les phrases les prennent (lot 11)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/parents/gommettes')
  await page.locator('summary', { hasText: 'Mon piano a déjà ses couleurs' }).click()
  // Le piano-jouet : Sol bleu clair, La rose, Si violet.
  await page.getByRole('button', { name: 'Sol en bleu clair' }).click()
  await page.getByRole('button', { name: 'La en rose' }).click()
  await expect(page.getByRole('button', { name: 'La en rose' })).toHaveAttribute('aria-pressed', 'true')
  // Le rose était au Si : les deux ont échangé, jamais deux notes de la même couleur.
  await expect(page.getByRole('button', { name: 'Si en violet' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('list', { name: 'Une couleur par note' })).toContainText('bleu clair')
  for (const b of await page.locator('.echantillon').all()) {
    const boite = (await b.boundingBox())!
    expect(Math.min(boite.width, boite.height)).toBeGreaterThanOrEqual(48)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  // Après rechargement, tout suit : le morceau, ses touches, sa phrase pour le parent.
  await page.goto('./#/morceaux/coucou')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Sol, bleu clair' })).toBeVisible()
  await expect(page.getByText('Deux touches seulement : bleu clair, jaune.')).toBeVisible()
  await page.goto('./#/parents')
  await deplier(page, 'seances')
  await page.getByRole('button', { name: /Ouvrir la séance 2,/ }).click()
  await expect(page.getByTestId('seance-du-jour').getByRole('img', { name: /^Gommettes/ })).toHaveAccessibleName('Gommettes : rouge ; orange ; jaune ; vert ; bleu clair ; rose ; violet')

  // Et on peut revenir aux gommettes de l'application.
  await page.goto('./#/parents/gommettes')
  await page.locator('summary', { hasText: 'Mon piano a déjà ses couleurs' }).click()
  await page.getByRole('button', { name: 'Revenir aux couleurs de l\'application' }).click()
  await expect(page.getByRole('button', { name: 'Sol en bleu', exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(await page.evaluate(() => localStorage.getItem('doremi.couleurs'))).toBeNull()
})

test('changer une couleur change tout de suite les phrases de la séance, sur la même page (relecture adverse du lot 11)', async ({ page }) => {
  await vraieGuitare(page)
  await page.goto('./#/parents')
  const seance = page.locator('.carte', { hasText: 'Séance du jour' }).first()
  await expect(seance).toContainText('bleu')
  await page.locator('#t-gommettes').click()
  await page.locator('summary', { hasText: 'Mon piano a déjà ses couleurs' }).click()
  await expect(page.getByTestId('recoller')).toHaveCount(0)
  await page.getByRole('button', { name: 'Sol en marron' }).click()
  // La guitare suit : des gommettes déjà collées ne correspondraient plus (revue du lot 11, Petit Loup).
  await expect(page.getByTestId('recoller')).toContainText('marron pour le Sol, rose pour le Si, jaune pour les deux Mi')
  await expect(seance).toContainText('marron')
  await expect(seance).not.toContainText('bleu')
})

for (const largeur of [320, 360]) {
  test(`texte agrandi à 200 % (${largeur} px) : sur le clavier d’un morceau, le nom reste dans sa gommette (revue du lot 8, Mamie Odile)`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 640 })
    await page.goto('./#/morceaux/coucou')
    await page.addStyleTag({ content: 'html { font-size: 200%; }' })
    for (const g of await page.locator('.clavier .gommette').all()) {
      expect(await g.evaluate((e) => Math.max(e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight))).toBeLessThanOrEqual(0)
    }
  })
}
// —— Lot 9 : textes ——

test('conseils : chanter d’abord, et retirer les gommettes peu à peu (étude, E4 à E12)', async ({ page }) => {
  await page.goto('./#/parents')
  await page.getByRole('heading', { name: 'À 4 ans, ce qui marche' }).click()
  await expect(page.getByText(/Chantez le morceau avec lui avant de le jouer/)).toBeVisible()
  await expect(page.getByText(/Les gommettes sont un départ : quand un morceau est su, retirez-en une ou deux/)).toBeVisible()
})

test('installer : dit que l’installation garde les étoiles, et d’installer avant de commencer (étude, S4, S5)', async ({ page }) => {
  await page.goto('./#/parents')
  const carte = page.locator('section', { has: page.getByRole('heading', { name: 'Sur l\'écran d\'accueil du téléphone' }) })
  await expect(carte).toContainText('Installez-la avant de commencer.')
  await expect(carte).toContainText('garde les étoiles et les séances cochées')
  await expect(carte).toContainText('après une semaine sans visite')
})

test('« Voir où coller » depuis la séance : on reste au coin des parents, sans lien « Revenir à la séance » vers la page où l’on est (revue globale, S4)', async ({ page }) => {
  await page.goto('./#/parents')
  await page.evaluate(() => localStorage.setItem('doremi.seances', '[1]'))
  await page.reload()
  const seance = page.getByTestId('seance-du-jour')
  await expect(seance).toContainText('n° 2 sur 8')
  await seance.getByRole('link', { name: 'Voir où coller' }).click()
  await expect(page.locator('#t-gommettes')).toBeInViewport()
  // Pas de lien en bas de page vers… cette page ; mais, sous les gommettes, de quoi remonter à la séance.
  await expect(page.locator('.lien-parents')).toHaveCount(0)
  await page.locator('section', { has: page.locator('#t-gommettes') }).getByRole('link', { name: 'Revenir à la séance' }).click()
  await expect(seance.getByRole('heading')).toBeInViewport()
  await expect(seance).toContainText('n° 2 sur 8')
  // Un second appui sur « Voir où coller » ramène encore aux gommettes.
  await seance.getByRole('link', { name: 'Voir où coller' }).click()
  await expect(page.locator('#t-gommettes')).toBeInViewport()
  await page.evaluate(() => window.scrollTo({ top: 0 }))
  await seance.getByRole('link', { name: 'Voir où coller' }).click()
  await expect(page.locator('#t-gommettes')).toBeInViewport()
  await page.evaluate(() => window.scrollTo({ top: 0 }))
  // Et depuis un morceau, le lien ramène bien à la séance.
  await seance.getByRole('link', { name: 'Ouvrir « Coucou ! »' }).click()
  await page.getByRole('link', { name: /Revenir à la séance/ }).click()
  await expect(seance).toContainText('n° 2 sur 8')
  // … et, revenu, plus de lien vers la page où l'on est.
  await expect(page.getByRole('link', { name: /Revenir à la séance/ })).toHaveCount(0)
})

test('séance 3 : la gommette de l’ours est annoncée dans le matériel (revue globale, Cl2)', async ({ page }) => {
  await vraieGuitare(page)
  await page.goto('./#/parents')
  await page.evaluate(() => localStorage.setItem('doremi.seances', '[1,2]'))
  await page.reload()
  const seance = page.getByTestId('seance-du-jour')
  await expect(seance).toContainText('n° 3 sur 8')
  await expect(seance).toContainText('Deux gommettes : sur l’une, dessinez deux oreilles')
  await expect(seance.locator('.materiel .gommette.ours')).toHaveCount(1)
  // « Voir où coller » arrive sur le chevalet de la guitare, pas sur les sept couleurs du clavier.
  await page.setViewportSize({ width: 360, height: 640 })
  await seance.getByRole('link', { name: 'Voir où coller' }).click()
  await expect(page.getByRole('heading', { name: 'Sur la guitare' })).toBeInViewport({ ratio: 0.9 })
  await expect(page.getByText(/dessinez deux oreilles — c'est « l'ours »/)).toBeInViewport()
})

test('le coin des parents tient en six écrans de téléphone : seule la dernière version est dépliée (lot 20)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./#/parents')
  const neuf = page.locator('section', { has: page.getByRole('heading', { name: 'Quoi de neuf ?' }) })
  // Pliée elle aussi depuis le lot 41 : un geste montre la dernière version, et elle seule.
  await deplier(page, 'neuf')
  await expect(neuf.locator('.version:visible')).toHaveCount(1)
  // Le journal s'allonge à chaque version : la page, elle, ne doit plus grandir avec lui.
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThan(6 * 844)
  // Rien n'est perdu : un geste montre les autres, jusqu'à la première.
  const anciennes = neuf.getByText('Les versions précédentes')
  expect((await anciennes.boundingBox())!.height).toBeGreaterThanOrEqual(48)
  await anciennes.click()
  // Toutes, comptées dans le journal lui-même : aucune ne se perd entre l'affichée et les repliées.
  await expect(neuf.locator('.version:visible')).toHaveCount(readFileSync('CHANGELOG.md', 'utf8').match(/^## \[\d/gm)!.length)
  await expect(neuf.locator('.version').last()).toBeVisible()
})

test('séances et journal : aucun guillemet laissé seul en bout de ligne (lot 20)', async ({ page }) => {
  await page.goto('./#/parents')
  for (const ou of ['.seance-du-jour', 'section:has(#t-neuf)']) {
    // textContent, sans la mise en ordre des espaces de Playwright : c'est l'espace insécable qu'on cherche.
    const texte = await page.locator(ou).evaluate((e) => e.textContent!)
    expect(texte, ou).toContain('«')
    expect(texte.match(/.{0,12}(« | [»!?:;]).{0,12}/g) ?? [], ou).toEqual([])
  }
})

test('morceau fini pendant une séance : le retour à la séance est à l’écran, à la place du « suivant » (revue du lot 20, Samia)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/parents')
  await page.getByRole('link', { name: 'Ouvrir « Coucou ! »' }).click()
  const bravo = page.getByTestId('bravo')
  for (let pas = 0; pas < 20 && !(await bravo.isVisible()); pas++) await page.locator('.touche.blanche.en-avant').click()
  // « À l'étoile, on s'arrête là » : l'écran ne propose pas autre chose.
  await expect(bravo.getByRole('link', { name: 'Le suivant' })).toHaveCount(0)
  await expect(bravo.getByRole('button', { name: 'Encore !' })).toBeVisible()
  // Un seul retour, et visible sans faire défiler.
  await expect(page.getByRole('link', { name: /Revenir à la séance/ })).toHaveCount(1)
  await expect(bravo.getByRole('link', { name: 'Revenir à la séance' })).toBeInViewport({ ratio: 1 })
  await bravo.getByRole('link', { name: 'Revenir à la séance' }).click()
  await expect(page.getByRole('button', { name: 'C\'est fait pour aujourd\'hui' })).toBeVisible()
})

test('séance abandonnée par l’accueil : on joue librement, « Le suivant » revient (relecture du lot 20)', async ({ page }) => {
  await page.goto('./#/parents')
  await page.getByRole('link', { name: 'Ouvrir « Coucou ! »' }).click()
  await page.getByRole('link', { name: 'Retour' }).click()
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page.getByTestId('annonce')).toBeVisible()
  await page.getByRole('link', { name: /Jouer un morceau/ }).click()
  await page.getByRole('link', { name: /^Coucou !/ }).click()
  const bravo = page.getByTestId('bravo')
  for (let pas = 0; pas < 20 && !(await bravo.isVisible()); pas++) await page.locator('.touche.blanche.en-avant').click()
  await expect(bravo.getByRole('link', { name: 'Le suivant' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Revenir à la séance/ })).toHaveCount(0)
})

test('« à demain » et conseils des morceaux : aucun guillemet seul non plus (relecture du lot 20)', async ({ page }) => {
  const seuls = (e: Element) => e.textContent!.match(/.{0,12}(« | [»!?:;]).{0,12}/g) ?? []
  await page.goto('./#/parents')
  await page.getByRole('button', { name: 'C\'est fait pour aujourd\'hui' }).click()
  const carte = page.getByTestId('seance-du-jour')
  await expect(carte).toContainText('à demain')
  expect(await carte.evaluate((e) => e.textContent)).toContain('«')
  expect(await carte.evaluate(seuls)).toEqual([])
  for (const id of ['a-la-claire-fontaine', 'frere-jacques', 'petit-train']) {
    await page.goto(`./#/morceaux/${id}`)
    const conseil = page.locator('section', { has: page.locator('#t-parent') }).locator('p').first()
    await expect(conseil).toContainText('«')
    expect(await conseil.evaluate(seuls), id).toEqual([])
  }
})

test('texte agrandi à 200 % : aucun guillemet seul sur sa ligne dans les séances (revue du lot 20, Mamie Odile)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/parents')
  await page.addStyleTag({ content: 'html { font-size: 32px; }' })
  await deplier(page, 'seances')
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
    await page.getByRole('button', { name: new RegExp(`^Ouvrir la séance ${n},`) }).click()
    // Le rendu, pas le texte : chaque guillemet est sur la même ligne que le caractère qu'il touche.
    const seuls = await page.getByTestId('seance-du-jour').evaluate((carte) => {
      const fautes: string[] = []
      const marche = document.createTreeWalker(carte, NodeFilter.SHOW_TEXT)
      const haut = (t: Node, i: number) => {
        const r = document.createRange()
        r.setStart(t, i)
        r.setEnd(t, i + 1)
        return r.getBoundingClientRect().top
      }
      for (let t = marche.nextNode(); t; t = marche.nextNode()) {
        const s = t.textContent!
        for (let i = 0; i < s.length; i++) {
          const voisin = s[i] === '«' ? i + 2 : s[i] === '»' ? i - 2 : -1
          if (voisin >= 0 && voisin < s.length && Math.abs(haut(t, i) - haut(t, voisin)) > 4) fautes.push(s.slice(Math.max(0, i - 15), i + 15))
        }
      }
      return fautes
    })
    expect(seuls, `séance ${n}`).toEqual([])
  }
})

test('la liste des séances dit ce qu’il faut, sans ouvrir ; avec une guitare-jouet, elle ne demande plus la guitare (lot 24)', async ({ page }) => {
  await vraieGuitare(page)
  await page.goto('./#/parents')
  const ligne = (n: number) => page.locator('.liste-seances li').nth(n - 1)
  await expect(ligne(1)).toContainText('le téléphone suffit')
  await expect(ligne(3)).toContainText('guitare, gommettes')
  await deplier(page, 'seances')
  await expect(page.getByRole('button', { name: /^Ouvrir la séance 3/ })).toHaveAccessibleDescription(/guitare, gommettes/)
  await page.evaluate(() => localStorage.setItem('doremi.guitare', 'jouet'))
  await page.reload()
  await expect(ligne(3)).toContainText('guitare-jouet')
})

test('le concert : un morceau fini, on en choisit un autre sans repasser par la séance (lot 24)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/parents')
  await deplier(page, 'seances')
  await page.getByRole('button', { name: /^Ouvrir la séance 8/ }).click()
  await page.getByTestId('seance-du-jour').getByRole('link', { name: 'Voir les morceaux' }).click()
  for (const titre of ['Coucou !', 'Je descends l’escalier']) {
    await page.locator('.carte-morceau', { hasText: titre }).click()
    const touche = page.locator('.touche.blanche.en-avant')
    await expect(touche).toBeVisible()
    while (await touche.count()) await touche.dispatchEvent('pointerdown')
    await expect(page.getByRole('link', { name: 'Revenir à la séance' })).toBeVisible()
    const autre = page.getByRole('link', { name: 'Un autre morceau' })
    // L'enfant ne lit pas : un dessin, et le bouton entier à l'écran (revue du lot 24, Petit Loup).
    await expect(autre.locator('svg')).toBeVisible()
    if (titre === 'Coucou !') await expect(autre).toBeInViewport({ ratio: 1 })
    await autre.click()
    await expect(page.getByRole('heading', { level: 1, name: 'Jouer un morceau' })).toBeVisible()
  }
  // Une autre séance : à l'étoile, on s'arrête. Pas d'autre morceau proposé.
  await page.goto('./#/parents')
  await deplier(page, 'seances')
  await page.getByRole('button', { name: /^Ouvrir la séance 1/ }).click()
  await page.getByTestId('seance-du-jour').getByRole('link', { name: 'Ouvrir « Coucou ! »' }).click()
  const touche = page.locator('.touche.blanche.en-avant')
  await expect(touche).toBeVisible()
  while (await touche.count()) await touche.dispatchEvent('pointerdown')
  await expect(page.getByRole('link', { name: 'Revenir à la séance' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Un autre morceau' })).toHaveCount(0)
})

test('la séance d’après les huit n’est pas un concert : à l’étoile, on s’arrête (revue du lot 24, Samia)', async ({ page }) => {
  await page.goto('./#/morceaux')
  const ids = await page.locator('.carte-morceau').evaluateAll((as) => as.map((a) => a.getAttribute('href')!.split('/').pop()!))
  await page.evaluate((l) => {
    localStorage.setItem('doremi.seances', '[1,2,3,4,5,6,7,8]')
    localStorage.setItem('doremi.etoiles', JSON.stringify(Object.fromEntries(l.map((id) => [id, 3]))))
  }, ids)
  await page.goto('./#/parents')
  await page.reload()
  await page.getByTestId('seance-du-jour').getByRole('link', { name: 'Voir les morceaux' }).click()
  await page.locator('.carte-morceau', { hasText: 'Coucou !' }).click()
  const touche = page.locator('.touche.blanche.en-avant')
  await expect(touche).toBeVisible()
  while (await touche.count()) await touche.dispatchEvent('pointerdown')
  await expect(page.getByTestId('bravo').getByRole('link', { name: 'Revenir à la séance' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Un autre morceau' })).toHaveCount(0)
})

test('le concert quitté par l’accueil est fini : ensuite, un morceau propose « Le suivant » (relecture du lot 24)', async ({ page }) => {
  await page.goto('./#/parents')
  await deplier(page, 'seances')
  await page.getByRole('button', { name: /^Ouvrir la séance 8/ }).click()
  await page.getByTestId('seance-du-jour').getByRole('link', { name: 'Voir les morceaux' }).click()
  await expect(page.getByRole('link', { name: /Revenir à la séance/ })).toBeVisible()
  // Une fois pour revenir à la séance, une fois pour l'accueil.
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page.getByTestId('seance-du-jour')).toBeVisible()
  await page.getByRole('link', { name: 'Retour' }).click()
  await page.getByRole('link', { name: /Jouer un morceau/ }).click()
  await page.locator('.carte-morceau', { hasText: 'Coucou !' }).click()
  const touche = page.locator('.touche.blanche.en-avant')
  await expect(touche).toBeVisible()
  while (await touche.count()) await touche.dispatchEvent('pointerdown')
  await expect(page.getByRole('link', { name: 'Le suivant' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Un autre morceau' })).toHaveCount(0)
})

test('séance 5 : « accordée juste avant » mène à l’accordeur, et l’accordeur ramène à la séance (audit du lot 25)', async ({ page }) => {
  await vraieGuitare(page)
  await page.goto('./#/parents')
  const seance = page.getByTestId('seance-du-jour')
  await deplier(page, 'seances')
  await page.getByRole('button', { name: /^Ouvrir la séance 5/ }).click()
  await seance.getByRole('link', { name: 'Accorder la guitare' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Accorder la guitare' })).toBeVisible()
  await page.getByRole('link', { name: /Revenir à la séance/ }).click()
  await expect(seance).toContainText('n° 5 sur 8')
  // La flèche aussi : le lien du bas est loin (revue du lot 25, Cédric).
  await seance.getByRole('link', { name: 'Accorder la guitare' }).click()
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(seance).toContainText('n° 5 sur 8')
  // Hors séance, elle ramène à « Instruments ».
  await page.getByRole('link', { name: 'Retour' }).click()
  await page.getByRole('navigation', { name: 'Se repérer' }).getByRole('link', { name: 'Instruments' }).click()
  await page.getByRole('link', { name: /Accorder la guitare/ }).click()
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Instruments' })).toBeVisible()
})

test('séance 7, clavier décalé : le parent est envoyé sur l’écran (#139)', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('doremi.clavier', JSON.stringify({ hz: [293.66, 329.63, 369.99, 392, 440, 493.88, 554.37] }))
    localStorage.setItem('doremi.seances', JSON.stringify([1, 2, 3, 4, 5, 6]))
  })
  await page.goto('./#/parents')
  await expect(page.getByText('votre clavier ne sonne pas comme la ronde').first()).toBeVisible()
  await expect(page.getByText('il touche sur l’écran la touche de la couleur')).toBeVisible()
})
