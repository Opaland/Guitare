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

/**
 * Un enregistrement manque (hors ligne, effacé) : jusqu'où sa voisine peut le remplacer, en demi-tons (#176).
 * Trois : c'est ce que demande un seul trou au piano, enregistré tous les trois demi-tons ; la lecture va 19 % plus
 * vite ou plus lentement, et le timbre tient. Quatre voudrait dire deux trous côte à côte : la note simple, juste elle aussi.
 */
export const ECART_ACCEPTABLE = 3

const TOUTES = { corde: ENREGISTREMENTS.corde.map(midiDeLEnregistrement), clavier: ENREGISTREMENTS.clavier.map(midiDeLEnregistrement) }
const ecart = (midi: number, enregistrees: readonly number[]) => Math.min(...enregistrees.map((m) => Math.abs(m - midi)))

/**
 * La note peut-elle se jouer avec ces enregistrements-là ? Au-delà du dernier (l'oiseau du jeu d'oreille, huit
 * demi-tons au-dessus de la guitare), rien ne manque : il se transpose, sinon l'enfant répondrait au timbre.
 */
export const jouable = (midi: number, enregistrees: readonly number[], instrument: keyof typeof TOUTES) =>
  ecart(midi, enregistrees) <= Math.max(ECART_ACCEPTABLE, ecart(midi, TOUTES[instrument]))

/** Jusqu'à ce niveau, le son passe tel quel : une note seule (0,35 au plus) n'y touche jamais. */
export const SEUIL_DU_LIMITEUR = 0.6
/** Le niveau que rien ne dépasse ; à 1, l'enceinte sature. */
export const PLAFOND = 0.95
/** Le plus fort que la courbe distingue : au-delà, le plafond. */
export const ENTREE_MAXIMALE = 4

/**
 * La courbe qui arrondit ce qui dépasserait (#176) : dix notes simples ensemble montaient à 1,44.
 * Une courbe plutôt qu'un compresseur : elle n'ajoute aucun retard et ne change pas le volume d'une note seule.
 */
export function courbeDuLimiteur(points = 8193): Float32Array<ArrayBuffer> {
  const marge = PLAFOND - SEUIL_DU_LIMITEUR
  return Float32Array.from({ length: points }, (_, i) => {
    const x = ((2 * i) / (points - 1) - 1) * ENTREE_MAXIMALE
    const fort = Math.abs(x) - SEUIL_DU_LIMITEUR
    return fort <= 0 ? x : Math.sign(x) * (SEUIL_DU_LIMITEUR + marge * Math.tanh(fort / marge))
  })
}
