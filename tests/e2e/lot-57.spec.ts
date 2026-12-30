import type { Page } from '@playwright/test'
import { detecterHauteur } from '../../src/core/hauteur'
import { PLAGE_CLAVIER } from '../../src/core/instruments'
import { ecartEnCents } from '../../src/core/notes'
import { SEUIL_DU_LIMITEUR } from '../../src/core/sons'
import { expect, test } from './banc'
import { instrumentsPrets } from './oreilles'

/** Lot 57 : un son manquant ne prive que ses notes, et plusieurs notes ensemble ne saturent pas (#176). */

// Le travailleur demande les sons de son côté, sans passer par les pannes posées ici.
test.use({ serviceWorkers: 'block' })

/**
 * L'application joue sur un contexte hors écran, dont on tient l'horloge : tout ce qu'elle envoie à l'enceinte
 * se calcule d'un coup, et son niveau le plus haut se lit au lieu de s'écouter.
 */
async function horsEcran(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { rendu: OfflineAudioContext; heure: number; simples: number }
    w.heure = 0
    w.simples = 0
    window.AudioContext = class extends OfflineAudioContext {
      constructor() {
        super(2, 48000 * 16, 48000)
        w.rendu = this
      }
      // Jamais « en marche » : une horloge tenue à la main ne doit pas passer pour figée.
      override get state() { return 'suspended' as const }
      override get currentTime() { return w.heure }
      override async resume() {}
      override async suspend() {}
      async close() {}
    } as unknown as typeof AudioContext
    const partir = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (this: OscillatorNode, quand?: number) {
      w.simples++
      return partir.call(this, quand)
    }
  })
  return {
    avancer: (s: number) => page.evaluate((s) => void ((window as unknown as { heure: number }).heure += s), s),
    simples: () => page.evaluate(() => (window as unknown as { simples: number }).simples),
    /** Le niveau le plus haut de tout ce qui a été joué, l'instant du premier son, et un extrait à chaque moment demandé (secondes). */
    ecouter: (moments: number[] = []) => page.evaluate(async (moments) => {
      const son = await (window as unknown as { rendu: OfflineAudioContext }).rendu.startRendering()
      let max = 0
      for (let v = 0; v < son.numberOfChannels; v++) for (const x of son.getChannelData(v)) max = Math.max(max, Math.abs(x))
      const gauche = son.getChannelData(0)
      return { max, debut: gauche.findIndex((x) => x !== 0) / 48000, extraits: moments.map((m) => Array.from(gauche.subarray(m * 48000, m * 48000 + 8192))) }
    }, moments),
  }
}
const touches = (page: Page) => page.getByRole('group', { name: "Le clavier à l'écran" }).getByRole('button')

for (const [manquent, simple] of [[['C4'], null], [['C4', 'Ds4'], 1]] as const) {
  test(`sans ${manquent.join(' ni ')} au piano, La à 445 : ${simple === null ? 'la voisine le remplace' : 'seul le Ré passe en note simple'}, et tout reste juste`, async ({ page }) => {
    await page.route('**/sons/**', (r) => (manquent.some((n) => r.request().url().endsWith(`/piano/${n}.mp3`)) ? r.abort() : r.continue()))
    const rendu = await horsEcran(page)
    await page.addInitScript(() => localStorage.setItem('doremi.la', '445.0'))
    await page.goto('./#/jouer')
    await page.locator('h1').first().click()
    await expect(page.locator('html')).toHaveAttribute('data-sons', 'en-partie')
    const DO_A_SI = [60, 62, 64, 65, 67, 69, 71]
    for (const i of DO_A_SI.keys()) {
      const avant = await rendu.simples()
      await touches(page).nth(i).click()
      expect((await rendu.simples()) - avant, `touche ${i}`).toBe(i === simple ? 1 : 0)
      await rendu.avancer(2)
    }
    const { extraits } = await rendu.ecouter(DO_A_SI.map((_, i) => 2 * i + 0.22))
    for (const [i, midi] of DO_A_SI.entries()) {
      const h = detecterHauteur(Float32Array.from(extraits[i]!), 48000, PLAGE_CLAVIER)
      expect(h, `touche ${i}`).not.toBeNull()
      expect(Math.abs(ecartEnCents(h!.hz, midi, 445)), `touche ${i}`).toBeLessThan(12)
    }
  })
}

// Les enregistrements restent loin du plafond, avec ou sans ce qui protège l'enceinte ; ce sont les notes simples, plus fortes, qui le mettent à l'épreuve.
for (const sons of ['les enregistrements', 'les notes simples'] as const) {
  const ouvrir = async (page: Page, ecran: string) => {
    if (sons === 'les notes simples') await page.route('**/sons/**', (r) => r.abort())
    const rendu = await horsEcran(page)
    // Le piano de la famille : onze touches au jeu libre.
    await page.addInitScript(() => localStorage.setItem('doremi.reperes', 'piano'))
    await page.goto(ecran)
    if (sons === 'les enregistrements') await instrumentsPrets(page)
    return rendu
  }

  test(`une note seule, ${sons} : ni retard, ni volume changé par ce qui protège l’enceinte`, async ({ page }) => {
    const rendu = await ouvrir(page, './#/jouer')
    await touches(page).first().click()
    const { max, debut } = await rendu.ecouter()
    expect(max).toBeLessThan(SEUIL_DU_LIMITEUR)
    // Mesurés sans rien sur le chemin : 0,35 et 0,149 ; un compresseur ramène l'enregistrement à 0,128.
    const [bas, haut] = sons === 'les enregistrements' ? [0.14, 0.16] : [0.33, 0.36]
    expect(max).toBeGreaterThan(bas)
    expect(max).toBeLessThan(haut)
    // La note part 20 ms après le toucher ; un compresseur la retiendrait 6 ms de plus.
    expect(debut).toBeGreaterThan(0.0199)
    // WebKit décode l'enregistrement avec 3,6 ms de silence devant.
    expect(debut).toBeLessThan(sons === 'les enregistrements' ? 0.025 : 0.0205)
  })

  for (const son of ['piano', 'guitare']) test(`dix doigts, trois fois de suite, au jeu libre (${son}), ${sons} : jamais au niveau maximal`, async ({ page }) => {
    const rendu = await ouvrir(page, './#/jouer')
    await page.getByRole('button', { name: `Son de ${son}` }).click()
    for (let fois = 0; fois < 3; fois++) {
      for (let i = 0; i < 10; i++) await touches(page).nth(i).click()
      await rendu.avancer(0.2)
    }
    const { max } = await rendu.ecouter()
    expect(max).toBeGreaterThan(0.5)
    expect(max).toBeLessThan(1)
  })

  test(`les six cordes de Mi mineur, ${sons} : jamais au niveau maximal`, async ({ page }) => {
    const rendu = await ouvrir(page, './#/accords')
    await page.getByRole('button', { name: 'À la guitare' }).click()
    await page.evaluate(() => {
      const w = window as unknown as { notes: number }
      w.notes = 0
      window.addEventListener('doremi:note', () => w.notes++)
    })
    await page.getByRole('button', { name: /^Mi mineur/ }).click()
    expect(await page.evaluate(() => (window as unknown as { notes: number }).notes)).toBe(6)
    const { max } = await rendu.ecouter()
    expect(max).toBeGreaterThan(0.1)
    expect(max).toBeLessThan(1)
  })

  test(`la ronde et son étoile, ${sons} : jamais au niveau maximal`, async ({ page }) => {
    await page.clock.install({ time: 0 })
    const rendu = await ouvrir(page, './#/accords')
    await page.clock.pauseAt(60_000)
    await page.getByRole('button', { name: 'Faire tourner la ronde' }).click()
    for (const [i, note] of ['Do', 'Sol', 'La', 'Fa'].entries()) {
      if (i) {
        await page.clock.runFor(3400)
        await rendu.avancer(3.4)
      }
      await page.getByRole('group', { name: 'Les touches de l\'accord' }).getByRole('button', { name: new RegExp(`^${note},`) }).click()
    }
    await expect(page.getByTestId('etoiles-ronde')).toHaveAccessibleName('1 étoile')
    const { max } = await rendu.ecouter()
    expect(max).toBeGreaterThan(0.1)
    expect(max).toBeLessThan(1)
  })
}

test('un son revient : redemandé seul, une fois, trente secondes plus tard, et la note retrouve son enregistrement', async ({ page }) => {
  let panne = true
  const demandes: string[] = []
  await page.route('**/sons/**', (r) => {
    demandes.push(r.request().url().split('/sons/')[1]!)
    return panne && /piano\/(C4|Ds4)/.test(r.request().url()) ? r.abort() : r.continue()
  })
  await page.clock.install({ time: 0 })
  const rendu = await horsEcran(page)
  await page.goto('./#/jouer')
  await page.locator('h1').first().click()
  await expect(page.locator('html')).toHaveAttribute('data-sons', 'en-partie')
  demandes.length = 0
  const re = touches(page).nth(1)
  for (let i = 0; i < 5; i++) await re.click()
  expect(await rendu.simples()).toBe(5)
  expect(demandes).toEqual([])
  panne = false
  await page.clock.fastForward(31_000)
  await re.click()
  await expect(page.locator('html')).toHaveAttribute('data-sons', 'prets')
  expect(demandes.sort()).toEqual(['piano/C4.mp3', 'piano/Ds4.mp3'])
  const avant = await rendu.simples()
  await re.click()
  expect(await rendu.simples()).toBe(avant)
})
