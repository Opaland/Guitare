import type { Locator, Page } from '@playwright/test'
import { expect, test, vraieGuitare } from './banc'
import { fauxMicro, jouer } from './faux-micro'

/** Lot 59 : très gros texte (Mamie Odile, #173). Ce qui protège une corde, et ce qu'on demande de jouer, restent à l'écran. */

/** Taille du texte et police posées avant le premier dessin, comme le réglage du téléphone. */
async function ouvrir(page: Page, route: string, [largeur, hauteur]: readonly [number, number], taille: number, police: string) {
  await vraieGuitare(page)
  await fauxMicro(page, [])
  await page.setViewportSize({ width: largeur, height: hauteur })
  await page.addInitScript(([t, p]) => {
    const style = document.createElement('style')
    style.textContent = `html { font-size: ${t}% !important } ${p ? `body { font-family: '${p}' !important }` : ''}`
    new MutationObserver((_, o) => {
      if (!document.head) return
      o.disconnect()
      document.head.append(style)
    }).observe(document, { childList: true, subtree: true })
  }, [taille, police] as const)
  await page.goto(`./#/${route}`)
  await page.locator('h1').waitFor()
}

/** La plus large des polices courantes, celle de la CI : ce qui y tient tient dans les autres. */
const POLICE = 'DejaVu Sans'
const PETITS = [[320, 568], [568, 320]] as const
const ECRANS = [[360, 640], [640, 360], ...PETITS] as const
/** Au-delà de 700 px de haut, les téléphones les plus courants : le resserrement s'arrêtait avant eux. */
const HAUTS = [[360, 740], [412, 915]] as const
/** Quatre écrans à 200 %, et les deux petits à 150 %. */
const CAS = [...ECRANS.map((e) => [e, 200] as const), ...PETITS.map((e) => [e, 150] as const)]
const CAS_ET_HAUTS = [...CAS, ...HAUTS.map((e) => [e, 200] as const)]
const enPixels = (e: Locator) => e.evaluate((x) => parseFloat(getComputedStyle(x).fontSize))
const nommer = ([l, h]: readonly [number, number], taille: number, police: string) => `${l} × ${h} à ${taille} %${police && `, ${police}`}`
const sansDefilementDeCote = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)

for (const [ecran, taille] of CAS) {
  // À 200 %, la corde à pincer et l'alerte font ensemble plus que la hauteur de ces deux-là : l'alerte passe avant.
  const ensemble = taille === 150 || ecran[0] === 360 || ecran[0] === 640
  test(`essai en famille, ${nommer(ecran, taille, POLICE)} : ${ensemble ? 'l’alerte de la corde mesurée se voit avec la corde à pincer' : 'l’alerte de la corde mesurée se voit en entier'} (règle 4)`, async ({ page }) => {
    await ouvrir(page, 'parents/essai', ecran, taille, POLICE)
    await page.getByRole('button', { name: 'Mesurer les cordes' }).click()
    const corde = page.getByTestId('corde-demandee')
    await jouer(page, { midi: 43 })
    const alerte = page.getByTestId('cordes-mesurees').getByRole('alert')
    await expect(alerte).toContainText('ne la tendez plus', { timeout: 15_000 })
    await expect(alerte).toBeInViewport({ ratio: 1 })
    if (ensemble) await expect(corde).toBeInViewport({ ratio: 1 })
    // La corde suivante, à sa note : plus rien ne presse, la corde à pincer revient à l'écran.
    await jouer(page, { midi: 45 })
    await expect(corde).toContainText('corde 4', { timeout: 15_000 })
    await expect(corde).toBeInViewport({ ratio: 1 })
    await sansDefilementDeCote(page)
  })
}

for (const [ecran, taille] of CAS_ET_HAUTS) {
  test(`contrôle du piano, ${nommer(ecran, taille, POLICE)} : dans le doute, la touche demandée, la consigne, la question et son bouton se voient ensemble`, async ({ page }) => {
    await ouvrir(page, 'piano/controle', ecran, taille, POLICE)
    await page.getByRole('button', { name: 'Écouter le clavier' }).click()
    const consigne = page.getByTestId('consigne').locator('.consigne')
    for (const [midi, suivante] of [[60, 'Ré'], [62, 'Mi']] as const) {
      await jouer(page, { midi })
      await expect(consigne).toContainText(`Appuyez sur le ${suivante} et`, { timeout: 15_000 })
    }
    await jouer(page, { midi: 69 })
    const oui = page.getByRole('button', { name: 'Oui, c\'est bien cette touche' })
    await expect(oui).toBeVisible({ timeout: 15_000 })
    for (const vu of [oui, page.getByText(/J'entends un/), consigne, page.locator('.clavier .touche.en-avant')]) await expect(vu).toBeInViewport({ ratio: 1 })
    // Ils tiennent sans tricher : jamais plus petits qu'en texte ordinaire.
    expect(await enPixels(page.locator('.doute p'))).toBeGreaterThanOrEqual(16)
    expect(await enPixels(consigne)).toBeGreaterThanOrEqual(18.4)
    for (const bouton of await page.getByTestId('consigne').getByRole('button').all()) {
      expect((await bouton.boundingBox())!.height).toBeGreaterThanOrEqual(48)
      expect(await bouton.evaluate((b) => b.scrollWidth - b.clientWidth)).toBeLessThanOrEqual(0)
    }
    await sansDefilementDeCote(page)
  })
}

/** Ce que le micro entend se lit une fois, à l'œil comme au lecteur d'écran : la phrase, ou son court quand l'aide a pris sa place. */
async function entenduUneFois(page: Page, note: RegExp) {
  const vus = page.locator('.oreille .entendu, .deux-issues [data-testid="entendu"]').filter({ visible: true })
  await expect(vus).toHaveCount(1)
  await expect(vus).toContainText(note, { timeout: 15_000 })
  await expect(vus).toBeInViewport({ ratio: 1 })
}

for (const [route, cas] of [
  ['morceaux/coucou', CAS_ET_HAUTS],
  ['morceaux/grosse-voix-petite-voix', PETITS.map((e) => [e, 150] as const)],
  // Deux rangées de touches.
  ['morceaux/il-etait-une-bergere', PETITS.map((e) => [e, 150] as const)],
] as const) for (const [ecran, taille] of cas) {
  test(`#/${route}, ${nommer(ecran, taille, POLICE)} : « Rien n’avance ? » arrive, la note à jouer reste à l’écran`, async ({ page }) => {
    await ouvrir(page, route, ecran, taille, POLICE)
    await page.getByRole('button', { name: /^Jouer sur (le vrai clavier|la vraie guitare)$/ }).click()
    const aide = page.getByTestId('rien-n-avance')
    await expect(aide).toBeVisible({ timeout: 15_000 })
    for (const vu of [aide, page.locator('.ronde-active'), page.locator('.touche.en-avant, .fil.en-avant')]) await expect(vu).toBeInViewport({ ratio: 1 })
    await entenduUneFois(page, /aucune note/i)
    // Jamais plus petite qu'en texte ordinaire.
    expect(await enPixels(aide)).toBeGreaterThanOrEqual(13.6)
    expect((await aide.getByRole('link').boundingBox())!.height).toBeGreaterThanOrEqual(48)
    await sansDefilementDeCote(page)
  })
}

for (const ecran of PETITS) {
  test(`#/morceaux/coucou, ${nommer(ecran, 100, '')} : à taille ordinaire, l’aide arrive sans rien pousser dans la page, et dit encore ce que le micro entend`, async ({ page }) => {
    await ouvrir(page, 'morceaux/coucou', ecran, 100, '')
    await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
    await expect(page.getByTestId('entendu')).toBeVisible()
    /** Dans la page, pas dans l'écran : elle peut glisser pour montrer l'aide. */
    const places = () => page.evaluate(() => ['.partition', '.clavier', '.boutons.centre .bouton'].map((s) => document.querySelector(s)!.getBoundingClientRect().top + window.scrollY))
    const avant = await places()
    await expect(page.getByTestId('rien-n-avance')).toBeVisible({ timeout: 15_000 })
    for (const [i, y] of (await places()).entries()) expect(Math.abs(y - avant[i]!)).toBeLessThanOrEqual(1)
    await entenduUneFois(page, /aucune note/i)
    // Une autre note que celle à jouer : c'est ce que le parent cherche.
    await jouer(page, { midi: 69 })
    await entenduUneFois(page, /j’entends (le )?La/i)
    await expect(page.getByTestId('rien-n-avance')).toBeInViewport({ ratio: 1 })
  })
}

for (const [ecran, taille] of CAS) {
  test(`accordeur, ${nommer(ecran, taille, POLICE)} : le titre et tout le geste tiennent à l’écran, jusqu’à « arrêtez » (règle 4)`, async ({ page }) => {
    test.slow()
    await ouvrir(page, 'guitare', ecran, taille, POLICE)
    await page.getByRole('button', { name: 'Écouter la guitare' }).click()
    await page.getByRole('button', { name: /^Corde 5,/ }).click()
    const titre = page.locator('.verdict-titre')
    const geste = page.locator('.verdict-geste')
    for (const [midi, mot, dit] of [
      [43, 'Trop grave', /^Encore loin.*S'il ne le dit pas, arrêtez : ce n'est pas la bonne mécanique\.$/],
      // Le plus long des gestes qui font tendre.
      [41.8, 'Trop grave', /^Ça descend : .*S'il ne le dit pas, arrêtez\.$/],
      [40, 'Une autre corde ?', /J'entends plutôt la corde 6.*arrêtez\.$/],
      [47, 'Stop !', /elle peut casser\. Détendez-la tout de suite, doucement\.$/],
      [57, 'Stop !', /^Ne tendez plus\..*ne tournez plus rien\.$/],
    ] as const) {
      await jouer(page, { midi, duree: 60 })
      await expect(geste).toHaveText(dit, { timeout: 15_000 })
      await expect(titre).toHaveText(mot)
      await expect(titre, mot).toBeInViewport({ ratio: 0.99 })
      await expect(geste, mot).toBeInViewport({ ratio: 1 })
      // Il tient sans tricher : jamais sous la taille ordinaire (18,4 px), et le titre reste le plus gros.
      const [t, g] = await Promise.all([titre, geste].map(enPixels))
      expect(g!, mot).toBeGreaterThanOrEqual(18.4)
      expect(t!, mot).toBeGreaterThan(g! * 1.1)
    }
    await sansDefilementDeCote(page)
  })
}
