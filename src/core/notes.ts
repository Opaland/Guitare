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
 *
 * Par défaut, les sept couleurs d'un paquet de gommettes ordinaire, dans
 * l'ordre de l'arc-en-ciel. Mais un piano-jouet porte souvent ses propres
 * pastilles : le parent peut alors dire à l'application quelle couleur est
 * au-dessus de quelle touche (`attribuer`), et tout l'écran suit. Les
 * couleurs possibles sont celles de la PALETTE, définies ici une seule fois.
 */
export interface Couleur {
  nom: string
  fond: string
  /** Couleur du texte posé dessus (contraste AA mesuré par un test). */
  texte: string
}

const SOMBRE = '#2b2140'
const CLAIR = '#ffffff'

export const PALETTE = {
  rouge: { nom: 'rouge', fond: '#d32f2f', texte: CLAIR },
  orange: { nom: 'orange', fond: '#fb8c00', texte: SOMBRE },
  jaune: { nom: 'jaune', fond: '#fdd835', texte: SOMBRE },
  vert: { nom: 'vert', fond: '#2e7d32', texte: CLAIR },
  'bleu-clair': { nom: 'bleu clair', fond: '#4fc3f7', texte: SOMBRE },
  bleu: { nom: 'bleu', fond: '#1565c0', texte: CLAIR },
  violet: { nom: 'violet', fond: '#7b1fa2', texte: CLAIR },
  rose: { nom: 'rose', fond: '#f48fb1', texte: SOMBRE },
  marron: { nom: 'marron', fond: '#6d4c41', texte: CLAIR },
  gris: { nom: 'gris', fond: '#bdbdbd', texte: SOMBRE },
} as const satisfies Record<string, Couleur>

export type IdCouleur = keyof typeof PALETTE
export const NOTES_BLANCHES = ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si'] as const
export type NoteBlanche = (typeof NOTES_BLANCHES)[number]
export type Attribution = Readonly<Record<NoteBlanche, IdCouleur>>

/** Les gommettes de l'application, quand l'instrument n'a pas ses propres couleurs. */
export const ATTRIBUTION_PAR_DEFAUT: Attribution = { Do: 'rouge', Ré: 'orange', Mi: 'jaune', Fa: 'vert', Sol: 'bleu', La: 'violet', Si: 'rose' }

/** Les couleurs par défaut, note par note. */
export const COULEURS: Readonly<Record<NoteBlanche, Couleur>> = Object.fromEntries(NOTES_BLANCHES.map((n) => [n, PALETTE[ATTRIBUTION_PAR_DEFAUT[n]]])) as Record<NoteBlanche, Couleur>

/** Sept notes, sept couleurs de la palette, toutes différentes. */
export function attributionValide(a: unknown): a is Attribution {
  if (typeof a !== 'object' || a === null) return false
  const ids = NOTES_BLANCHES.map((n) => (a as Record<string, unknown>)[n])
  return ids.every((id) => typeof id === 'string' && Object.hasOwn(PALETTE, id)) && new Set(ids).size === NOTES_BLANCHES.length
}

let attribution: Attribution = ATTRIBUTION_PAR_DEFAUT

/** Fixe les couleurs de tout l'écran ; une attribution abîmée ramène celles par défaut. */
export function attribuer(a: unknown): Attribution {
  // Sept notes, pas une de plus : une clé en trop ne colore pas une touche noire.
  attribution = attributionValide(a) ? (Object.fromEntries(NOTES_BLANCHES.map((n) => [n, a[n]])) as Attribution) : ATTRIBUTION_PAR_DEFAUT
  return attribution
}

export function attributionCourante(): Attribution {
  return attribution
}

export function estParDefaut(a: Attribution): boolean {
  return NOTES_BLANCHES.every((n) => a[n] === ATTRIBUTION_PAR_DEFAUT[n])
}

/**
 * Donne une couleur à une note. Si une autre note la portait, elles échangent :
 * il reste toujours sept couleurs différentes.
 */
export function echanger(a: Attribution, note: NoteBlanche, id: IdCouleur): Attribution {
  const autre = NOTES_BLANCHES.find((n) => a[n] === id)
  return { ...a, ...(autre ? { [autre]: a[note] } : {}), [note]: id }
}

/** Les touches noires n'ont pas de gommette. */
const SANS_GOMMETTE: Couleur = { nom: 'touche noire', fond: '#6b6478', texte: CLAIR }

/**
 * Les repères de l'écran : ceux du piano-jouet de la famille (un rond ou un lapin
 * de couleur au-dessus de chaque blanche, par défaut), ou les sept gommettes.
 */
export type Reperes = 'piano' | 'gommettes'
export type Forme = 'rond' | 'lapin'

export interface ToucheDuPiano {
  midi: number
  couleur: IdCouleur
  forme: Forme
}

/** Les onze touches blanches du piano de la famille, relevées de gauche à droite par le propriétaire. */
export const PIANO_DE_LA_FAMILLE: readonly ToucheDuPiano[] = [
  { midi: 60, couleur: 'rouge', forme: 'rond' },
  { midi: 62, couleur: 'orange', forme: 'rond' },
  { midi: 64, couleur: 'orange', forme: 'lapin' },
  { midi: 65, couleur: 'jaune', forme: 'rond' },
  { midi: 67, couleur: 'vert', forme: 'rond' },
  { midi: 69, couleur: 'vert', forme: 'lapin' },
  { midi: 71, couleur: 'bleu-clair', forme: 'rond' },
  { midi: 72, couleur: 'rose', forme: 'rond' },
  { midi: 74, couleur: 'violet', forme: 'lapin' },
  { midi: 76, couleur: 'violet', forme: 'rond' },
  { midi: 77, couleur: 'gris', forme: 'rond' },
]

/** La touche du piano qui porte cette note ; hors de ses dix-huit touches, la même note dans la première octave. */
function toucheDuPiano(midi: number): ToucheDuPiano | undefined {
  const m = Math.round(midi)
  return PIANO_DE_LA_FAMILLE.find((t) => t.midi === m) ?? PIANO_DE_LA_FAMILLE.find((t) => t.midi === 60 + rang(m))
}

/** Sur le piano, les dessins rapetissent vers l'aigu : de 1 (le premier) à 0,7 (le dernier). */
export function echelleDuRepere(midi: number): number {
  const t = toucheDuPiano(midi)
  return t ? 1 - PIANO_DE_LA_FAMILLE.indexOf(t) * 0.03 : 1
}

let reperes: Reperes = 'piano'

export function utiliserReperes(r: Reperes): Reperes {
  reperes = r
  return reperes
}

export function reperesCourants(): Reperes {
  return reperes
}

/** La couleur d'une note, d'après les repères en cours ; un lapin le dit dans son nom. */
export function couleur(midi: number): Couleur {
  const n = nom(midi)
  if (reperes === 'piano') {
    const t = toucheDuPiano(midi)
    if (!t) return SANS_GOMMETTE
    const c = PALETTE[t.couleur]
    return t.forme === 'lapin' ? { ...c, nom: `lapin ${c.nom}` } : c
  }
  return Object.hasOwn(attribution, n) ? PALETTE[attribution[n as NoteBlanche]] : SANS_GOMMETTE
}

/**
 * La couleur, dite sans hésitation possible : sur le piano, le vert est sur deux touches,
 * alors on dit « rond vert » ou « lapin vert » (#144). Une couleur unique reste simple.
 */
export function direCouleur(midi: number): string {
  const c = couleur(midi).nom
  const t = reperes === 'piano' ? toucheDuPiano(midi) : undefined
  const deuxTouches = t !== undefined && PIANO_DE_LA_FAMILLE.filter((x) => x.couleur === t.couleur).length > 1
  return deuxTouches && t.forme === 'rond' ? `rond ${c}` : c
}

/**
 * Écrit les couleurs dans une phrase : « {Sol}, {Mi} » devient « bleu, jaune »
 * — ou les couleurs du piano de la famille. Aucun texte ne nomme une couleur
 * en dur (tenu par un test).
 */
export function direCouleurs(texte: string): string {
  const dire = (n: NoteBlanche) => direCouleur(60 + NOMS.indexOf(n))
  return texte
    // « de couleur lapin orange » ne se dit pas, « de couleur rond vert » non plus.
    .replace(/de couleur \{(Do|Ré|Mi|Fa|Sol|La|Si)\}/g, (_, n: NoteBlanche) => (/^(lapin|rond) /.test(dire(n)) ? `« ${dire(n)} »` : `de couleur ${dire(n)}`))
    .replace(/\{(Do|Ré|Mi|Fa|Sol|La|Si)\}/g, (_, n: NoteBlanche) => dire(n))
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

export const SIGNES: Readonly<Record<NoteBlanche, Signe>> = {
  Do: { nom: 'rond', trace: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17z' },
  Ré: { nom: 'triangle', trace: 'M12 3.5L21.5 20h-19z' },
  Mi: { nom: 'carré', trace: 'M4.5 4.5h15v15h-15z' },
  Fa: { nom: 'étoile', trace: 'M12 2.5l2.9 6.2 6.6.8-4.9 4.6 1.3 6.6L12 17.4l-5.9 3.3 1.3-6.6L2.5 9.5l6.6-.8z' },
  Sol: { nom: 'cœur', trace: 'M12 21C5 15.5 2.5 12 2.5 8.5a5 5 0 0 1 9.5-2.2A5 5 0 0 1 21.5 8.5C21.5 12 19 15.5 12 21z' },
  La: { nom: 'lune', trace: 'M15.5 3a9.5 9.5 0 1 0 5.5 15.5A8 8 0 0 1 15.5 3z' },
  Si: { nom: 'croix', trace: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z' },
}

/** Les deux dessins du piano de la famille. */
export const FORMES: Readonly<Record<Forme, Signe>> = {
  rond: SIGNES.Do,
  lapin: { nom: 'lapin', trace: 'M8 1a2.4 6 0 1 0 .01 0zM16 1a2.4 6 0 1 0 .01 0zM12 9a7.5 7 0 1 0 .01 0z' },
}

/** Le signe d'une note (rond ou lapin avec le piano) ; les touches noires n'en ont pas. */
export function signe(midi: number): Signe | null {
  const n = nom(midi)
  if (reperes === 'piano') {
    const t = toucheDuPiano(midi)
    return t ? FORMES[t.forme] : null
  }
  return n in SIGNES ? SIGNES[n as NoteBlanche] : null
}
