import { MORCEAUX, notesDe } from '../../src/core/morceaux'
import { expect, test } from './banc'
import { fauxMicro } from './faux-micro'

/** Lot 69 : neuf airs de plus au piano, jusqu'au Fa aigu. */
const HAUTS = MORCEAUX.filter((m) => m.instrument === 'clavier' && notesDe(m).some((n) => n.midi > 69 || n.midi === 59))

test('« Douce nuit » : l’écran ajoute les touches du Si au Fa aigu, et le parent lit leurs dessins', async ({ page }) => {
  await page.goto('./#/morceaux/douce-nuit')
  const seconde = page.locator('.rangees > .clavier').last()
  await expect(seconde.getByRole('button')).toHaveCount(5)
  await expect(seconde.getByRole('button').first()).toHaveAccessibleName(/^Si, /)
  await expect(seconde.getByRole('button').last()).toHaveAccessibleName(/^Fa, gris/)
  await expect(page.getByRole('region', { name: 'Pour le parent' })).toContainText('Sur la seconde rangée de l’écran : Si, bleu clair ; Do, rose ; Ré, lapin violet ; Mi, rond violet ; Fa, gris.')
})

test('« Sur le pont d’Avignon » : son Si est sous le Do, la touche d’à côté le joue aussi', async ({ page }) => {
  await page.goto('./#/morceaux/sur-le-pont-davignon/ligne/3')
  await expect(page.locator('.touche.en-avant')).toHaveAccessibleName(/^Si, /)
  await page.locator('.touche.en-avant').click()
  await expect(page.locator('.ronde-faite')).toHaveCount(1)
})

test('le clavier ne change pas d’une ligne à l’autre : la première ligne du pont, sans Si, a déjà ses deux rangées', async ({ page }) => {
  await page.goto('./#/morceaux/sur-le-pont-davignon/ligne/1')
  await expect(page.locator('.rangees > .clavier')).toHaveCount(2)
})

test('dix-sept lignes : les dix-sept étoiles tiennent dans l’écran du plus petit téléphone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./#/morceaux/il-etait-un-petit-navire')
  const etoiles = page.locator('.lignes-faites svg')
  await expect(etoiles).toHaveCount(17)
  for (const e of [etoiles.first(), etoiles.last()]) await expect(e).toBeInViewport({ ratio: 1 })
})

for (const portee of [false, true]) for (const [largeur, hauteur] of [[360, 640], [320, 568]] as const) {
  test(`deux rangées au micro, ${largeur} × ${hauteur}${portee ? ', sur la portée' : ''} : la note, sa touche et ce qu’on entend restent à l’écran`, async ({ page }) => {
    test.slow()
    await page.setViewportSize({ width: largeur, height: hauteur })
    if (portee) await page.addInitScript(() => localStorage.setItem('doremi.portee', 'oui'))
    await fauxMicro(page, [])
    expect(HAUTS.map((m) => m.id)).toContain('douce-nuit')
    for (const m of HAUTS) {
      await page.goto('about:blank')
      await page.goto(`./#/morceaux/${m.id}`)
      await page.getByRole('button', { name: 'Jouer sur le vrai clavier' }).click()
      for (const quoi of [page.getByTestId('entendu'), page.locator('.ronde-active'), page.locator('.touche.en-avant')]) await expect(quoi, m.id).toBeInViewport({ ratio: 1 })
      // Le rond et son nom tiennent dans la touche.
      const depasse = await page.locator('.touche.en-avant').evaluate((t) => t.querySelector('.gommette')!.getBoundingClientRect().bottom - t.getBoundingClientRect().bottom)
      expect(depasse, m.id).toBeLessThanOrEqual(0)
    }
  })
}
