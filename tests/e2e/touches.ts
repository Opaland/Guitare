import { expect, type Page } from '@playwright/test'
import { NOTES_BLANCHES, noteLaPlusProche, frequence } from '../../src/core/notes'
import { jouer } from './faux-micro'

/** Les sept touches blanches d'un clavier juste, de Do à Si. */
export const SEPT_TOUCHES = [60, 62, 64, 65, 67, 69, 71]

/** Les mêmes sur un clavier décalé d'autant de demi-tons. */
export const decalees = (ecart: number) => SEPT_TOUCHES.map((m) => m + ecart)

/**
 * Au contrôle du clavier, micro ouvert (`fauxMicro(page, [])`) : appuie sur chaque touche quand l'écran la demande,
 * et la tient jusqu'à la suivante. Une touche qui sonne une autre note est confirmée, comme le ferait le parent.
 * Après la dernière, c'est au test de dire ce qu'il attend. Qu'une seconde suffise (« tenez-le une seconde ») est
 * tenu à part, par le parcours « en cas de doute » de `lot-35.spec.ts`, dont le premier Do dure une seconde.
 */
export async function appuyerSurLesTouches(page: Page, midis: readonly number[] = SEPT_TOUCHES): Promise<void> {
  for (const [i, midi] of midis.entries()) {
    const nom = NOTES_BLANCHES[i]!
    await expect(page.getByTestId('consigne')).toContainText(`Appuyez sur le ${nom} et`, { timeout: 15_000 })
    await jouer(page, { midi })
    if (noteLaPlusProche(frequence(midi)).nom !== nom) await page.getByRole('button', { name: 'Oui, c\'est bien cette touche' }).click()
  }
}
