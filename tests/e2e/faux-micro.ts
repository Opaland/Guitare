import type { Page } from '@playwright/test'
import { frequence } from '../../src/core/notes'

/** Une note jouée dans le faux micro. */
export interface NoteJouee {
  /** Numéro MIDI, fractionnaire pour une note fausse (44.6 = La trop grave de 40 centièmes). */
  midi: number
  /** Début en secondes après l'ouverture du micro ; 0 par défaut. */
  debut?: number
  /** Durée en secondes ; absente = note tenue jusqu'à la fin du test. */
  duree?: number
  /** Vrai pour un souffle sans note (une chaise, la télévision) : `midi` ne compte pas. */
  souffle?: boolean
  /** Hauteur (MIDI) où la note a glissé à la fin de sa durée ; absente = elle ne bouge pas. */
  glisseVers?: number
  /** Volume, relatif à une note ordinaire ; 1 par défaut. */
  volume?: number
  /** Durée d'extinction en secondes, comme une corde pincée ; absente = son tenu. */
  extinction?: number
}

/**
 * Remplace le micro par un instrument de synthèse (fondamentale + harmoniques,
 * comme une corde) : la page croit entendre ces notes. Le flux est gardé dans
 * `window.fauxFlux` pour vérifier qu'il est bien rendu. `retard` : millisecondes
 * avant que le micro ne réponde (une valeur par appel si c'est une liste).
 */
export async function fauxMicro(page: Page, notes: NoteJouee[], retard: number | number[] = 0): Promise<void> {
  const partition = notes.map((n) => ({ hz: frequence(n.midi), debut: n.debut ?? 0, duree: n.duree ?? null, souffle: n.souffle ?? false, hzFin: frequence(n.glisseVers ?? n.midi), volume: n.volume ?? 1, extinction: n.extinction ?? null }))
  await page.addInitScript(({ partitionJouee, attente }) => {
    const fabriquer = async () => {
      // Un vrai micro met du temps à répondre (le parent lit la demande d'autorisation).
      const w0 = window as unknown as { fauxAppels?: number }
      const appel = (w0.fauxAppels = (w0.fauxAppels ?? 0) + 1)
      const delai = typeof attente === 'number' ? attente : (attente[appel - 1] ?? 0)
      if (delai > 0) await new Promise((suite) => setTimeout(suite, delai))
      // Un seul contexte pour tout le test : un vrai micro n'en ouvre pas un par écoute.
      const w = window as unknown as { fauxContexte?: AudioContext }
      const contexte = (w.fauxContexte ??= new AudioContext())
      void contexte.resume()
      const sortie = contexte.createMediaStreamDestination()
      // Pour y brancher autre chose que la partition : l'enceinte de l'appareil, par exemple.
      ;(window as unknown as { fauxSortie: AudioNode }).fauxSortie = sortie
      for (const note of partitionJouee) {
        const debut = contexte.currentTime + 0.1 + note.debut
        const enveloppe = contexte.createGain()
        enveloppe.gain.setValueAtTime(0, debut)
        enveloppe.gain.linearRampToValueAtTime(0.5 * note.volume, debut + 0.02)
        if (note.extinction !== null) enveloppe.gain.setTargetAtTime(0, debut + 0.02, note.extinction)
        else if (note.duree !== null) {
          enveloppe.gain.setValueAtTime(0.5 * note.volume, debut + note.duree - 0.05)
          enveloppe.gain.linearRampToValueAtTime(0, debut + note.duree)
        }
        enveloppe.connect(sortie)
        if (note.souffle) {
          const echantillons = contexte.createBuffer(1, contexte.sampleRate, contexte.sampleRate)
          const canal = echantillons.getChannelData(0)
          for (let i = 0; i < canal.length; i++) canal[i] = Math.random() - 0.5
          const source = contexte.createBufferSource()
          source.buffer = echantillons
          source.loop = true
          source.connect(enveloppe)
          source.start(debut)
          if (note.duree !== null) source.stop(debut + note.duree + 0.05)
          continue
        }
        ;[1, 0.5, 0.3, 0.15].forEach((poids, k) => {
          const o = contexte.createOscillator()
          const g = contexte.createGain()
          o.frequency.setValueAtTime(note.hz * (k + 1), debut)
          if (note.duree !== null && note.hzFin !== note.hz) o.frequency.linearRampToValueAtTime(note.hzFin * (k + 1), debut + note.duree)
          g.gain.value = poids
          o.connect(g).connect(enveloppe)
          o.start(debut)
          if (note.duree !== null) o.stop(debut + note.duree + 0.05)
        })
      }
      ;(window as unknown as { fauxFlux: MediaStream }).fauxFlux = sortie.stream
      return sortie.stream
    }
    // Une panne du faux micro lui-même doit se voir : elle est gardée pour le témoin (banc.ts).
    // Posé sur le prototype, pas sur `navigator.mediaDevices` : WebKit recrée cet objet
    // en cours de page, et un remplacement posé dessus disparaît — le vrai micro
    // répondait alors « refusé » au second démarrage (issue 9).
    MediaDevices.prototype.getUserMedia = () =>
      fabriquer().catch((erreur: unknown) => {
        const w = window as unknown as { fauxErreurs?: string[] }
        ;(w.fauxErreurs ??= []).push(String(erreur))
        throw erreur
      })
  }, { partitionJouee: partition, attente: retard })
}

export async function microRefuse(page: Page): Promise<void> {
  await page.addInitScript(() => {
    MediaDevices.prototype.getUserMedia = () => Promise.reject(new DOMException('refus', 'NotAllowedError'))
  })
}

export function etatDuFauxMicro(page: Page): Promise<string> {
  return page.evaluate(() => (window as unknown as { fauxFlux: MediaStream }).fauxFlux.getTracks()[0]!.readyState)
}
