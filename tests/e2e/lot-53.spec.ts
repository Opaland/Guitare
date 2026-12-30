import type { Page } from '@playwright/test'
import { expect, test, vraieGuitare } from './banc'
import { fauxMicro } from './faux-micro'
import { ecouterLesAnnonces } from './lecteur'

/** Lot 53 : accords, ronde et petits écrans. */

/** Taille du texte et police posées avant le premier dessin, comme le réglage du téléphone. */
async function ouvrir(page: Page, route: string, largeur: number, hauteur: number, taille = 100, police = '') {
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

const POLICES = ['', 'DejaVu Sans']

for (const police of POLICES) for (const [largeur, hauteur] of [[568, 320], [640, 360], [844, 390]] as const) for (const taille of [100, 150, 200]) {
  test(`téléphone couché, ${largeur} × ${hauteur} à ${taille} %${police && `, ${police}`} : le nom de chaque accord tient sur une ligne, dans son bouton`, async ({ page }) => {
    await ouvrir(page, 'accords', largeur, hauteur, taille, police)
    await expect(page.locator('.accord')).toHaveCount(5)
    for (const bouton of await page.locator('.accord').all()) {
      const { nom, lignes, deborde } = await bouton.evaluate((b) => {
        const texte = [...b.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE)
        const r = document.createRange()
        r.setStartBefore(texte[0]!)
        r.setEndAfter(texte.at(-1)!)
        const [t, d] = [r.getBoundingClientRect(), b.getBoundingClientRect()]
        return { nom: b.textContent, lignes: new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size, deborde: Math.max(d.left + b.clientLeft - t.left, t.right - (d.right - b.clientLeft)) }
      })
      expect.soft(lignes, nom!).toBe(1)
      expect.soft(deborde, nom!).toBeLessThanOrEqual(0)
      const boite = (await bouton.boundingBox())!
      expect(boite.width, nom!).toBeGreaterThanOrEqual(48)
      expect(boite.height, nom!).toBeGreaterThanOrEqual(64)
    }
    // Le bouton qui lance la ronde, puis « Stop », à l'écran sans glisser.
    const lancer = page.getByRole('button', { name: 'Faire tourner la ronde' })
    await expect(lancer).toBeInViewport({ ratio: 0.9 })
    await lancer.click()
    await expect(page.getByRole('button', { name: 'Stop' })).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => [window.scrollY, document.documentElement.scrollWidth - document.documentElement.clientWidth])).toEqual([0, 0])
  })
}

// La consigne entière, avec l'accord et le premier geste. Au-delà (guitare à 130 % sur 360 × 640), elle ne tient pas toute.
for (const police of POLICES) for (const [largeur, hauteur, taille, instrument, part] of [
  [360, 640, 100, 'guitare', 1],
  [390, 844, 130, 'guitare', 1],
  [360, 568, 100, 'guitare', 1],
  [360, 640, 130, 'guitare', 0.85],
  [360, 640, 130, 'clavier', 1],
  [390, 844, 130, 'clavier', 1],
  [360, 568, 100, 'clavier', 1],
  [320, 568, 100, 'clavier', 1],
] as const) {
  test(`${largeur} × ${hauteur} à ${taille} %${police && `, ${police}`}, ${instrument} : l’accord, le dessin et ${part === 1 ? 'toute la consigne' : 'presque toute la consigne'} sans glisser, ronde comprise`, async ({ page }) => {
    await vraieGuitare(page)
    await page.addInitScript(() => localStorage.setItem('doremi.reperes', 'piano'))
    await ouvrir(page, instrument === 'guitare' ? 'accords/do/guitare' : 'accords', largeur, hauteur, taille, police)
    const ensemble = async (quand: string) => {
      await expect(page.locator('.accord.choisi'), quand).toBeInViewport({ ratio: 1 })
      await expect(page.locator(instrument === 'guitare' ? '.diagramme' : '.clavier'), quand).toBeInViewport({ ratio: 1 })
      await expect(page.getByTestId('chef'), quand).toBeInViewport({ ratio: part })
      expect(await page.evaluate(() => window.scrollY), quand).toBe(0)
    }
    for (const accord of await page.locator('.accord').all()) {
      await accord.click()
      await ensemble((await accord.textContent())!)
    }
    await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
    await expect(page.getByRole('button', { name: 'Stop' })).toBeInViewport({ ratio: 1 })
    await ensemble('ronde')
  })
}

test('à 360 × 640, les choix restent avant le dessin quand tout tient ; changer d’instrument ne les déplace pas', async ({ page }) => {
  await vraieGuitare(page)
  await ouvrir(page, 'accords', 360, 640)
  const guitare = page.getByRole('button', { name: 'À la guitare' })
  const avant = (await guitare.boundingBox())!.y
  expect(avant).toBeLessThan((await page.locator('.clavier').boundingBox())!.y)
  await guitare.click()
  await expect(page.locator('.diagramme')).toBeVisible()
  expect((await guitare.boundingBox())!.y).toBe(avant)
})

test('texte à 200 % : le dessin et la consigne passent devant les choix dès l’ouverture, et la ronde n’y change rien', async ({ page }) => {
  await ouvrir(page, 'accords', 360, 640, 200)
  const ordre = () => page.locator('.page > .choix, .page > .clavier-large, .page > .chef').evaluateAll((l) => l.map((e) => e.className.split(' ').pop()))
  expect(await ordre()).toEqual(['clavier-large', 'chef', 'choix'])
  const lancer = page.getByRole('button', { name: 'Faire tourner la ronde' })
  await lancer.click()
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(lancer).toBeVisible()
  expect(await ordre()).toEqual(['clavier-large', 'chef', 'choix'])
})

test('guitare-jouet : la consigne vient avant l’avis sur le jouet', async ({ page }) => {
  await ouvrir(page, 'accords/do/guitare', 360, 640)
  const chef = (await page.getByTestId('chef').boundingBox())!
  expect((await page.getByTestId('guitare-jouet').boundingBox())!.y).toBeGreaterThanOrEqual(chef.y + chef.height)
  await expect(page.getByTestId('chef')).toBeInViewport({ ratio: 1 })
})

test('« Pourquoi magiques ? » reste plié et ne promet rien sur d’autres chansons (règle 10)', async ({ page }) => {
  await page.goto('./#/accords')
  const bloc = page.locator('details', { hasText: 'Pourquoi « magiques » ?' })
  await expect(bloc).not.toHaveAttribute('open')
  await bloc.locator('summary').click()
  await expect(bloc).toContainText('Do, Sol, La mineur, Fa')
  await expect(page.locator('main')).not.toContainText(/centaines|chansons/)
})

/** Une horloge arrêtée ; et ce que l'écran fait sonner. */
async function rondeAuPas(page: Page) {
  await page.clock.install({ time: 0 })
  await page.addInitScript(() => {
    const w = window as unknown as { sons: number[]; contextes: AudioContext[] }
    w.sons = []
    w.contextes = []
    window.addEventListener('doremi:note', (e) => w.sons.push((e as CustomEvent<{ hz: number }>).detail.hz))
    const Vrai = window.AudioContext
    window.AudioContext = class extends Vrai { constructor(o?: AudioContextOptions) { super(o); w.contextes.push(this) } }
  })
  await page.goto('./#/accords')
  await expect(page.locator('.accord')).toHaveCount(5)
  await page.clock.pauseAt(600_000)
  return {
    toucher: (nom: string) => page.getByRole('group', { name: 'Les touches de l\'accord' }).getByRole('button', { name: new RegExp(`^${nom},`) }).click(),
    lancer: () => page.getByRole('button', { name: 'Faire tourner la ronde' }).click(),
    sons: () => page.evaluate(() => (window as unknown as { sons: number[] }).sons.splice(0)),
    audio: () => page.evaluate(() => (window as unknown as { contextes: AudioContext[] }).contextes.map((c) => c.state)),
    etoile: page.locator('.etoile-gagnee'),
  }
}
const UN_ACCORD = 4 * 850

for (const [largeur, hauteur] of [[360, 640], [640, 360]] as const) for (const mouvement of ['no-preference', 'reduce'] as const) {
  test(`ronde, ${largeur} × ${hauteur}${mouvement === 'reduce' ? ', animations réduites' : ''} : l’étoile gagnée arrive en grand sur la touche, avec un son, sans cacher un rond ni retarder l’accord`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await page.emulateMedia({ reducedMotion: mouvement })
    const { toucher, lancer, sons, etoile } = await rondeAuPas(page)
    await lancer()
    for (const nom of ['Do', 'Sol', 'La']) {
      await sons()
      await toucher(nom)
      // Une bonne touche sans étoile : sa note, rien de plus.
      expect(await sons(), nom).toHaveLength(1)
      await expect(etoile).toHaveCount(0)
      await page.clock.runFor(UN_ACCORD)
    }
    await sons()
    await toucher('Fa')
    await expect(etoile).toBeVisible()
    // La note du Fa, puis Do, Fa, La une octave plus haut : les notes de l'accord qui sonne.
    expect((await sons()).map((hz) => Math.round(hz))).toEqual([349, 523, 698, 880])
    if (mouvement === 'reduce') expect(await etoile.evaluate((e) => getComputedStyle(e).animationName)).toBe('none')
    // Le saut fini, pour la mesurer à sa taille.
    await page.addStyleTag({ content: '.etoile-gagnee, .gommette { animation: none !important }' })
    const e = (await etoile.boundingBox())!
    const touche = (await page.locator('.touche.fetee').boundingBox())!
    expect(e.width).toBeGreaterThanOrEqual(64)
    expect(Math.abs(e.x + e.width / 2 - (touche.x + touche.width / 2))).toBeLessThan(2)
    expect(e.y).toBeGreaterThanOrEqual(touche.y)
    for (const rond of await page.locator('.clavier .gommette').all()) expect((await rond.boundingBox())!.y).toBeGreaterThanOrEqual(e.y + e.height)
    await expect(etoile).toBeInViewport({ ratio: 1 })
    // Le doigt la traverse, et l'accord suivant vient à son heure.
    expect(await etoile.evaluate((x) => getComputedStyle(x).pointerEvents)).toBe('none')
    await page.clock.runFor(UN_ACCORD - 100)
    await expect(etoile).toHaveCount(0)
    await expect(page.getByTestId('chef')).toContainText('Fa majeur')
    await page.clock.runFor(100)
    await expect(page.getByTestId('chef')).toContainText('Do majeur')
  })
}

test('ronde : sans un geste pendant cinq minutes, elle s’arrête, le dit, et rend le son ; un geste la prolonge (règle 5)', async ({ page }) => {
  const { lancer, audio, sons } = await rondeAuPas(page)
  const stop = page.getByRole('button', { name: 'Stop' })
  const mot = page.getByTestId('arretee-seule')
  await lancer()
  await page.clock.runFor(4 * 60_000)
  await expect(stop).toBeVisible()
  // N'importe où sur l'écran : quelqu'un est là.
  await page.getByRole('heading', { level: 1 }).click()
  await page.clock.runFor(4.9 * 60_000)
  await expect(stop).toBeVisible()
  await expect(mot).toHaveCount(0)
  expect(await audio()).toContain('running')
  // Cinq minutes, et le temps de finir son tour.
  await page.clock.runFor(0.1 * 60_000 + 4 * UN_ACCORD)
  await expect(stop).toHaveCount(0)
  await expect(mot).toBeInViewport({ ratio: 1 })
  await expect(mot).toContainText('Personne n’a touché l’écran depuis 5 minutes : la ronde s’est arrêtée.')
  // Horloge simulée : le synthé peut croire son contexte figé et le fermer (lot 54). En pause ou fermé, il est rendu.
  await expect.poll(async () => (await audio()).filter((e) => e !== 'suspended' && e !== 'closed')).toEqual([])
  await sons()
  await page.clock.runFor(60_000)
  expect(await sons()).toEqual([])
  // Elle repart, et le mot s'en va.
  await lancer()
  await expect(stop).toBeVisible()
  await expect(mot).toHaveCount(0)
  expect((await sons()).length).toBeGreaterThan(0)
  await expect.poll(audio).toContain('running')
})

test('ronde : personne depuis cinq minutes, elle finit pourtant son tour, jusqu’au bout du dernier accord', async ({ page }) => {
  const { lancer } = await rondeAuPas(page)
  const stop = page.getByRole('button', { name: 'Stop' })
  await lancer()
  // Le vingt-troisième tour commence avant les cinq minutes et finit après 312,8 s.
  await page.clock.runFor(23 * 4 * UN_ACCORD - 100)
  await expect(stop).toBeVisible()
  await expect(page.getByTestId('chef')).toContainText('Fa majeur')
  await page.clock.runFor(200)
  await expect(stop).toHaveCount(0)
})

for (const [qui, geste] of [
  // Ce qu'envoie un lecteur d'écran : un clic, sans doigt ni touche.
  ['au lecteur d’écran', (page: Page) => page.locator('.clavier button').first().evaluate((b: HTMLElement) => b.click())],
  ['au clavier de l’ordinateur', (page: Page) => page.keyboard.press('Tab')],
] as const) {
  test(`ronde : un geste ${qui} la prolonge aussi (règle 5)`, async ({ page }) => {
    const { lancer } = await rondeAuPas(page)
    await lancer()
    await page.clock.runFor(4 * 60_000)
    await geste(page)
    await page.clock.runFor(4.5 * 60_000)
    await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible()
    await page.clock.runFor(60_000)
    await expect(page.getByRole('button', { name: 'Stop' })).toHaveCount(0)
  })
}

for (const police of POLICES) for (const [largeur, hauteur, taille] of [[360, 640, 100], [360, 640, 200], [412, 915, 100], [640, 360, 100], [568, 320, 100], [1280, 800, 100]] as const) {
  test(`ronde arrêtée seule, ${largeur} × ${hauteur} à ${taille} %${police && `, ${police}`} : le mot arrive, le clavier ne bouge pas sous le doigt`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    const { lancer } = await rondeAuPas(page)
    await page.addStyleTag({ content: `html { font-size: ${taille}% !important } ${police && `body { font-family: '${police}' !important }`}` })
    await lancer()
    const clavier = () => page.locator('.clavier').evaluate((c) => [c.getBoundingClientRect().top, c.getBoundingClientRect().left, c.getBoundingClientRect().height].map(Math.round))
    const avant = await clavier()
    await page.clock.runFor(5 * 60_000 + 4 * UN_ACCORD)
    const mot = page.getByTestId('arretee-seule')
    await expect(mot).toBeVisible()
    // Au pixel d'arrondi près.
    for (const [i, cote] of (await clavier()).entries()) expect(Math.abs(cote - avant[i]!)).toBeLessThanOrEqual(1)
    // En très gros texte, il commence sous le clavier et finit plus bas.
    if (taille === 100) await expect(mot).toBeInViewport({ ratio: 1 })
  })
}

test('ronde : gagnée tard, l’étoile finit avant l’accord suivant ; trop tard, elle se tait', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { fins: number[] }
    w.fins = []
    window.addEventListener('doremi:note', (e) => { const { dans, secondes } = (e as CustomEvent<{ dans: number; secondes: number }>).detail; w.fins.push(dans + secondes) })
  })
  const { toucher, lancer } = await rondeAuPas(page)
  const fins = () => page.evaluate(() => (window as unknown as { fins: number[] }).fins.splice(0))
  for (const [reste, notes] of [[1000, 3], [700, 3], [300, 0]] as const) {
    await lancer()
    for (const nom of ['Do', 'Sol', 'La']) {
      await toucher(nom)
      await page.clock.runFor(UN_ACCORD)
    }
    await page.clock.runFor(UN_ACCORD - reste)
    await fins()
    await toucher('Fa')
    await expect(page.locator('.etoile-gagnee')).toBeVisible()
    const [, ...etoile] = await fins()
    expect(etoile, `${reste} ms`).toHaveLength(notes)
    // Le temps de s'éteindre compris.
    for (const fin of etoile) expect(fin + 0.15).toBeLessThan(reste / 1000)
    await page.getByRole('button', { name: 'Stop' }).click()
  }
})

test('repères gommettes : l’étoile gagnée porte des rayons, le signe du Fa n’en a pas', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('doremi.reperes', 'gommettes'))
  const { toucher, lancer, etoile } = await rondeAuPas(page)
  await lancer()
  for (const nom of ['Do', 'Sol', 'La']) {
    await toucher(nom)
    await page.clock.runFor(UN_ACCORD)
  }
  await toucher('Fa')
  await expect(etoile.locator('.rayons line')).toHaveCount(5)
  // Dans la place de l'étoile : ils ne couvrent ni les noires voisines, ni un rond.
  const [e, r] = [await etoile.evaluate((x) => (x as HTMLElement).offsetWidth), await etoile.locator('.rayons').evaluate((x) => x.clientWidth)]
  expect(r).toBe(e)
})

for (const [largeur, hauteur] of [[568, 320], [640, 360]] as const) {
  test(`contrôle couché, ${largeur} × ${hauteur} : le bord qui bat laisse du blanc au milieu de la touche`, async ({ page }) => {
    await fauxMicro(page, [])
    await ouvrir(page, 'piano/controle', largeur, hauteur)
    await page.getByRole('button', { name: 'Écouter le clavier' }).click()
    const touche = page.locator('.clavier .touche.en-avant')
    await expect(touche).toBeVisible()
    // Au plus fort du battement, une demi-seconde après son début.
    const { bord, largeurDuBlanc } = await touche.evaluate((t) => {
      const a = t.getAnimations()[0]!
      a.pause()
      a.currentTime = 500
      const px = [...getComputedStyle(t).boxShadow.matchAll(/([\d.]+)px/g)].map((m) => Number(m[1]))
      return { bord: Math.max(...px), largeurDuBlanc: t.clientWidth }
    })
    expect(bord).toBeGreaterThan(3)
    expect(2 * bord).toBeLessThanOrEqual(largeurDuBlanc * 0.7)
  })
}

for (const police of POLICES) for (const [largeur, hauteur, taille] of [[360, 640, 130], [640, 360, 100]] as const) {
  test(`essai en famille, ${largeur} × ${hauteur} à ${taille} %${police && `, ${police}`} : la corde à pincer et l’alerte de la corde mesurée se voient ensemble (règle 4)`, async ({ page }) => {
    await fauxMicro(page, [{ midi: 43, debut: 0.5, duree: 1.7 }])
    await ouvrir(page, 'parents/essai', largeur, hauteur, taille, police)
    await page.getByRole('button', { name: 'Mesurer les cordes' }).click()
    const alerte = page.getByTestId('cordes-mesurees').getByRole('alert')
    await expect(alerte).toContainText('ne la tendez plus', { timeout: 10_000 })
    await expect(alerte).toBeInViewport({ ratio: 1 })
    await expect(page.getByTestId('corde-demandee')).toBeInViewport({ ratio: 1 })
    await expect(page.getByTestId('etat-mesure')).toBeInViewport({ ratio: 1 })
  })
}

for (const police of POLICES) for (const [largeur, hauteur] of [[640, 360], [844, 390]] as const) {
  test(`contrôle, téléphone couché, ${largeur} × ${hauteur}${police && `, ${police}`} : le doute, son bouton, la consigne et la touche demandée se voient ensemble`, async ({ page }) => {
    await fauxMicro(page, [{ midi: 60, debut: 0.3, duree: 1 }, { midi: 62, debut: 1.9, duree: 1 }, { midi: 69, debut: 3.5 }])
    await ouvrir(page, 'piano/controle', largeur, hauteur, 100, police)
    await page.getByRole('button', { name: 'Écouter le clavier' }).click()
    const oui = page.getByRole('button', { name: 'Oui, c\'est bien cette touche' })
    await expect(oui).toBeVisible({ timeout: 15_000 })
    for (const vu of [oui, page.getByText(/J'entends un/), page.getByTestId('consigne').locator('.consigne'), page.locator('.clavier .touche.en-avant')]) await expect(vu).toBeInViewport({ ratio: 1 })
    // Des ronds, pas des ovales.
    for (const rond of await page.locator('.clavier .gommette').all()) {
      const b = (await rond.boundingBox())!
      expect(Math.abs(b.width - b.height)).toBeLessThan(1)
    }
  })

  test(`clavier non appris, ${largeur} × ${hauteur}${police && `, ${police}`} : « Contrôlez le clavier » arrive sans sortir la note ni la touche, puis la page revient`, async ({ page }) => {
    // Rien pendant dix secondes, puis la note attendue (Sol).
    await fauxMicro(page, [{ midi: 67, debut: 11, duree: 0.8 }])
    await ouvrir(page, 'morceaux/coucou', largeur, hauteur, 100, police)
    await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
    const aide = page.getByTestId('vers-controle')
    await expect(aide).toBeVisible({ timeout: 12_000 })
    await expect(aide).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.ronde-active')).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.clavier .touche.en-avant')).toBeInViewport({ ratio: 1 })
    await expect(aide).toHaveCount(0, { timeout: 8_000 })
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  })
}

test('la ronde dit la note à jouer en deux mots, et l’étoile sans avaler la note suivante (Inès, Claire)', async ({ page }) => {
  const { dites } = await ecouterLesAnnonces(page)
  await page.clock.install({ time: 0 })
  await page.goto('./#/accords')
  await expect(page.locator('.accord')).toHaveCount(5)
  await page.clock.pauseAt(600_000)
  const toucher = (nom: string) => page.getByRole('group', { name: 'Les touches de l\'accord' }).getByRole('button', { name: new RegExp(`^${nom},`) }).click()
  const UN_ACCORD = 4 * 850
  await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
  await expect.poll(dites).toEqual(['À jouer : Do'])
  await toucher('Do')
  for (const nom of ['Sol', 'La']) {
    await page.clock.runFor(UN_ACCORD)
    await expect.poll(async () => (await dites()).at(-1)).toBe(`À jouer : ${nom}`)
    await toucher(nom)
  }
  // Le texte visible ne change pas.
  await expect(page.getByTestId('chef')).toContainText('L\'enfant appuie sur la touche La')
  await page.clock.runFor(UN_ACCORD)
  await expect.poll(async () => (await dites()).at(-1)).toBe('À jouer : Fa')
  // L'étoile juste avant que l'accord change : les deux se disent, chacune dans sa zone.
  await page.clock.runFor(UN_ACCORD - 100)
  await toucher('Fa')
  await expect.poll(async () => (await dites()).at(-1)).toBe('Étoile !')
  await page.clock.runFor(150)
  await expect.poll(dites).toEqual(['À jouer : Do', 'À jouer : Sol', 'À jouer : La', 'À jouer : Fa', 'Étoile !', 'À jouer : Do'])
  await expect(page.locator('[aria-live="polite"]', { hasText: 'Étoile !' })).toHaveCount(1)
  // Arrêtée, la consigne entière s'annonce de nouveau quand on choisit un accord.
  await page.getByRole('button', { name: 'Stop' }).click()
  await page.getByRole('button', { name: /^Fa majeur/ }).click()
  await expect.poll(async () => (await dites()).at(-1)).toContain('L\'enfant appuie sur la touche Fa')
  // Arrêtée d'elle-même, elle le dit une fois.
  await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
  await page.clock.runFor(5 * 60_000 + 4 * UN_ACCORD)
  await expect(page.getByTestId('arretee-seule')).toBeVisible()
  await expect.poll(async () => (await dites()).filter((d) => d.includes('arrêtée'))).toEqual(['La ronde s’est arrêtée.'])
})
