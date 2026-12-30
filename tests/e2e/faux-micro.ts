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

const enSons = (n: NoteJouee) => ({ hz: frequence(n.midi), debut: n.debut ?? 0, duree: n.duree ?? null, souffle: n.souffle ?? false, hzFin: frequence(n.glisseVers ?? n.midi), volume: n.volume ?? 1, extinction: n.extinction ?? null })
type SonJoue = ReturnType<typeof enSons>

/** Ce que le faux micro laisse à la page pour être piloté par le test. */
interface Pilote {
  /** Joue ce son sur le micro ouvert, et rend de quoi le faire taire. */
  fauxJouer?: (son: SonJoue) => () => void
  /** Fait taire la note lancée par `jouer`. */
  fauxLacher?: () => void
  /** Lectures de l'application sans aucun son, d'affilée. */
  fauxSilences?: number
}

/**
 * Remplace le micro par un instrument de synthèse (fondamentale + harmoniques,
 * comme une corde) : la page croit entendre ces notes. Le flux est gardé dans
 * `window.fauxFlux` pour vérifier qu'il est bien rendu. `retard` : millisecondes
 * avant que le micro ne réponde (une valeur par appel si c'est une liste).
 */
export async function fauxMicro(page: Page, notes: NoteJouee[], retard: number | number[] = 0): Promise<void> {
  const partition = notes.map(enSons)
  await page.addInitScript(({ partitionJouee, attente }) => {
    // Ce que l'application a vraiment lu, pas l'heure : une machine lente analyse moins souvent.
    // Une seule fois par page : un parcours peut changer de partition en route, et chaque lecture ne compte qu'une fois.
    const pilote = window as unknown as Pilote
    if (pilote.fauxSilences === undefined) {
      pilote.fauxSilences = 0
      const lire = AnalyserNode.prototype.getFloatTimeDomainData
      AnalyserNode.prototype.getFloatTimeDomainData = function (tampon) {
        lire.call(this, tampon)
        pilote.fauxSilences = tampon.every((x) => Math.abs(x) < 0.001) ? pilote.fauxSilences! + 1 : 0
      }
    }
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
      const jouerUnSon = (note: SonJoue) => {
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
          return () => enveloppe.disconnect()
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
        return () => enveloppe.disconnect()
      }
      partitionJouee.forEach(jouerUnSon)
      pilote.fauxJouer = jouerUnSon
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

/** Lectures muettes avant la note suivante : la lecture stable garde la note pendant six (`Lissage`, patience). */
const SILENCES = 8

/**
 * Joue cette note maintenant, et la tient jusqu'à la suivante : c'est le test qui décide, pas l'heure. Une note
 * posée d'avance (`debut`) passe sans être entendue quand la machine est lente. La note d'avant est lâchée, et
 * l'application a entendu le silence avant celle-ci : la même note deux fois fait bien deux touches.
 * Le micro doit être ouvert (`fauxMicro(page, [])`, puis le bouton d'écoute).
 */
export async function jouer(page: Page, note: Omit<NoteJouee, 'debut'>): Promise<void> {
  await page.waitForFunction(() => (window as unknown as Pilote).fauxJouer !== undefined)
  await page.evaluate(() => {
    const pilote = window as unknown as Pilote
    pilote.fauxLacher?.()
    pilote.fauxSilences = 0
  })
  await page.waitForFunction((n) => (window as unknown as Pilote).fauxSilences! >= n, SILENCES)
  await page.evaluate((son) => {
    const pilote = window as unknown as Pilote
    pilote.fauxLacher = pilote.fauxJouer!(son)
  }, enSons(note))
}

export async function microRefuse(page: Page): Promise<void> {
  await page.addInitScript(() => {
    MediaDevices.prototype.getUserMedia = () => Promise.reject(new DOMException('refus', 'NotAllowedError'))
  })
}

export function etatDuFauxMicro(page: Page): Promise<string> {
  return page.evaluate(() => (window as unknown as { fauxFlux: MediaStream }).fauxFlux.getTracks()[0]!.readyState)
}
