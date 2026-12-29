import { jugerEcoute, PLAGE_GUITARE, type Corde, type Verdict } from '../src/core/guitare'
import { chercherMelange, detecterHauteur, Lissage, type IndiceDeMelange, volume } from '../src/core/hauteur'
import { Extinction, malgreLExtinction } from '../src/core/pincements'

export const TAILLE = 4096
/** 45 ms entre deux analyses, comme `src/audio/micro.ts`. */
export const INTERVALLE = 45

export interface Trame {
  /** L'heure, en ms. */
  t: number
  /** Le verdict de cette trame, seul. */
  brut: Verdict
  /** Ce que l'écran montre. */
  montre: Verdict
}

/** Le vrai chemin de l'accordeur, sans navigateur : détecteur, lecture stable, doute, extinction. */
export function aLEcran(son: Float32Array, corde: Corde, frequenceEchantillonnage = 48000): Trame[] {
  const lissage = new Lissage()
  const extinction = new Extinction()
  let indices: IndiceDeMelange[] = []
  const vues: Trame[] = []
  const pas = Math.round((frequenceEchantillonnage * INTERVALLE) / 1000)
  for (let k = 0; k * pas + TAILLE <= son.length; k++) {
    const trame = son.subarray(k * pas, k * pas + TAILLE)
    const h = detecterHauteur(trame, frequenceEchantillonnage, PLAGE_GUITARE)
    const entendu = h && h.clarte > 0.8 ? h.hz : null
    const hz = lissage.ajouter(entendu)
    if (entendu !== null) indices = [...indices, chercherMelange(trame, frequenceEchantillonnage, entendu)].slice(-5)
    else if (hz === null) indices = []
    const brut = hz === null ? null : jugerEcoute(hz, indices, corde)
    extinction.entendre(brut, volume(trame), k * INTERVALLE)
    if (brut) vues.push({ t: k * INTERVALLE, brut, montre: malgreLExtinction(brut, extinction.tenu)! })
  }
  return vues
}
