/**
 * Les notes : noms français, fréquences, couleurs des gommettes.
 *
 * Numéros MIDI : 60 = Do du milieu du piano, 69 = La du diapason (440 Hz).
 * Octaves à la française : le La à 440 Hz s'écrit « La 3 » (La4 pour les
 * anglophones) ; le Do du milieu est « Do 3 ».
 */

export const LA_REFERENCE = 440

export const NOMS = ['Do', 'Do♯', 'Ré', 'Ré♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'] as const
export type NomDeNote = (typeof NOMS)[number]

/** Rang dans la gamme (0 = Do … 11 = Si), quelle que soit l'octave. */
export function rang(midi: number): number {
  return ((Math.round(midi) % 12) + 12) % 12
}

export function nom(midi: number): NomDeNote {
  return NOMS[rang(midi)]!
}

/** Octave à la française : Do 3 = Do du milieu (MIDI 60). */
export function octave(midi: number): number {
  return Math.floor(Math.round(midi) / 12) - 2
}

export function nomComplet(midi: number): string {
  return `${nom(midi)} ${octave(midi)}`
}

export function estTouchNoire(midi: number): boolean {
  return nom(midi).endsWith('♯')
}

export function frequence(midi: number, la = LA_REFERENCE): number {
  return la * 2 ** ((midi - 69) / 12)
}

/** Numéro MIDI fractionnaire d'une fréquence (69,5 = un quart de ton au-dessus du La). */
export function midiDe(hz: number, la = LA_REFERENCE): number {
  return 69 + 12 * Math.log2(hz / la)
}

/** Écart en centièmes de demi-ton entre une fréquence et une note visée. */
export function ecartEnCents(hz: number, midiVise: number, la = LA_REFERENCE): number {
  return 100 * (midiDe(hz, la) - midiVise)
}

export interface NoteEntendue {
  midi: number
  nom: NomDeNote
  octave: number
  /** Écart à la note juste la plus proche, entre −50 et +50. */
  cents: number
  hz: number
}

export function noteLaPlusProche(hz: number, la = LA_REFERENCE): NoteEntendue {
  const exact = midiDe(hz, la)
  const midi = Math.round(exact)
  return { midi, nom: nom(midi), octave: octave(midi), cents: 100 * (exact - midi), hz }
}

/**
 * Une couleur par note, la même sur les gommettes, à l'écran et sur le manche.
 * Les sept couleurs d'un paquet de gommettes ordinaire, dans l'ordre de
 * l'arc-en-ciel : l'enfant qui ne lit pas suit la couleur.
 */
export interface Couleur {
  nom: string
  fond: string
  /** Couleur du texte posé dessus (contraste AA mesuré par un test). */
  texte: string
}

const SOMBRE = '#2b2140'
const CLAIR = '#ffffff'

export const COULEURS: Readonly<Record<'Do' | 'Ré' | 'Mi' | 'Fa' | 'Sol' | 'La' | 'Si', Couleur>> = {
  Do: { nom: 'rouge', fond: '#d32f2f', texte: CLAIR },
  Ré: { nom: 'orange', fond: '#fb8c00', texte: SOMBRE },
  Mi: { nom: 'jaune', fond: '#fdd835', texte: SOMBRE },
  Fa: { nom: 'vert', fond: '#2e7d32', texte: CLAIR },
  Sol: { nom: 'bleu', fond: '#1565c0', texte: CLAIR },
  La: { nom: 'violet', fond: '#7b1fa2', texte: CLAIR },
  Si: { nom: 'rose', fond: '#f48fb1', texte: SOMBRE },
}

const GRIS: Couleur = { nom: 'gris', fond: '#6b6478', texte: CLAIR }

/** La couleur d'une note ; les touches noires n'ont pas de gommette. */
export function couleur(midi: number): Couleur {
  const n = nom(midi)
  return n in COULEURS ? COULEURS[n as keyof typeof COULEURS] : GRIS
}
