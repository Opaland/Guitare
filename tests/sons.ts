/**
 * Sons de synthèse pour les tests : une corde pincée (fondamentale + harmoniques
 * qui s'éteignent), plus réaliste qu'un sinus pur pour éprouver le détecteur.
 */
export interface OptionsDeSon {
  hz: number
  secondes?: number
  frequenceEchantillonnage?: number
  /** Poids des harmoniques 1, 2, 3… ; par défaut une corde nylon. */
  harmoniques?: number[]
  amplitude?: number
  /** Durée d'extinction (s) ; Infinity = son tenu. */
  extinction?: number
}

export function son({ hz, secondes = 1, frequenceEchantillonnage = 48000, harmoniques = [1, 0.5, 0.33, 0.2, 0.12], amplitude = 0.5, extinction = Infinity }: OptionsDeSon): Float32Array {
  const n = Math.round(secondes * frequenceEchantillonnage)
  const total = harmoniques.reduce((a, b) => a + b, 0)
  const sortie = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / frequenceEchantillonnage
    let v = 0
    harmoniques.forEach((poids, k) => {
      v += poids * Math.sin(2 * Math.PI * hz * (k + 1) * t + k)
    })
    sortie[i] = (amplitude * v * (extinction === Infinity ? 1 : Math.exp(-t / extinction))) / total
  }
  return sortie
}

/** Bruit blanc déterministe (générateur congruentiel), pour des tests reproductibles. */
export function bruit(n: number, amplitude = 0.2, graine = 1): Float32Array {
  const sortie = new Float32Array(n)
  let x = graine
  for (let i = 0; i < n; i++) {
    x = (x * 1664525 + 1013904223) >>> 0
    sortie[i] = amplitude * (x / 2 ** 31 - 1)
  }
  return sortie
}

export function enchainer(...morceaux: Float32Array[]): Float32Array {
  const sortie = new Float32Array(morceaux.reduce((a, m) => a + m.length, 0))
  let p = 0
  for (const m of morceaux) {
    sortie.set(m, p)
    p += m.length
  }
  return sortie
}

/** Fichier WAV mono 16 bits. */
export function wav(echantillons: Float32Array, frequenceEchantillonnage = 48000): Buffer {
  const b = Buffer.alloc(44 + echantillons.length * 2)
  b.write('RIFF', 0)
  b.writeUInt32LE(36 + echantillons.length * 2, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(frequenceEchantillonnage, 24)
  b.writeUInt32LE(frequenceEchantillonnage * 2, 28)
  b.writeUInt16LE(2, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(echantillons.length * 2, 40)
  echantillons.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2))
  return b
}
