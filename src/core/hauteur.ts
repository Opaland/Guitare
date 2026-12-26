/**
 * Détecteur de hauteur : quelle note entend-on dans ce bout de son ?
 *
 * Méthode YIN (de Cheveigné & Kawahara, 2002) : on cherche le plus petit
 * décalage pour lequel le signal se ressemble à lui-même. Contrairement à
 * une simple recherche du pic le plus fort du spectre, elle ne se trompe
 * pas d'octave quand la fondamentale est faible — le cas d'une corde grave
 * de petite guitare captée par un micro de téléphone.
 *
 * Deux garde-fous en plus du YIN d'origine, repris en idée de fgnass/tuner
 * (MIT) et tenus par `tests/unit/hauteur.test.ts` : un contrôle de l'octave
 * (le creux de la période double), et un repli plafonné quand aucun creux
 * n'est franc. Limite connue : quand les harmoniques impairs portent moins
 * d'un demi pour cent de l'énergie, le son EST, pour un micro, l'octave
 * au-dessus — seul un essai sur la vraie guitare dira si cela arrive.
 */
export interface Hauteur {
  hz: number
  /** 0 (bruit) à 1 (note parfaitement périodique). */
  clarte: number
  /** Volume efficace du signal, 0 à 1. */
  volume: number
}

export interface OptionsDeDetection {
  hzMin?: number
  hzMax?: number
  /** Seuil YIN : plus il est bas, plus on exige une note nette. */
  seuil?: number
  /** En dessous de ce volume, c'est du silence. */
  volumeMin?: number
}

export function volume(signal: Float32Array): number {
  let somme = 0
  for (let i = 0; i < signal.length; i++) somme += signal[i]! * signal[i]!
  return Math.sqrt(somme / Math.max(1, signal.length))
}

/** Sans creux sous le seuil, on n'accepte qu'un creux au moins aussi marqué que cela. */
const PLAFOND_DU_REPLI = 0.3

/** … et on prend le premier creux à moins de cette marge du plus profond. */
const MARGE_DU_REPLI = 0.03

/** Le creux du double doit être nettement plus profond : moins de 0,6 fois celui de la période trouvée… */
const RAPPORT_OCTAVE = 0.6
/** … et d'au moins cette marge : en dessous, c'est le bruit qui parle. */
const MARGE_OCTAVE = 0.015

/** Le creux local le plus proche de `autour` (à ± 4 %), ou −1 s'il est hors champ. */
function creuxPres(d: Float32Array, autour: number, decalageMax: number): number {
  const marge = Math.max(2, Math.round(autour * 0.04))
  if (autour + marge >= decalageMax - 1) return -1
  let meilleur = autour - marge
  for (let t = autour - marge + 1; t <= autour + marge; t++) if (d[t]! < d[meilleur]!) meilleur = t
  return meilleur
}

export function detecterHauteur(signal: Float32Array, frequenceEchantillonnage: number, options: OptionsDeDetection = {}): Hauteur | null {
  const { hzMin = 55, hzMax = 1400, seuil = 0.12, volumeMin = 0.01 } = options
  const vol = volume(signal)
  if (vol < volumeMin) return null

  const n = signal.length
  const decalageMax = Math.min(Math.floor(frequenceEchantillonnage / hzMin), Math.floor(n / 2))
  const decalageMin = Math.max(2, Math.floor(frequenceEchantillonnage / hzMax))
  if (decalageMax <= decalageMin + 1) return null
  const fenetre = n - decalageMax

  // Différence normalisée par sa moyenne cumulée (étapes 2 et 3 de YIN).
  const d = new Float32Array(decalageMax + 1)
  d[0] = 1
  let cumul = 0
  for (let tau = 1; tau <= decalageMax; tau++) {
    let somme = 0
    for (let j = 0; j < fenetre; j++) {
      const ecart = signal[j]! - signal[j + tau]!
      somme += ecart * ecart
    }
    cumul += somme
    d[tau] = cumul === 0 ? 1 : (somme * tau) / cumul
  }

  // Premier creux sous le seuil (étape 4) ; à défaut, le creux le plus profond.
  let tau = -1
  for (let t = decalageMin; t < decalageMax; t++) {
    if (d[t]! < seuil) {
      while (t + 1 < decalageMax && d[t + 1]! < d[t]!) t++
      tau = t
      break
    }
  }
  if (tau === -1) {
    // Repli : aucun creux franc. On ne prend pas « le plus profond » sans regarder — dans le
    // bruit, c'est souvent un multiple de la période, donc l'octave en dessous — mais le
    // premier creux presque aussi profond que lui. Et s'il est trop peu marqué, on se tait.
    let meilleur = decalageMin
    for (let t = decalageMin + 1; t < decalageMax; t++) if (d[t]! < d[meilleur]!) meilleur = t
    if (d[meilleur]! > PLAFOND_DU_REPLI) return null
    const assez = d[meilleur]! + MARGE_DU_REPLI
    for (let t = decalageMin; t <= meilleur; t++) {
      if (d[t]! <= assez) {
        while (t + 1 < decalageMax && d[t + 1]! < d[t]!) t++
        tau = t
        break
      }
    }
  }
  // Un creux collé au bord n'est pas un creux : la vraie période est hors champ.
  if (tau <= decalageMin || tau >= decalageMax - 1) return null

  // Contrôle de l'octave. Quand la fondamentale passe mal (grosse corde, micro de
  // téléphone), le signal se ressemble déjà « assez » à une demi-période : le premier
  // creux est celui de l'octave au-dessus. Mais il se ressemble alors nettement mieux
  // à la période entière : si le creux du double est franchement plus profond, c'est lui.
  // Une vraie note à l'octave donne deux creux de même profondeur, et ne bascule pas.
  const double = creuxPres(d, 2 * tau, decalageMax)
  if (double !== -1 && d[double]! < d[tau]! * RAPPORT_OCTAVE && d[tau]! - d[double]! > MARGE_OCTAVE) tau = double

  // Interpolation parabolique (étape 5) : précision au centième de demi-ton.
  const a = d[tau - 1]!
  const b = d[tau]!
  const c = d[tau + 1]!
  const denominateur = a - 2 * b + c
  const affine = denominateur === 0 ? tau : tau + (a - c) / (2 * denominateur)

  return { hz: frequenceEchantillonnage / affine, clarte: Math.max(0, Math.min(1, 1 - b)), volume: vol }
}

/**
 * Lecture stable : la médiane des dernières mesures, rendue seulement quand
 * elles sont d'accord entre elles. Une mesure isolée (un doigt qui frotte,
 * une voix) ne fait pas bouger l'aiguille.
 */
export class Lissage {
  private mesures: number[] = []
  private silences = 0

  constructor(
    private readonly taille = 5,
    private readonly minimum = 3,
    /** Écart maximal toléré entre les mesures, en demi-tons. */
    private readonly accord = 0.7,
    /** Nombre de silences avant d'oublier la note. */
    private readonly patience = 6,
  ) {}

  ajouter(hz: number | null): number | null {
    if (hz === null) {
      if (++this.silences >= this.patience) this.mesures = []
      return this.valeur()
    }
    this.silences = 0
    this.mesures.push(hz)
    if (this.mesures.length > this.taille) this.mesures.shift()
    return this.valeur()
  }

  vider(): void {
    this.mesures = []
    this.silences = 0
  }

  private valeur(): number | null {
    if (this.mesures.length < this.minimum) return null
    const triees = [...this.mesures].sort((x, y) => x - y)
    const mediane = triees[Math.floor(triees.length / 2)]!
    const proches = this.mesures.filter((m) => Math.abs(12 * Math.log2(m / mediane)) <= this.accord)
    return proches.length >= this.minimum ? mediane : null
  }
}
