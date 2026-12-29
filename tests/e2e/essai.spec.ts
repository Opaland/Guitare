import type { Page } from '@playwright/test'
import { deplier, expect, test } from './banc'
import { fauxMicro } from './faux-micro'
import { choisirLesGommettes } from './gommettes'

const rendu = (page: Page) => page.getByTestId('compte-rendu')
const mesurees = (page: Page) => page.getByTestId('cordes-mesurees').getByRole('listitem')
const microRendu = (page: Page) => expect.poll(() => page.evaluate(() => (window as unknown as { fauxFlux: MediaStream }).fauxFlux.getTracks().every((t) => t.readyState === 'ended'))).toBe(true)

test('essai en famille : six cordes mesurées sans rien tendre, micro rendu, compte rendu gardé, et effacé en deux gestes', async ({ page }) => {
  test.slow()
  // Une guitare-jouet : la grosse corde est quatre demi-tons trop bas, la cinquième s'éteint très vite.
  const cordes = [36, 45, 50, 55, 59, 64]
  await fauxMicro(page, cordes.map((midi, i) => ({ midi, debut: 0.4 + i * 2.4, duree: i === 1 ? 0.35 : 1.7 })))
  await page.goto('./#/parents')
  await deplier(page, 'essai')
  await page.getByRole('link', { name: 'Faire l\'essai' }).click()
  await expect(page.getByText('Ne tournez aucune mécanique.')).toBeVisible()
  await page.getByRole('button', { name: 'Mesurer les cordes' }).click()
  await expect(page.getByTestId('corde-demandee')).toContainText('corde 6')
  await expect(page.getByTestId('etat-mesure')).toContainText('laissez-la sonner')
  await expect(mesurees(page)).toHaveCount(1, { timeout: 8000 })
  await expect(mesurees(page)).toHaveCount(6, { timeout: 25_000 })
  await expect(rendu(page)).toContainText('Do 1, 4 demi-tons plus bas que sa note')
  await expect(rendu(page)).toContainText(/Corde 5 .*La 1, à sa note .*son très bref/)
  await expect(rendu(page)).toContainText(/Corde 1 \(la plus fine\) : 3(29|30),\d Hz, Mi 3, à sa note/)
  await expect(rendu(page)).not.toContainText('pas mesurée')
  // Les six cordes faites, le micro est rendu (règle 5).
  await microRendu(page)
  await page.getByRole('button', { name: 'Moins de 5 minutes' }).click()
  await expect(page.getByRole('button', { name: 'Moins de 5 minutes' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByLabel(/Longueur d’une corde/).fill('48')
  // Fermer et revenir : rien n'est perdu.
  await page.reload()
  await expect(rendu(page)).toContainText('Durée d’une séance : Moins de 5 minutes')
  await expect(rendu(page)).toContainText('Longueur de corde : 48 cm')
  await expect(rendu(page)).toContainText('Do 1')
  await page.getByRole('button', { name: 'Recommencer l\'essai' }).click()
  await expect(rendu(page)).toContainText('Do 1')
  await page.getByRole('button', { name: 'Oui, tout effacer' }).click()
  await expect(rendu(page)).not.toContainText('Do 1')
  expect(await page.evaluate(() => localStorage.getItem('doremi.essai'))).toBeNull()
})

test('essai en famille : une corde muette se passe, une voix se confirme, une corde se refait', async ({ page }) => {
  test.slow()
  // Un La du milieu, comme une voix, puis la vraie cinquième corde.
  await fauxMicro(page, [{ midi: 57, debut: 2.5, duree: 1.7 }, { midi: 45, debut: 8, duree: 1.7 }])
  await page.goto('./#/parents/essai')
  await page.getByRole('button', { name: 'Mesurer les cordes' }).click()
  await page.getByRole('button', { name: 'Rien ne se passe : passer' }).click()
  await expect(rendu(page)).toContainText('Corde 6 (la plus grosse) : rien entendu')
  await expect(page.getByText('Était-ce bien la corde 5')).toBeVisible({ timeout: 10_000 })
  await expect(mesurees(page)).toHaveCount(1)
  await page.getByRole('button', { name: 'Non, je recommence' }).click()
  await expect(rendu(page)).toContainText('La 1, à sa note', { timeout: 10_000 })
  await page.getByRole('button', { name: 'Refaire la corde 5' }).click()
  await expect(page.getByTestId('corde-demandee')).toContainText('corde 5')
})

test('essai en famille : le contrôle du piano arrive tout seul dans le compte rendu, et on revient à l’essai', async ({ page }) => {
  await choisirLesGommettes({ page })
  test.slow()
  await fauxMicro(page, [60, 62, 64, 65, 67, 69, 71].map((midi, i) => ({ midi, debut: 0.5 + i * 1.3, duree: 0.9 })))
  await page.goto('./#/parents/essai')
  await expect(rendu(page)).toContainText('Contrôle : pas fait')
  await page.getByRole('link', { name: 'Contrôler le clavier' }).click()
  await page.getByRole('button', { name: 'Écouter le clavier' }).click()
  await expect(page.getByTestId('bilan')).toBeVisible({ timeout: 25_000 })
  await page.getByRole('link', { name: 'Revenir à l\'essai' }).click()
  await expect(rendu(page)).toContainText('Contrôle : Votre clavier est juste')
  await expect(rendu(page)).toContainText(/La : 4(39|40),\d Hz/)
  // Par les couleurs aussi, même si la page se recharge en route ; jamais les deux retours à la fois.
  await page.getByRole('link', { name: 'Donner ses couleurs' }).click()
  await page.reload()
  await expect(page.getByRole('link', { name: 'Revenir à la séance' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Revenir à l\'essai' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'L\'essai en famille' })).toBeVisible()
  // Revenu, on n'est plus « en essai » : les autres écrans ne le proposent pas pour toujours.
  await page.goto('./#/piano')
  await expect(page.getByRole('link', { name: 'Revenir à l\'essai' })).toHaveCount(0)
})

test('essai en famille : un micro refusé est noté, et le compte rendu copié est celui qu’on lit', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t: string) => ((window as unknown as { copie: string }).copie = t, Promise.resolve()) } })
    MediaDevices.prototype.getUserMedia = () => Promise.reject(new DOMException('non', 'NotAllowedError'))
  })
  await page.goto('./#/parents/essai')
  await page.getByRole('button', { name: 'Mesurer les cordes' }).click()
  await expect(rendu(page)).toContainText('Micro : Le micro est refusé')
  await page.getByRole('button', { name: 'Copier le compte rendu' }).click()
  await expect(page.getByText('Copié.')).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { copie: string }).copie)).toBe(await rendu(page).textContent())
})

test('essai en famille : effacé sans recharger, il ne revient pas, le contrôle du piano non plus (relecture du lot 18)', async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() => localStorage.setItem('doremi.controle', '[262,294,330,349,392,440,494]'))
  await page.goto('./#/parents/essai')
  await expect(rendu(page)).toContainText('Contrôle : Votre clavier est')
  await page.getByRole('button', { name: 'Moins de 5 minutes' }).click()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('doremi.essai'))).toContain('Moins')
  await page.getByRole('button', { name: 'Recommencer l\'essai' }).click()
  await page.getByRole('button', { name: 'Oui, tout effacer' }).click()
  await expect(rendu(page)).toContainText('Contrôle : pas fait')
  await page.reload()
  await expect(rendu(page)).toContainText('Durée d’une séance : pas répondu')
  await expect(rendu(page)).toContainText('Contrôle : pas fait')
})

test('essai en famille : micro coupé en pleine corde, rien n’est noté à la reprise (relecture du lot 18)', async ({ page }) => {
  await fauxMicro(page, [{ midi: 40, debut: 0.8, duree: 0.9 }])
  await page.goto('./#/parents/essai')
  await page.getByRole('button', { name: 'Mesurer les cordes' }).click()
  await expect(page.getByTestId('etat-mesure')).toContainText('laissez-la sonner')
  await page.getByRole('button', { name: 'Arrêter l\'écoute' }).click()
  // Le faux micro rejoue sa partition à chaque ouverture : on regarde le silence du début.
  await page.getByRole('button', { name: 'Mesurer les cordes' }).click()
  await page.waitForTimeout(600)
  await expect(page.getByTestId('cordes-mesurees')).toHaveCount(0)
  await expect(page.getByTestId('corde-demandee')).toContainText('corde 6')
})

test('essai en famille : « Oui, c’était elle » garde la mesure, même loin de sa note', async ({ page }) => {
  await fauxMicro(page, [{ midi: 57, debut: 0.8, duree: 1.7 }])
  await page.goto('./#/parents/essai')
  await page.getByRole('button', { name: 'Mesurer les cordes' }).click()
  await page.getByRole('button', { name: 'Oui, c\'était elle' }).click({ timeout: 10_000 })
  await expect(rendu(page)).toContainText('Corde 6 (la plus grosse) : 220,0 Hz')
  await expect(page.getByTestId('corde-demandee')).toContainText('corde 5')
})

test('essai en famille : navigateur qui refuse de garder, c’est écrit ; micro qui remarche, la panne s’efface', async ({ page }) => {
  await fauxMicro(page, [])
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('plein', 'QuotaExceededError') }
    const vrai = MediaDevices.prototype.getUserMedia
    let essais = 0
    MediaDevices.prototype.getUserMedia = function (c) {
      return ++essais === 1 ? Promise.reject(new DOMException('non', 'NotAllowedError')) : vrai.call(this, c)
    }
  })
  await page.goto('./#/parents/essai')
  await page.getByRole('button', { name: 'Mesurer les cordes' }).click()
  await expect(rendu(page)).toContainText('Micro : Le micro est refusé')
  await expect(page.getByText('refuse de garder l\'essai')).toBeVisible()
  await page.getByRole('button', { name: 'Réessayer' }).click()
  await expect(page.getByTestId('corde-demandee')).toBeVisible()
  await expect(rendu(page)).not.toContainText('Le micro est refusé')
})

test('essai en famille : mesurée, la corde sonne encore : l’écran demande de la faire taire avant la suivante', async ({ page }) => {
  // Un son long : guetté pendant la fin d'une corde ordinaire (0,4 s), cet état échappait à une machine lente.
  await fauxMicro(page, [{ midi: 40, debut: 0.4, duree: 15 }])
  await page.goto('./#/parents/essai')
  await page.getByRole('button', { name: 'Mesurer les cordes' }).click()
  await expect(mesurees(page)).toHaveCount(1, { timeout: 12_000 })
  await expect(page.getByTestId('etat-mesure')).toContainText('faire taire')
  // Et la corde suivante n'est pas notée avec ce son-là.
  await page.waitForTimeout(1500)
  await expect(mesurees(page)).toHaveCount(1)
})

test('essai en famille : « passer » ne bouge pas sous le doigt quand la phrase d’état change (CI du lot 22)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await fauxMicro(page, [{ midi: 40, debut: 1.5, duree: 1.7 }])
  await page.goto('./#/parents/essai')
  // Relevé à chaque image : les phrases passent vite.
  await page.evaluate(() => {
    const vu: [string, number][] = []
    Object.assign(window, { vu })
    const relever = () => {
      const phrase = document.querySelector('[data-testid="etat-mesure"]')
      const bouton = [...document.querySelectorAll('button')].find((b) => b.textContent!.includes('passer'))
      // Depuis le haut de la carte : la liste des cordes mesurées, au-dessus, grandit à bon droit.
      if (phrase && bouton && !document.querySelector('[data-testid="cordes-mesurees"]')) vu.push([phrase.textContent!, Math.round(bouton.getBoundingClientRect().top + window.scrollY)])
      requestAnimationFrame(relever)
    }
    relever()
  })
  await page.getByRole('button', { name: 'Mesurer les cordes' }).click()
  await expect(page.getByTestId('cordes-mesurees')).toBeVisible({ timeout: 10_000 })
  const vu = await page.evaluate(() => (window as unknown as { vu: [string, number][] }).vu)
  expect(new Set(vu.map(([phrase]) => phrase)).size).toBeGreaterThanOrEqual(2)
  expect([...new Set(vu.map(([, haut]) => haut))]).toHaveLength(1)
})
