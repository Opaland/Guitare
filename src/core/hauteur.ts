/**
 * Détecteur de hauteur : quelle note entend-on dans ce bout de son ?
 *
 * Méthode YIN (de Cheveigné & Kawahara, 2002) : on cherche le plus petit
 * décalage pour lequel le signal se ressemble à lui-même. Contrairement à
 * une simple recherche du pic le plus fort du spectre, elle ne se trompe
 * pas d'octave quand la fondamentale est faible — le cas d'une corde grave
 * de petite guitare captée par un micro de téléphone.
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
    let meilleur = decalageMin
    for (let t = decalageMin + 1; t < decalageMax; t++) if (d[t]! < d[meilleur]!) meilleur = t
    if (d[meilleur]! > 0.3) return null
    tau = meilleur
  }
  // Un creux collé au bord n'est pas un creux : la vraie période est hors champ.
  if (tau <= decalageMin || tau >= decalageMax - 1) return null

  // Interpolation parabolique (étape 5) : précision au centième de demi-ton.
  const a = d[tau - 1]!
  const b = d[tau]!
  const c = d[tau + 1]!
  const denominateur = a - 2 * b + c
  const affine = denominateur === 0 ? tau : tau + (a - c) / (2 * denominateur)

  return { hz: frequenceEchantillonnage / affine, clarte: Math.max(0, Math.min(1, 1 - b)), volume: vol }
}

/** Ce qui, dans une trame, ne ressemble pas à une seule corde (#131). */
export interface IndiceDeMelange {
  /** La note rendue par le détecteur pour cette trame. */
  hz: number
  /** Part de l'énergie (0 à 1) portée par des sons qui ne sont pas des harmoniques de cette note. */
  horsNote: number
  /** Vrai si cette note n'est que la période commune de deux autres, plus aiguës : personne ne l'a jouée. */
  commune: boolean
}

/** Un pic plus faible que celui-ci (part de l'énergie du plus fort) se perd dans le bruit. */
const PIC_MINIMUM = 0.002
/** Bande où l'on cherche les harmoniques, en Hz. */
const SPECTRE = { de: 50, a: 2600 }

/** Transformée de Fourier rapide, sur place ; la taille est une puissance de deux. */
function fourier(re: Float64Array, im: Float64Array): void {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      ;[re[i], re[j]] = [re[j]!, re[i]!]
      ;[im[i], im[j]] = [im[j]!, im[i]!]
    }
  }
  for (let longueur = 2; longueur <= n; longueur *= 2) {
    const demi = longueur / 2
    for (let k = 0; k < demi; k++) {
      const c = Math.cos((-2 * Math.PI * k) / longueur)
      const s = Math.sin((-2 * Math.PI * k) / longueur)
      for (let i = k; i < n; i += longueur) {
        const r = re[i + demi]! * c - im[i + demi]! * s
        const m = re[i + demi]! * s + im[i + demi]! * c
        re[i + demi] = re[i]! - r
        im[i + demi] = im[i]! - m
        re[i]! += r
        im[i]! += m
      }
    }
  }
}

/** Les sons purs qui composent la trame : leur fréquence, précise à une fraction de hertz, et leur énergie. */
function pics(signal: Float32Array, frequenceEchantillonnage: number): { hz: number; energie: number }[] {
  const n = 2 ** Math.floor(Math.log2(signal.length))
  const taille = 2 * n
  const re = new Float64Array(taille)
  const im = new Float64Array(taille)
  for (let i = 0; i < n; i++) re[i] = signal[i]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n))
  fourier(re, im)
  const pas = frequenceEchantillonnage / taille
  const debut = Math.ceil(SPECTRE.de / pas)
  const fin = Math.min(n - 1, Math.floor(SPECTRE.a / pas))
  const energie = (i: number) => re[i]! ** 2 + im[i]! ** 2
  let maximum = 0
  for (let i = debut; i <= fin; i++) maximum = Math.max(maximum, energie(i))
  const trouves: { hz: number; energie: number }[] = []
  for (let i = debut; i <= fin; i++) {
    const e = energie(i)
    if (e <= maximum * PIC_MINIMUM || e < energie(i - 1) || e <= energie(i + 1)) continue
    const [a, b, c] = [Math.log(energie(i - 1) + 1e-30), Math.log(e), Math.log(energie(i + 1) + 1e-30)]
    trouves.push({ hz: (i + (a - c) / (2 * (a - 2 * b + c))) * pas, energie: e })
  }
  return trouves
}

/**
 * Une seule corde explique-t-elle ce son ? Le détecteur, lui, ne change pas : deux cordes ensemble lui font
 * rendre leur période commune, une note grave que personne n'a jouée. Ici on ne corrige pas la note
 * (un contrôle d'octave l'a fait et a été retiré, lot 8) : on dit seulement qu'il y a un doute.
 */
export function chercherMelange(signal: Float32Array, frequenceEchantillonnage: number, hz: number): IndiceDeMelange {
  const sons = pics(signal, frequenceEchantillonnage)
  const total = sons.reduce((somme, p) => somme + p.energie, 0)
  if (total === 0) return { hz, horsNote: 0, commune: false }
  const rangs: number[] = []
  let hors = 0
  for (const p of sons) {
    const rang = Math.max(1, Math.round(p.hz / hz))
    // Les harmoniques d'une vraie corde montent un peu : quelques centièmes de marge.
    if (Math.abs(p.hz - rang * hz) > Math.max(1.5, p.hz * 0.0087)) hors += p.energie / total
    else rangs[rang] = (rangs[rang] ?? 0) + p.energie / total
  }
  // Période commune : la note elle-même manque, et tout tombe sur les multiples de a (une corde) ou de b (l'autre).
  // Une grosse corde dont le micro perd la fondamentale garde, elle, ses harmoniques 5 et 7.
  let commune = false
  if ((rangs[1] ?? 0) < 0.005) {
    for (let a = 2; a <= 12 && !commune; a++) {
      for (let b = a + 1; b <= 13 && !commune; b++) {
        if (b % a === 0) continue
        let [aSeul, bSeul, reste] = [0, 0, 0]
        rangs.forEach((part, rang) => {
          if (rang % a && rang % b) reste += part
          else if (rang % b) aSeul += part
          else if (rang % a) bSeul += part
        })
        commune = reste < 0.015 && aSeul > 0.005 && bSeul > 0.005
      }
    }
  }
  return { hz, horsNote: hors, commune }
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
