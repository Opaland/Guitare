import type { Page } from '@playwright/test'
import { expect, test, vraieGuitare } from './banc'
import { fauxMicro } from './faux-micro'
import { choisirLesGommettes } from './gommettes'
import { ecouterLesAnnonces } from './lecteur'

/** Inès se sert d'un lecteur d'écran : ces parcours écoutent ce que l'écran lui dit, sans lecteur réel. */

test.beforeEach(choisirLesGommettes)

const touche = (page: Page, nom: string) => page.getByRole('group', { name: 'Le clavier à l\'écran' }).getByRole('button', { name: new RegExp(`^${nom},`) })
const COUCOU = ['Sol', 'Mi', 'Sol', 'Mi', 'Sol', 'Sol', 'Mi']
const aJouer = (notes: string[]) => notes.map((n) => `À jouer : ${n}`)

test('morceau à l’écran : la note à jouer se dit à l’ouverture puis à chaque avance, même deux fois la même (#156)', async ({ page }) => {
  const { dites, titres } = await ecouterLesAnnonces(page)
  await page.goto('./#/morceaux/coucou')
  for (const [i, nom] of COUCOU.entries()) {
    await expect.poll(dites).toEqual(aJouer(COUCOU.slice(0, i + 1)))
    await touche(page, nom).click()
  }
  // Le focus va à « Bravo ! » (#158), qui se lit : la voix de l'écran ne le redit pas.
  // Safari, à la souris, reprend le focus à la fin de l'appui ; il est rendu aussitôt (`garder`, src/focus.ts), donc noté deux fois.
  await expect.poll(async () => [...new Set(await titres())]).toEqual(['Bravo !'])
  await page.waitForTimeout(700)
  expect(await dites()).toEqual(aJouer(COUCOU))
  // « Encore ! » : la première note se redit.
  await page.getByRole('button', { name: 'Encore !' }).click()
  await expect.poll(async () => (await dites()).at(-1)).toBe('À jouer : Sol')
  await touche(page, 'Sol').click()
  await page.getByRole('button', { name: 'Au début' }).click()
  await expect.poll(async () => (await dites()).slice(-3)).toEqual(aJouer(['Sol', 'Mi', 'Sol']))
})

test('la zone annoncée existe avant de parler : un texte né avec elle ne serait pas lu (#156)', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { nee?: number; parle?: number }
    new MutationObserver(() => {
      const zone = document.querySelector('[data-testid="annonce"]')
      if (zone) w.nee ??= performance.now()
      if (zone?.textContent) w.parle ??= performance.now()
    }).observe(document, { subtree: true, childList: true, characterData: true })
  })
  await page.goto('./#/morceaux/coucou')
  await expect(page.getByTestId('annonce')).toHaveText('À jouer : Sol')
  expect(await page.evaluate(() => { const w = window as unknown as { nee: number; parle: number }; return w.parle - w.nee })).toBeGreaterThan(300)
})

test('une fausse touche se dit autrement qu’une bonne, et dix d’affilée ne la répètent pas (#156)', async ({ page }) => {
  const { dites } = await ecouterLesAnnonces(page)
  await page.goto('./#/morceaux/coucou')
  await expect.poll(dites).toEqual(['À jouer : Sol'])
  for (let i = 0; i < 10; i++) await touche(page, i % 2 ? 'Do' : 'Fa').click()
  await touche(page, 'Sol').click()
  await expect.poll(dites).toEqual(['À jouer : Sol', 'Pas celle-là. À jouer : Sol', 'À jouer : Mi'])
  // Après une bonne note, la suivante qui est fausse se dit tout de suite.
  await touche(page, 'Do').click()
  await expect.poll(async () => (await dites()).at(-1)).toBe('Pas celle-là. À jouer : Mi')
})

test('rien ne s’annonce pendant « Écouter » ; la note à jouer se redit après (#156)', async ({ page }) => {
  const { dites, oublier } = await ecouterLesAnnonces(page)
  await page.goto('./#/morceaux/coucou')
  await expect.poll(dites).toEqual(['À jouer : Sol'])
  await oublier()
  await page.getByRole('button', { name: 'Écouter' }).click()
  // La démonstration est bien en route, note après note.
  await expect(page.locator('.ronde-faite')).toHaveCount(3, { timeout: 8000 })
  expect(await dites()).toEqual([])
  // Aucune touche n'est « à jouer » pendant ce temps.
  await expect(page.locator('.clavier [aria-current]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Écouter' })).toBeVisible({ timeout: 15_000 })
  await expect.poll(dites).toEqual(['À jouer : Sol'])
  // Un doigt à côté pendant la démonstration : une seule annonce, celle de la fausse note.
  await oublier()
  await page.getByRole('button', { name: 'Écouter' }).click()
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible()
  await touche(page, 'Do').click()
  await expect.poll(dites).toEqual(['Pas celle-là. À jouer : Sol'])
})

test('une seule ligne du morceau : la note à jouer se dit aussi (#156)', async ({ page }) => {
  const { dites } = await ecouterLesAnnonces(page)
  await page.goto('./#/morceaux/frere-jacques/ligne/3')
  await expect(page.getByText(/seulement la ligne 3 sur/)).toBeVisible()
  await expect.poll(dites).toEqual(['À jouer : Mi'])
  await touche(page, 'Mi').click()
  await expect.poll(dites).toEqual(aJouer(['Mi', 'Fa']))
})

test('à la guitare de l’écran : la corde est dite, et la corde à jouer se reconnaît sans la voir (#156)', async ({ page }) => {
  const { dites } = await ecouterLesAnnonces(page)
  await page.goto('./#/morceaux/grosse-voix-petite-voix')
  const cordes = page.getByRole('group', { name: 'Les cordes de la guitare' })
  await expect.poll(dites).toEqual(['À jouer : Mi grave, corde 6'])
  await expect(cordes.locator('[aria-current="true"]')).toHaveAccessibleName('Corde 6, Mi grave, jaune')
  await cordes.getByRole('button', { name: /^Corde 1/ }).click()
  await expect.poll(async () => (await dites()).at(-1)).toBe('Pas celle-là. À jouer : Mi grave, corde 6')
  for (let i = 0; i < 2; i++) await cordes.getByRole('button', { name: /^Corde 6/ }).click()
  await expect.poll(async () => (await dites()).slice(-2)).toEqual(['À jouer : Mi grave, corde 6', 'À jouer : Mi, corde 1'])
  await expect(cordes.locator('[aria-current="true"]')).toHaveCount(1)
  await expect(cordes.locator('[aria-current="true"]')).toHaveAccessibleName('Corde 1, Mi, jaune')
})

test('la touche à jouer le dit elle-même, et passe à la suivante (#156)', async ({ page }) => {
  await page.goto('./#/morceaux/coucou')
  const courante = page.locator('.clavier [aria-current="true"]')
  await expect(courante).toHaveCount(1)
  await expect(courante).toHaveAccessibleName('Sol, bleu')
  await courante.click()
  await expect(courante).toHaveCount(1)
  await expect(courante).toHaveAccessibleName('Mi, jaune')
})

test('au micro : une annonce par bonne note, une pour la fausse, et jamais « j’entends » (#156)', async ({ page }) => {
  const { dites, titres } = await ecouterLesAnnonces(page)
  // Sol, Mi, puis un Fa à la place du Sol, puis la suite.
  const jouees = [67, 64, 65, 67, 64, 67, 67, 64]
  await fauxMicro(page, jouees.map((midi, i) => ({ midi, debut: 1 + i * 1.2, duree: 0.7 })))
  await page.goto('./#/morceaux/coucou')
  await expect.poll(dites).toEqual(['À jouer : Sol'])
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  // Le dessin ne se touche pas, mais il dit quelle touche.
  const dessin = page.getByRole('group', { name: 'La touche à jouer, sur le vrai clavier' })
  await expect(dessin.getByRole('img')).toHaveCount(1)
  await expect(dessin.getByRole('img')).toHaveAccessibleName('Sol, bleu')
  await expect(dessin.getByRole('img')).toHaveAttribute('aria-current', 'true')
  // La ligne « j'entends… » se voit toujours.
  await expect(page.getByTestId('entendu')).toContainText('j’entends Sol')
  await expect(page.getByTestId('bravo')).toBeVisible({ timeout: 20_000 })
  // L'instrument n'est pas appris : une bonne touche d'un jouet faux s'entend « à côté ». La voix ne dit donc pas « Pas celle-là ».
  await expect.poll(dites).toEqual([
    'À jouer : Sol', 'J’écoute. À jouer : Sol', 'À jouer : Mi', 'À jouer : Sol', 'J’entends une autre note. À jouer : Sol', ...aJouer(['Mi', 'Sol', 'Sol', 'Mi']), 'Bravo ! 1 étoile pour ce morceau',
  ])
  // Personne n'a touché l'écran : le focus reste au bouton du micro, et rien ne se dit deux fois quand on arrête l'écoute.
  await expect(page.getByRole('button', { name: 'Revenir à l\'instrument à l\'écran' })).toBeFocused()
  expect(await titres()).toEqual([])
  await page.getByRole('button', { name: 'Revenir à l\'instrument à l\'écran' }).click()
  await expect(page.getByRole('button', { name: 'Jouer sur le vrai clavier' })).toBeVisible()
  expect((await dites()).filter((d) => d.includes('Bravo'))).toHaveLength(1)
})

test('à la vraie guitare : la corde à pincer se dit, et son dessin aussi (#156)', async ({ page }) => {
  await vraieGuitare(page)
  const { dites } = await ecouterLesAnnonces(page)
  await fauxMicro(page, [{ midi: 40, debut: 1.5, duree: 0.7 }, { midi: 40, debut: 2.9, duree: 0.7 }])
  await page.goto('./#/morceaux/grosse-voix-petite-voix')
  await page.getByRole('button', { name: 'Jouer sur la vraie guitare' }).click()
  const manche = page.getByRole('group', { name: 'La corde à pincer, sur la vraie guitare' })
  await expect(manche.getByRole('img')).toHaveAccessibleName('Corde 6, Mi grave, jaune')
  await expect(manche.getByRole('img')).toHaveAccessibleName('Corde 1, Mi, jaune', { timeout: 8000 })
  await expect.poll(async () => (await dites()).slice(-3)).toEqual(['J’écoute. À jouer : Mi grave, corde 6', 'À jouer : Mi grave, corde 6', 'À jouer : Mi, corde 1'])
})

test('clavier appris : quand rien n’avance, l’aide se dit, sans « j’entends » (#156)', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('doremi.clavier', '{"hz":[277.2,307.6,343.2,370,420.1,468.9,520.3]}'))
  const { dites } = await ecouterLesAnnonces(page)
  await fauxMicro(page, [{ midi: 67.2, duree: 6 }])
  await page.goto('./#/morceaux/coucou')
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect(page.getByTestId('refaire-controle')).toBeVisible({ timeout: 12_000 })
  await expect.poll(async () => (await dites()).slice(-2)).toEqual(['J’écoute. À jouer : Sol', 'Rien n’avance ? Refaites le contrôle, ou jouez à l’écran.'])
})

test('au micro, le focus sur « Écouter » qui disparaît : « Bravo ! » se lit par le focus, pas deux fois (#158)', async ({ page }) => {
  const { dites, titres } = await ecouterLesAnnonces(page)
  await fauxMicro(page, [67, 64, 67, 64, 67, 67, 64].map((midi, i) => ({ midi, debut: 1 + i * 1.2, duree: 0.7 })))
  await page.goto('./#/morceaux/coucou')
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await page.getByRole('button', { name: 'Écouter', exact: true }).focus()
  await expect.poll(titres, { timeout: 20_000 }).toEqual(['Bravo !'])
  await page.waitForTimeout(700)
  expect((await dites()).filter((d) => d.includes('Bravo'))).toEqual([])
})

test('clavier appris : la touche à côté est reconnue, « Pas celle-là » se dit au micro', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('doremi.clavier', '{"hz":[277.2,307.6,343.2,370,420.1,468.9,520.3]}'))
  const { dites } = await ecouterLesAnnonces(page)
  await fauxMicro(page, [{ midi: 65.98, debut: 1 }])
  await page.goto('./#/morceaux/coucou')
  await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
  await expect.poll(async () => (await dites()).at(-1), { timeout: 6000 }).toBe('Pas celle-là. À jouer : Sol')
})

for (const [morceau, bouton, phrase] of [
  ['coucou', 'Jouer sur le vrai clavier', 'Rien n’avance ? Contrôlez le clavier : décalé ou jouet, l’application peut l’apprendre.'],
  ['grosse-voix-petite-voix', 'Jouer sur la vraie guitare', 'Rien n’avance ? Vérifiez la guitare, ou dites que c’est un jouet.'],
] as const) test(`${morceau}, instrument non appris : quand rien n’avance, l’aide se dit, une fois`, async ({ page }) => {
  await vraieGuitare(page)
  const { dites } = await ecouterLesAnnonces(page)
  await fauxMicro(page, [])
  await page.goto(`./#/morceaux/${morceau}`)
  await page.getByRole('button', { name: bouton }).click()
  await expect(page.locator('.aide-bloque')).toBeVisible({ timeout: 12_000 })
  await expect.poll(async () => (await dites()).filter((d) => d.startsWith('Rien'))).toEqual([phrase])
  // Le paragraphe naît avec son texte : ce n'est pas lui qui parle.
  await expect(page.locator('.aide-bloque[role], .aide-bloque[aria-live]')).toHaveCount(0)
})

test('Frère Jacques, « ding, daing, dong » : le Sol grave se dit autrement que l’aigu', async ({ page }) => {
  const { dites } = await ecouterLesAnnonces(page)
  await page.goto('./#/morceaux/frere-jacques/ligne/7')
  await expect.poll(dites).toEqual(['À jouer : Do'])
  await touche(page, 'Do').click()
  await touche(page, 'Sol').click()
  await expect.poll(dites).toEqual(aJouer(['Do', 'Sol grave', 'Do']))
})

// —— Les jeux d'oreille (#157) ——

const reponse = (page: Page) => page.getByTestId('reponse')
const commencer = (page: Page) => page.getByRole('button', { name: 'Commencer : écouter' }).click()

test('l’ours et l’oiseau : aucune annonce ne nomme l’animal avant le toucher ; le résultat, si (#157)', async ({ page }) => {
  const { dites, oublier } = await ecouterLesAnnonces(page)
  await page.goto('./#/oreille')
  await commencer(page)
  for (let i = 0; i < 2; i++) {
    // Lisible à la demande, dans « Pour le parent ».
    await expect(reponse(page)).toContainText('La bonne réponse', { timeout: 4000 })
    await page.waitForTimeout(700)
    expect(await dites()).toEqual([])
    const ours = (await reponse(page).innerText()).includes('l’ours')
    const [bon, faux] = ours ? ['l’ours', 'l’oiseau'] : ['l’oiseau', 'l’ours']
    const animal = (nom: string) => page.getByRole('button', { name: new RegExp(`^${nom}`) })
    if (i === 0) {
      await animal(faux!).click()
      await animal(faux!).click()
      await expect.poll(dites).toEqual([`C’était ${bon} : votre enfant le touche et on continue.`])
      await oublier()
    }
    await animal(bon!).click()
    await expect.poll(dites).toEqual([`Oui : c’était ${bon}.`])
    await oublier()
  }
})

test('l’écho : ni « Écoutez : Sol » ni la suite ne s’annoncent ; à qui le tour et le résultat, si (#157)', async ({ page }) => {
  const { dites } = await ecouterLesAnnonces(page)
  await page.goto('./#/oreille/echo')
  await commencer(page)
  await expect(reponse(page)).toContainText('Écoutez : ')
  await expect(page.locator('.jeu-oreille .en-avant')).toHaveCount(1)
  // La touche que l'écran montre ne se signale pas non plus.
  await expect(page.locator('.jeu-oreille .clavier [aria-current]')).toHaveCount(0)
  expect(await dites()).toEqual([])
  await expect(reponse(page)).toContainText('À lui de rejouer', { timeout: 4000 })
  await expect.poll(dites).toEqual(['À lui.'])
  await touche(page, 'Ré').click()
  await expect.poll(dites).toEqual(['À lui.', 'Pas tout à fait : on réécoute.'])
  await expect.poll(dites, { timeout: 6000 }).toEqual(['À lui.', 'Pas tout à fait : on réécoute.', 'À lui.'])
  const note = /(Do|Mi|Sol) \(/.exec(await reponse(page).innerText())![1]!
  await touche(page, note).click()
  await expect.poll(async () => (await dites()).at(-1)).toBe('Oui ! La suite arrive.')
  await expect(reponse(page)).toContainText('À lui de rejouer', { timeout: 8000 })
  for (const dite of await dites()) expect(dite).not.toMatch(/Do|Mi|Sol/)
})

test('le tambour : le rythme ne se dit pas ; à qui le tour et le résultat, si (#157)', async ({ page }) => {
  await page.addInitScript(() => { Math.random = () => 0 })
  const { dites } = await ecouterLesAnnonces(page)
  await page.goto('./#/oreille/tambour')
  await commencer(page)
  await expect(reponse(page)).toContainText('2 coups')
  expect(await dites()).toEqual([])
  await expect.poll(dites, { timeout: 6000 }).toEqual(['À lui.'])
  const taper = (attentes: number[]) =>
    page.getByRole('button', { name: 'Le tambour' }).evaluate(async (e, ms) => {
      for (const m of ms) {
        await new Promise((s) => setTimeout(s, m))
        e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      }
    }, attentes)
  // Un coup de trop, puis un seul coup, puis le bon rythme.
  await taper([0, 300, 300])
  await expect.poll(async () => (await dites()).slice(1), { timeout: 8000 }).toEqual(['Pas tout à fait : on réécoute.', 'À lui.'])
  await taper([0])
  await expect.poll(async () => (await dites()).slice(3), { timeout: 10_000 }).toEqual(['Il s’est arrêté en route : on réécoute.', 'À lui.'])
  await taper([0, 500])
  await expect.poll(async () => (await dites()).slice(5)).toEqual(['Oui ! Le suivant arrive.'])
})

for (const route of ['morceaux/coucou', 'oreille', 'oreille/echo', 'oreille/tambour']) {
  test(`${route} : la voix de l’écran ne se voit pas et n’allonge pas la page`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await page.goto(`./#/${route}`)
    const zone = page.getByTestId('annonce')
    await expect(zone.locator('[aria-live="polite"]')).toHaveCount(2)
    const mesures = () => page.evaluate(() => [document.documentElement.scrollHeight, document.documentElement.scrollWidth])
    const avec = await mesures()
    const boite = (await zone.boundingBox())!
    expect([boite.width, boite.height]).toEqual([1, 1])
    await zone.evaluate((e) => ((e as HTMLElement).style.display = 'none'))
    expect(await mesures()).toEqual(avec)
  })
}
