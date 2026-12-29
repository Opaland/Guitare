import type { Page } from '@playwright/test'
import { instrumentsPrets } from './oreilles'
import { expect, test, vraieGuitare } from './banc'
import { choisirLesGommettes } from './gommettes'

test('les quatre accords magiques, à l’enfant puis au parent, au clavier puis à la guitare', async ({ page }) => {
  await choisirLesGommettes({ page })
  await page.goto('./')
  await page.getByRole('link', { name: /Accords magiques/ }).click()
  const chef = page.getByTestId('chef')
  await expect(chef).toContainText('Do majeur')
  await expect(chef).toContainText('la touche Do (rouge), celle du dessin')

  await page.getByRole('button', { name: 'Sol majeur, bleu' }).click()
  await expect(chef).toContainText('Sol majeur')
  await expect(chef.getByRole('img', { name: 'Sol, bleu' })).toBeVisible()

  await page.getByRole('button', { name: 'Version parent' }).click()
  await expect(chef).toContainText('Trois touches ensemble : Ré, Sol, Si')

  await page.getByRole('button', { name: 'À la guitare' }).click()
  await expect(page.getByRole('img', { name: /^Sol majeur, version parent — corde 6 : case 3, corde 5 : case 2, corde 4 : à vide/ })).toBeVisible()

  await page.getByRole('button', { name: 'Version enfant' }).click()
  await expect(page.getByRole('img', { name: /version enfant — corde 6 : ne pas gratter.*corde 1 : case 3$/ })).toBeVisible()
  await expect(chef).toContainText('Le doigt de l’autre main : il essaie, sinon vous le posez pour lui.')

  await page.getByRole('button', { name: 'Mi mineur, jaune' }).click()
  await expect(chef).toContainText('sans l’autre main')
  await expect(page.getByText('L’accord sans aucun doigt')).toBeVisible()
})

test('la ronde tourne Do → Sol → La mineur, et « Stop » l’arrête', async ({ page }) => {
  await page.goto('./#/accords')
  await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
  const chef = page.getByTestId('chef')
  await expect(chef).toContainText('Do majeur')
  await expect(chef).toContainText('Sol majeur', { timeout: 6000 })
  await expect(chef).toContainText('La mineur', { timeout: 6000 })
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(page.getByRole('button', { name: 'Faire tourner la ronde' })).toBeVisible()
  await page.waitForTimeout(4500)
  await expect(chef).toContainText('La mineur')
})

test('accords : tout tient et tout se touche sur un téléphone de 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('./#/accords')
  const boutons = page.getByRole('group', { name: /quatre accords magiques/ }).getByRole('button')
  await expect(boutons).toHaveCount(5)
  for (let i = 0; i < 5; i++) {
    const b = (await boutons.nth(i).boundingBox())!
    expect(b.width).toBeGreaterThanOrEqual(48)
    expect(b.height).toBeGreaterThanOrEqual(64)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
})

// —— Revue de personas du lot 4 ——

test('sur un petit téléphone (360 × 640), les touches de l’accord sont à l’écran sans faire défiler, et font 48 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/accords')
  const touches = page.getByRole('group', { name: 'Les touches de l\'accord' }).locator('button.blanche')
  await expect(touches).toHaveCount(7)
  for (let i = 0; i < 7; i++) {
    const b = (await touches.nth(i).boundingBox())!
    expect(b.width).toBeGreaterThanOrEqual(48)
    expect(b.y + b.height).toBeLessThanOrEqual(640)
  }
  // Même pendant que la ronde tourne (une ligne de battements en plus).
  await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
  const derniere = (await touches.nth(6).boundingBox())!
  expect(derniere.y + derniere.height).toBeLessThanOrEqual(640)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
})

test('le Fa est dessiné avec son barré : un seul doigt couché sur deux cordes', async ({ page }) => {
  await page.goto('./#/accords/fa/guitare')
  // Deux doigts dont un couché : c'est la main du parent (revue globale, Cl1).
  await expect(page.getByTestId('chef')).toContainText('Les doigts de l’autre main, c’est vous qui les posez.')
  await expect(page.getByText(/c’est vous qui les posez ; sinon, gardez-le pour plus tard/)).toBeVisible()
  await expect(page.getByRole('img', { name: /^Fa majeur, version enfant — .*un seul doigt couché sur les deux cordes de la case 1$/ })).toBeVisible()
  await expect(page.getByText(/reliés par une barre sombre/)).toBeVisible()
})

test('la ronde sonne au diapason du clavier quand la guitare a été accordée dessus', async ({ page }) => {
  await choisirLesGommettes({ page })
  await page.addInitScript(() => {
    localStorage.setItem('doremi.la', '447.7')
    const w = window as unknown as { frequences: number[]; centiemes: number[] }
    w.frequences = []
    w.centiemes = []
    window.addEventListener('doremi:note', (e) => w.frequences.push((e as CustomEvent<{ hz: number }>).detail.hz))
    // Et ce que l'enregistrement reçoit vraiment : sa hauteur de lecture, en centièmes de demi-ton.
    const partir = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...a: [number?]) {
      if ((this.buffer?.duration ?? 0) > 1) w.centiemes.push(this.detune.value + 1200 * Math.log2(this.playbackRate.value))
      return partir.apply(this, a)
    }
  })
  await page.goto('./#/accords')
  await instrumentsPrets(page)
  await page.getByRole('button', { name: 'La mineur, violet' }).click()
  const frequences = await page.evaluate(() => (window as unknown as { frequences: number[] }).frequences)
  // Le La de l'accord sonne à la moitié de 447,7 Hz, pas à la moitié de 440.
  expect(frequences.some((f) => Math.abs(f - 447.7 / 2) < 0.1)).toBe(true)
  expect(frequences.some((f) => Math.abs(f - 220) < 0.1)).toBe(false)
  // 447,7 au lieu de 440 : trente centièmes au-dessus, sur chaque enregistrement lu.
  await expect.poll(() => page.evaluate(() => (window as unknown as { centiemes: number[] }).centiemes.length)).toBeGreaterThan(0)
  for (const c of await page.evaluate(() => (window as unknown as { centiemes: number[] }).centiemes))
    expect(Math.abs(c - 100 * Math.round(c / 100) - 30)).toBeLessThan(1)
})

for (const [largeur, hauteur] of [[360, 640], [360, 740], [390, 844]] as const) for (const police of ['celle du poste', 'DejaVu Sans']) test(`sur un téléphone de ${largeur} × ${hauteur}, police ${police}, l’accord, la touche et la consigne se voient ensemble, ronde comprise (#125)`, async ({ page }) => {
  await page.setViewportSize({ width: largeur, height: hauteur })
  await page.goto('./#/accords')
  const accords = page.getByRole('group', { name: /quatre accords magiques/ }).getByRole('button')
  await expect(accords).toHaveCount(5)
  if (police !== 'celle du poste') await page.addStyleTag({ content: `body { font-family: '${police}', sans-serif !important; }` })
  const ensemble = async (quand: string) => {
    await expect(page.locator('.accord.choisi'), quand).toBeInViewport({ ratio: 1 })
    for (const touche of await page.locator('.clavier .touche.en-avant').all()) await expect(touche, quand).toBeInViewport({ ratio: 1 })
    // La carte entière : la dernière ligne de la consigne comprise.
    await expect(page.getByTestId('chef'), quand).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => window.scrollY), quand).toBe(0)
  }
  for (const version of ['Version enfant', 'Version parent']) {
    await page.getByRole('button', { name: version }).click()
    for (let i = 0; i < 5; i++) {
      await accords.nth(i).click()
      await ensemble(`${version}, accord ${i + 1}`)
      const b = (await accords.nth(i).boundingBox())!
      expect(b.width).toBeGreaterThanOrEqual(48)
      expect(b.height).toBeGreaterThanOrEqual(64)
    }
    expect((await page.getByRole('button', { name: 'Faire tourner la ronde' }).boundingBox())!.height).toBeGreaterThanOrEqual(48)
    await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
    await expect(page.getByRole('button', { name: 'Stop' })).toBeInViewport({ ratio: 1 })
    await ensemble(`${version}, ronde`)
    await page.getByRole('button', { name: 'Stop' }).click()
  }
})

for (const reperes of ['piano', 'gommettes']) test(`à 360 px, le nom de chaque accord tient sur une ligne, dans son bouton (repères : ${reperes})`, async ({ page }) => {
  await page.addInitScript((r) => localStorage.setItem('doremi.reperes', r), reperes)
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/accords')
  await expect(page.locator('.accord')).toHaveCount(5)
  // La police large d'un poste sans police arrondie (celle du job WebKit) : « La m » y débordait de 3 px.
  await page.addStyleTag({ content: "body { font-family: 'DejaVu Sans', sans-serif !important; }" })
  for (const taille of [100, 130, 200]) {
    await page.evaluate((t) => { document.documentElement.style.fontSize = `${t}%` }, taille)
    for (const bouton of await page.locator('.accord').all()) {
      const { nom, lignes, deborde } = await bouton.evaluate((b) => {
        const texte = [...b.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE)
        const r = document.createRange()
        r.setStartBefore(texte[0]!)
        r.setEndAfter(texte.at(-1)!)
        const [t, d] = [r.getBoundingClientRect(), b.getBoundingClientRect()]
        return { nom: b.textContent, lignes: new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size, deborde: Math.max(d.left + b.clientLeft - t.left, t.right - (d.right - b.clientLeft)) }
      })
      expect(lignes, `${nom}, texte à ${taille} %`).toBe(1)
      expect.soft(deborde, `${nom}, texte à ${taille} %`).toBeLessThanOrEqual(0)
    }
  }
})

test('à la guitare, à 360 × 640, la consigne commence à l’écran avec le dessin entier ; l’explication du dessin vient après', async ({ page }) => {
  await vraieGuitare(page)
  await page.setViewportSize({ width: 360, height: 640 })
  for (const id of ['do', 'sol', 'lam', 'fa', 'mim']) {
    await page.goto(`./#/accords/${id}/guitare`)
    await expect(page.locator('.diagramme'), id).toBeInViewport({ ratio: 1 })
    // Pas toute : ses dernières lignes demandent encore de glisser un peu.
    await expect(page.getByTestId('chef'), id).toBeInViewport({ ratio: 0.5 })
    const explication = (await page.getByText('La grosse corde est à gauche.').boundingBox())!
    const chef = (await page.getByTestId('chef').boundingBox())!
    expect(explication.y, id).toBeGreaterThanOrEqual(chef.y + chef.height)
  }
})

// —— Lot 47 ——

for (const [largeur, hauteur] of [[568, 320], [640, 360], [667, 375]] as const) for (const police of ['celle du poste', 'DejaVu Sans']) test(`téléphone couché, ${largeur} × ${hauteur}, police ${police} : chaque touche fait 48 px, « Stop » et les accords restent à l’écran (#140)`, async ({ page }) => {
  await page.setViewportSize({ width: largeur, height: hauteur })
  await page.goto('./#/accords')
  await expect(page.locator('.accord')).toHaveCount(5)
  if (police !== 'celle du poste') await page.addStyleTag({ content: `body { font-family: '${police}', sans-serif !important; }` })
  const touches = page.locator('.clavier button.blanche')
  await expect(touches).toHaveCount(7)
  const verifier = async (quand: string) => {
    for (const cible of [...(await touches.all()), ...(await page.locator('.accord').all())]) {
      const b = (await cible.boundingBox())!
      expect(b.width, quand).toBeGreaterThanOrEqual(48)
      expect(b.height, quand).toBeGreaterThanOrEqual(64)
      await expect(cible, quand).toBeInViewport({ ratio: 1 })
    }
    expect(await page.evaluate(() => [window.scrollY, document.documentElement.scrollWidth - document.documentElement.clientWidth]), quand).toEqual([0, 0])
  }
  await verifier('à l’ouverture')
  await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
  await expect(page.getByRole('button', { name: 'Stop' })).toBeInViewport({ ratio: 1 })
  // L'étoile d'un tour réussi a sa place ici : elle doit se voir aussi.
  await expect(page.getByTestId('rang-de-la-ronde')).toBeInViewport({ ratio: 1 })
  await verifier('ronde lancée')
})

/** Une horloge arrêtée : la ronde n'avance que quand le test le dit, même sur une machine lente. */
async function rondeAuPas(page: Page) {
  await page.clock.install({ time: 0 })
  await page.goto('./#/accords')
  await expect(page.locator('.accord')).toHaveCount(5)
  await page.clock.pauseAt(600_000)
  return {
    toucher: (nom: string) => page.getByRole('group', { name: 'Les touches de l\'accord' }).getByRole('button', { name: new RegExp(`^${nom},`) }).click(),
    lancer: () => page.getByRole('button', { name: 'Faire tourner la ronde' }).click(),
    avancer: (ms: number) => page.clock.runFor(ms),
    fetee: page.locator('.touche.fetee'),
    etoiles: page.getByTestId('etoiles-ronde'),
  }
}
const UN_ACCORD = 4 * 850

test('pendant la ronde, la bonne touche fait sauter son rond ; une autre ne montre rien ; ronde arrêtée, rien (#141)', async ({ page }) => {
  const { toucher, lancer, avancer, fetee } = await rondeAuPas(page)
  // Ronde arrêtée : la touche sonne, sans plus.
  await toucher('Do')
  await expect(fetee).toHaveCount(0)

  await lancer()
  const accords = page.locator('.page')
  const avant = await accords.evaluate((p) => p.outerHTML)
  await toucher('Mi')
  expect(await accords.evaluate((p) => p.outerHTML), 'une autre touche ne change rien à l’écran').toBe(avant)

  await toucher('Do')
  await expect(fetee).toHaveCount(1)
  await expect(fetee).toHaveAccessibleName(/^Do,/)
  // Une forme et un mouvement, pas seulement une couleur (Noé).
  await expect(fetee.locator('.eclat')).toBeVisible()
  expect(await fetee.locator('.gommette').evaluate((g) => getComputedStyle(g).animationName)).toBe('rond-saute')
  // Le signe s'en va, et revient à la touche suivante.
  await avancer(1000)
  await expect(fetee).toHaveCount(0)
  await toucher('Do')
  await expect(fetee).toHaveCount(1)
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(fetee).toHaveCount(0)
  // Stop, puis Do : plus de ronde, plus de fête.
  await toucher('Do')
  await expect(fetee).toHaveCount(0)
})

test('ronde : la touche retouchée pendant le signe refait sauter son rond, et le signe repart pour toute sa durée (#141)', async ({ page }) => {
  const { toucher, lancer, avancer, fetee } = await rondeAuPas(page)
  await lancer()
  await toucher('Do')
  const rond = fetee.locator('.gommette')
  await rond.evaluate((r) => r.setAttribute('data-premier', ''))
  await avancer(600)
  await toucher('Do')
  // Un rond neuf : son saut repart du début.
  await expect(rond).toHaveCount(1)
  expect(await rond.getAttribute('data-premier')).toBeNull()
  // 1 200 ms après le premier toucher, 600 après le second : le signe est encore là.
  await avancer(600)
  await expect(fetee).toHaveCount(1)
  await avancer(400)
  await expect(fetee).toHaveCount(0)
})

test('ronde : le rond de la bonne touche monte vraiment, plus haut que le doigt (#141)', async ({ page }) => {
  const { toucher, lancer, fetee } = await rondeAuPas(page)
  // Le saut arrêté à un instant choisi : rien ne dépend de la vitesse de la machine.
  const figer = (ms: number) => page.addStyleTag({ content: `.touche.fetee .gommette { animation-play-state: paused !important; animation-delay: -${ms}ms !important; }` })
  await figer(0)
  await lancer()
  await toucher('Do')
  const milieu = async () => { const b = (await fetee.locator('.gommette').boundingBox())!; return b.y + b.height / 2 }
  const pose = await milieu()
  await figer(210)
  expect(pose - (await milieu())).toBeGreaterThan(40)
})

for (const [largeur, hauteur] of [[320, 568], [360, 640], [568, 320], [640, 360], [667, 375]] as const) for (const police of ['celle du poste', 'DejaVu Sans']) test(`les étoiles de la ronde tiennent à ${largeur} × ${hauteur}, police ${police}, sans pousser les touches (#141)`, async ({ page }) => {
  await page.setViewportSize({ width: largeur, height: hauteur })
  const { toucher, lancer, avancer, etoiles } = await rondeAuPas(page)
  if (police !== 'celle du poste') await page.addStyleTag({ content: `body { font-family: '${police}', sans-serif !important; }` })
  await lancer()
  const haut = async () => (await page.locator('.clavier').boundingBox())!.y
  const avant = await haut()
  for (let tour = 1; tour <= 11; tour++) {
    for (const nom of ['Do', 'Sol', 'La', 'Fa']) {
      await toucher(nom)
      await avancer(UN_ACCORD)
    }
    await expect(etoiles).toHaveAccessibleName(`${tour} étoile${tour > 1 ? 's' : ''}`)
    expect(await haut(), `${tour} étoiles`).toBe(avant)
    for (const signe of await etoiles.locator('.pluie, strong').all()) await expect(signe, `${tour} étoiles`).toBeInViewport({ ratio: 1 })
    // Ni sous le dessin, ni coupées par le bord de la carte.
    const [rangee, carte] = [(await etoiles.boundingBox())!, (await page.locator('section[aria-labelledby="t-ronde"]').boundingBox())!]
    expect(rangee.x, `${tour} étoiles`).toBeGreaterThanOrEqual(carte.x)
    expect(rangee.x + rangee.width, `${tour} étoiles`).toBeLessThanOrEqual(carte.x + carte.width)
    expect(rangee.y + rangee.height, `${tour} étoiles`).toBeLessThanOrEqual(carte.y + carte.height)
  }
})

test('ronde : une étoile quand les quatre touches ont été trouvées, même un peu en retard ; lancée de nouveau, elle repart de zéro (#141)', async ({ page }) => {
  const { toucher, lancer, avancer, fetee, etoiles } = await rondeAuPas(page)
  await lancer()
  const hauteur = async () => (await page.locator('.clavier').boundingBox())!.y
  const avant = await hauteur()
  // Le Do, touché juste après le passage au Sol : il compte encore.
  await avancer(UN_ACCORD + 300)
  await expect(page.getByTestId('chef')).toContainText('Sol majeur')
  await toucher('Do')
  await expect(fetee).toHaveAccessibleName(/^Do,/)
  await toucher('Sol')
  await avancer(UN_ACCORD)
  await toucher('La')
  await expect(etoiles).toHaveCount(0)
  await avancer(UN_ACCORD)
  await toucher('Fa')
  await expect(etoiles).toHaveAccessibleName('1 étoile')
  await expect(etoiles).toBeInViewport({ ratio: 1 })
  // L'étoile arrive sans pousser les touches sous le doigt.
  expect(await hauteur()).toBe(avant)
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(etoiles).toHaveCount(0)
  await lancer()
  await expect(etoiles).toHaveCount(0)
})

test('ronde, animations réduites : la bonne touche se voit quand même, sans bouger (#141)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const { toucher, lancer, fetee } = await rondeAuPas(page)
  await lancer()
  await toucher('Do')
  await expect(fetee.locator('.eclat')).toBeVisible()
  for (const partie of ['.eclat', '.gommette']) expect(await fetee.locator(partie).evaluate((g) => getComputedStyle(g).animationName), partie).toBe('none')
})

const DEUX_DEMI_TONS_TROP_HAUT = [293.66, 329.63, 369.99, 392, 440, 493.88, 554.37]
const JUSTE = [261.63, 293.66, 329.63, 349.23, 392, 440, 493.88]
const avecClavier = (page: Page, hz: number[]) => page.addInitScript((h) => localStorage.setItem('doremi.clavier', JSON.stringify({ hz: h })), hz)

for (const police of ['celle du poste', 'DejaVu Sans']) test(`clavier appris qui s’écarte des notes justes : le parent est prévenu, la consigne reste à l’écran, police ${police} (#139)`, async ({ page }) => {
  await avecClavier(page, DEUX_DEMI_TONS_TROP_HAUT)
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#/accords')
  const avis = page.getByTestId('clavier-decale')
  await expect(avis).toHaveText('sur l’écran : votre clavier ne sonne pas comme la ronde.')
  if (police !== 'celle du poste') await page.addStyleTag({ content: `body { font-family: '${police}', sans-serif !important; }` })
  // Sans glisser, pour chaque accord, ronde comprise.
  for (const version of ['Version enfant', 'Version parent']) {
    await page.getByRole('button', { name: version }).click()
    for (const accord of await page.locator('.accord').all()) {
      await accord.click()
      await expect(avis, version).toBeInViewport({ ratio: 1 })
    }
    await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
    await expect(page.getByRole('button', { name: 'Stop' })).toBeInViewport({ ratio: 1 })
    await expect(avis, `${version}, ronde`).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    await page.getByRole('button', { name: 'Stop' }).click()
  }
  // À la guitare-jouet, on n'envoie pas vers ce clavier-là.
  await page.getByRole('button', { name: 'À la guitare' }).click()
  await expect(page.getByTestId('guitare-jouet')).toContainText('prenez le clavier de l’écran')
  // La consigne de la guitare ne parle pas de ce clavier.
  await expect(avis).toHaveCount(0)
})

test('clavier décalé : la consigne de l’enfant se lit en entier (#139)', async ({ page }) => {
  await choisirLesGommettes({ page })
  await avecClavier(page, DEUX_DEMI_TONS_TROP_HAUT)
  await page.goto('./#/accords')
  await expect(page.getByTestId('chef').locator('p').last()).toHaveText('L\'enfant touche le Do (rouge) sur l’écran : votre clavier ne sonne pas comme la ronde.')
})

test('clavier appris au même diapason que l’écran : rien à dire, même loin de 440 (#139)', async ({ page }) => {
  await avecClavier(page, JUSTE.map((hz) => (hz * 450) / 440))
  await page.goto('./#/accords')
  await expect(page.getByTestId('clavier-decale')).toHaveCount(1)
  await page.evaluate(() => localStorage.setItem('doremi.la', '450'))
  await page.reload()
  await expect(page.getByTestId('chef')).toBeVisible()
  await expect(page.getByTestId('clavier-decale')).toHaveCount(0)
})

test('clavier appris juste, ou pas de clavier appris : rien à dire (#139)', async ({ page }) => {
  await page.goto('./#/accords')
  await expect(page.getByTestId('chef')).toBeVisible()
  await expect(page.getByTestId('clavier-decale')).toHaveCount(0)
  await avecClavier(page, JUSTE)
  await page.reload()
  await expect(page.getByTestId('chef')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('doremi.clavier'))).not.toBeNull()
  await expect(page.getByTestId('clavier-decale')).toHaveCount(0)
})
