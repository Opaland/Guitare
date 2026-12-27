/**
 * Les jeux d'oreille : on écoute avant de jouer. Ils se jouent sur l'écran
 * seul — pas besoin d'un instrument juste, ni du micro.
 *
 * Tout ce qui est musical est ici (quelles notes, quels écarts, quelles
 * suites), tenu par des tests ; le hasard est passé en paramètre.
 */

export type Hasard = () => number

function tirer<T>(parmi: readonly T[], hasard: Hasard): T {
  return parmi[Math.min(parmi.length - 1, Math.floor(hasard() * parmi.length))]!
}

// —— L'ours et l'oiseau : grave ou aigu ? ——

export type Voix = 'grave' | 'aigu'

export interface Niveau {
  /** Les notes de l'ours (numéros MIDI, touches blanches). */
  graves: readonly number[]
  /** Les notes de l'oiseau. */
  aigus: readonly number[]
}

/**
 * Trois niveaux : d'abord très loin l'une de l'autre (trois octaves), puis
 * les deux voix se rapprochent. Jamais sous le La 1 (110 Hz) : plus bas, le
 * haut-parleur d'un téléphone ne rend presque rien.
 */
export const NIVEAUX: readonly Niveau[] = [
  { graves: [45, 47, 48, 50], aigus: [84, 86, 88, 89] },
  { graves: [48, 50, 52, 53], aigus: [77, 79, 81, 83] },
  { graves: [53, 55, 57, 59], aigus: [72, 74, 76, 77] },
]

/** Bonnes réponses de suite avant de rapprocher les deux voix. */
export const SERIE_POUR_MONTER = 3

export interface Question {
  midi: number
  reponse: Voix
}

/** Une note à deviner ; jamais trois fois de suite le même animal. */
export function question(niveau: number, hasard: Hasard, precedentes: readonly Voix[] = []): Question {
  const n = NIVEAUX[Math.max(0, Math.min(NIVEAUX.length - 1, niveau))]!
  const [avant, encoreAvant] = [precedentes[precedentes.length - 1], precedentes[precedentes.length - 2]]
  const impose: Voix | null = avant !== undefined && avant === encoreAvant ? (avant === 'grave' ? 'aigu' : 'grave') : null
  const reponse: Voix = impose ?? (hasard() < 0.5 ? 'grave' : 'aigu')
  return { midi: tirer(reponse === 'grave' ? n.graves : n.aigus, hasard), reponse }
}

export interface Partie {
  niveau: number
  /** Bonnes réponses de suite, du premier coup. */
  serie: number
  /** Étoiles gagnées depuis l'ouverture de l'écran. */
  etoiles: number
}

export const DEBUT: Partie = { niveau: 0, serie: 0, etoiles: 0 }

/**
 * Après une réponse. Juste du premier coup : une étoile, et au bout de trois
 * de suite les voix se rapprochent. Une erreur ne retire rien — pas de
 * punition : la série repart, c'est tout.
 */
export function apresReponse(p: Partie, justeDuPremierCoup: boolean): Partie {
  if (!justeDuPremierCoup) return { ...p, serie: 0 }
  const serie = p.serie + 1
  const monte = serie >= SERIE_POUR_MONTER && p.niveau < NIVEAUX.length - 1
  return { niveau: monte ? p.niveau + 1 : p.niveau, serie: monte ? 0 : serie, etoiles: p.etoiles + 1 }
}

// —— L'écho : l'écran joue, l'enfant rejoue ——

/** Les trois touches de l'écho : Do, Mi, Sol — l'accord de Do, toujours agréable à l'oreille. */
export const TOUCHES_ECHO = [60, 64, 67] as const

/** Longueur de la suite à la manche donnée (1, 2, 2, 3, 3, puis 4 pour toujours). */
export function longueurEcho(manche: number): number {
  return Math.max(1, Math.min(4, 1 + Math.floor(manche / 2)))
}

/** La suite à rejouer ; à la première manche, une seule note. */
export function suiteEcho(manche: number, hasard: Hasard): number[] {
  return Array.from({ length: longueurEcho(manche) }, () => tirer(TOUCHES_ECHO, hasard))
}

/** Deux erreurs de suite sur la même suite : on enlève la dernière note, sans rien dire. Jamais moins d'une. */
export function raccourcir(suite: readonly number[]): number[] {
  return suite.slice(0, Math.max(1, suite.length - 1))
}

export type Toucher = 'bonne' | 'finie' | 'fausse'

/** Où en est l'enfant dans la suite : `position` notes déjà rejouées. */
export function toucherEcho(suite: readonly number[], position: number, midi: number): Toucher {
  const attendue = suite[position]
  // À n'importe quelle octave : le Do d'en haut vaut le Do d'en bas.
  if (attendue === undefined || (((midi - attendue) % 12) + 12) % 12 !== 0) return 'fausse'
  return position + 1 >= suite.length ? 'finie' : 'bonne'
}
