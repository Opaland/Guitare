/**
 * Les vrais instruments enregistrés : une note sur trois demi-tons environ, les
 * autres se déduisent de la voisine. Origine et licence : `public/sons/LICENCE.md`.
 */
export const DOSSIERS = { corde: 'guitare', clavier: 'piano' } as const

export const ENREGISTREMENTS = {
  corde: ['E2', 'Gs2', 'A2', 'B2', 'D3', 'E3', 'Fs3', 'G3', 'A3', 'B3', 'Cs4', 'Ds4', 'E4', 'Fs4', 'Gs4', 'A4', 'B4', 'E5'],
  clavier: ['C2', 'Ds2', 'Fs2', 'A2', 'C3', 'Ds3', 'Fs3', 'A3', 'C4', 'Ds4', 'Fs4', 'A4', 'C5', 'Ds5', 'Fs5', 'A5', 'C6'],
} as const

const RANGS: Record<string, number> = { C: 0, Cs: 1, D: 2, Ds: 3, E: 4, F: 5, Fs: 6, G: 7, Gs: 8, A: 9, As: 10, B: 11 }

/** « Ds3 » → 51. */
export function midiDeLEnregistrement(nom: string): number {
  const [, note, octave] = /^([A-G]s?)(\d)$/.exec(nom)!
  return 12 * (Number(octave) + 1) + RANGS[note!]!
}
