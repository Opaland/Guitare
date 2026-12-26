import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { frequence } from '../../src/core/notes'
import { enchainer, son, wav } from '../sons'

/** Dossier des sons que Chrome « entend » à la place du micro. */
export const DOSSIER = join(process.cwd(), 'tests/e2e/.sons')

/** Les sons joués dans le faux micro : nom du fichier → échantillons. */
export const SONS: Record<string, () => Float32Array> = {
  // Corde de La (5e) juste.
  'la-juste': () => son({ hz: frequence(45), secondes: 3 }),
  // Corde de La trop grave de 40 centièmes.
  'la-trop-grave': () => son({ hz: frequence(44.6), secondes: 3 }),
  // Corde de Mi aigu montée d'une tierce : danger de casse.
  'mi-aigu-danger': () => son({ hz: frequence(67.5), secondes: 3 }),
  // Le La du piano (440 Hz), juste.
  'piano-la': () => son({ hz: 440, secondes: 3, harmoniques: [1, 0.4, 0.15] }),
  // Un clavier accordé 30 centièmes trop haut qui joue un Do.
  'piano-do-haut': () => son({ hz: frequence(60.3), secondes: 3, harmoniques: [1, 0.4, 0.15] }),
  // Mi, Ré, Do joués l'un après l'autre avec un silence entre chaque.
  'mi-re-do': () =>
    enchainer(
      ...[64, 62, 60].flatMap((m) => [son({ hz: frequence(m), secondes: 0.7, extinction: 0.5 }), new Float32Array(48000 * 0.5)]),
      new Float32Array(48000 * 2),
    ),
}

export default function preparer() {
  mkdirSync(DOSSIER, { recursive: true })
  for (const [nom, fabriquer] of Object.entries(SONS)) writeFileSync(join(DOSSIER, `${nom}.wav`), wav(fabriquer()))
}

/** Options de lancement de Chrome pour qu'il entende ce fichier au micro. */
export function fauxMicro(nom: keyof typeof SONS | string) {
  return {
    executablePath: process.env.CHROME || undefined,
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${join(DOSSIER, `${nom}.wav`)}`],
  }
}
