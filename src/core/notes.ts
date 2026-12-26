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

/**
 * Un signe par note, en plus de la couleur : un garçon sur douze confond des
 * couleurs que nous utilisons par paires (rouge et vert, bleu et violet).
 * Sept formes qu'un enfant de 4 ans nomme et qu'un parent dessine au feutre
 * sur une gommette. Le même signe partout : partition, clavier, cordes.
 */
export interface Signe {
  nom: string
  /** Tracé dans un carré de 24 × 24. */
  trace: string
}

export const SIGNES: Readonly<Record<keyof typeof COULEURS, Signe>> = {
  Do: { nom: 'rond', trace: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17z' },
  Ré: { nom: 'triangle', trace: 'M12 3.5L21.5 20h-19z' },
  Mi: { nom: 'carré', trace: 'M4.5 4.5h15v15h-15z' },
  Fa: { nom: 'étoile', trace: 'M12 2.5l2.9 6.2 6.6.8-4.9 4.6 1.3 6.6L12 17.4l-5.9 3.3 1.3-6.6L2.5 9.5l6.6-.8z' },
  Sol: { nom: 'cœur', trace: 'M12 21C5 15.5 2.5 12 2.5 8.5a5 5 0 0 1 9.5-2.2A5 5 0 0 1 21.5 8.5C21.5 12 19 15.5 12 21z' },
  La: { nom: 'lune', trace: 'M15.5 3a9.5 9.5 0 1 0 5.5 15.5A8 8 0 0 1 15.5 3z' },
  Si: { nom: 'croix', trace: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z' },
}

/** Le signe d'une note ; les touches noires n'en ont pas. */
export function signe(midi: number): Signe | null {
  const n = nom(midi)
  return n in SIGNES ? SIGNES[n as keyof typeof SIGNES] : null
}
