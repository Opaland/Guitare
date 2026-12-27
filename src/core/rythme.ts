import type { Hasard } from './oreille'

/**
 * Le tambour : l'écran joue un rythme, l'enfant le retape. À quatre ans le rythme passe par
 * le corps (Kodály, Orff : `docs/ETUDE_26_12.md`, E11 et E12) ; on ne lui demande ni la bonne
 * vitesse, ni la régularité d'une machine : le bon nombre de coups, et du long quand c'est long.
 */

/** Durée d'un temps, en millisecondes : le pas d'un enfant qui marche. */
export const TEMPS = 600

/** Un rythme = la durée de chaque coup, en temps. Le dernier coup ne se juge pas : rien ne le suit. */
export type Rythme = readonly number[]

/** Un par niveau : compter les coups ; un coup long parmi des coups égaux ; des coups rapides. */
export const RYTHMES: readonly (readonly Rythme[])[] = [
  [[1, 1], [1, 1, 1], [1, 1, 1, 1]],
  [[2, 1, 1], [1, 2, 1], [1, 1, 2, 1]],
  [[0.5, 0.5, 1, 1], [1, 0.5, 0.5, 1], [1, 1, 0.5, 0.5, 1]],
]

/** Un rythme du niveau, jamais deux fois de suite le même. */
export function rythmeDuNiveau(niveau: number, hasard: Hasard, avant?: Rythme): Rythme {
  const tous = RYTHMES[Math.max(0, Math.min(RYTHMES.length - 1, niveau))]!
  const parmi = tous.filter((r) => r !== avant)
  return parmi[Math.min(parmi.length - 1, Math.floor(hasard() * parmi.length))]!
}

/** Entre un coup long et un coup court, l'enfant doit laisser au moins ce rapport (le modèle fait 2) : la simple irrégularité n'y suffit pas. */
const CONTRASTE = 1.4
/** Deux coups égaux dans le modèle peuvent différer jusqu'à ce rapport sous ses doigts. */
const EGALITE = 2.2

/**
 * A-t-il retapé le même rythme ? `instants` : l'heure de chaque coup, en millisecondes. On compare
 * les écarts entre eux, jamais à la vitesse de l'écran : plus lent ou plus vite, c'est juste.
 */
export function memeRythme(rythme: Rythme, instants: readonly number[]): boolean {
  if (instants.length !== rythme.length) return false
  const ecarts = instants.slice(1).map((t, i) => Math.max(1, t - instants[i]!))
  for (let i = 0; i < ecarts.length; i++) {
    for (let j = 0; j < ecarts.length; j++) {
      const rapport = ecarts[i]! / ecarts[j]!
      if (rythme[i]! > rythme[j]! && rapport < CONTRASTE) return false
      if (rythme[i] === rythme[j] && rapport > EGALITE) return false
    }
  }
  return true
}

/** Deux contacts plus rapprochés que cela sont un seul coup : la paume, ou plusieurs doigts. */
export const REBOND = 100

/** Silence après lequel l'enfant a fini. Avant, un coup de trop compte encore : une rafale ne gagne pas. */
export const FIN = 900

/** Après deux erreurs de suite : le niveau d'en dessous ou, au premier, moins de coups. Finir sur une réussite. */
export function plusSimple(niveau: number, rate: Rythme, hasard: Hasard): { niveau: number; rythme: Rythme } {
  if (niveau > 0) return { niveau: niveau - 1, rythme: rythmeDuNiveau(niveau - 1, hasard) }
  const plusCourts = RYTHMES[0]!.filter((r) => r.length < rate.length)
  return { niveau: 0, rythme: plusCourts[Math.min(plusCourts.length - 1, Math.floor(hasard() * plusCourts.length))] ?? rate }
}
