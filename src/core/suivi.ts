import { midiDe, rang } from './notes'

/** Trames (une vingtaine par seconde) avant de croire une fausse note : ni un passage, ni une voix qui glisse. */
const CONFIRMATION = 6
/** Trames sans note avant de croire que la dernière s'est tue. */
const SILENCE = 3

/**
 * Suivre un enfant qui joue : on avance d'une note chaque fois qu'on entend
 * la bonne, à n'importe quelle octave. Une fausse note ne fait rien — pas de
 * punition, on attend simplement la bonne.
 *
 * Le piège : deux fois la même note de suite (« do do do ré »). Il faut
 * entendre une nouvelle attaque, pas la même note qui continue de sonner.
 */
export class Suivi {
  position = 0
  /** Faux tant que la note qu'on vient de valider sonne encore. */
  private arme = true
  /** La dernière note validée, et si c'est l'oreille qui l'a validée : elle peut encore sonner après « Encore ! ». */
  private derniere: number | null = null
  private aLOreille = false
  private volumeBas = Infinity
  /** Vrai à la trame où une fausse note vient de se confirmer : une fois par note tenue. */
  fausse = false
  /** La fausse note entendue, et depuis combien de trames. */
  private aCote: number | null = null
  private tenue = 0
  private silence = 0
  /** La dernière note validée s'est tue ou a été rejouée : l'entendre n'est plus une simple résonance. */
  private rejouee = true

  constructor(
    private readonly notes: readonly number[],
    private readonly la?: number,
    /**
     * Vrai à la guitare : la grosse corde de Mi et la fine ne sont pas la même
     * note. Faux au clavier : n'importe quel Do fait l'affaire.
     */
    private readonly octaveExacte = false,
    /**
     * Un instrument appris tel qu'il est : rend la touche que ce son désigne
     * (le rang de sa note), ou null s'il ne ressemble à aucune. Sans lui, on
     * se fie à la note juste la plus proche.
     */
    private readonly reconnaitre?: (hz: number) => number | null,
  ) {}

  private entendu(hz: number | null): number | null {
    if (hz === null) return null
    if (this.reconnaitre) return this.reconnaitre(hz)
    return this.cle(Math.round(midiDe(hz, this.la)))
  }

  private cle(midi: number): number {
    return this.octaveExacte ? Math.round(midi) : rang(midi)
  }

  get fini(): boolean {
    return this.position >= this.notes.length
  }

  recommencer(): void {
    this.position = 0
    // Entendue et pas encore éteinte : il faudra une nouvelle attaque. Touchée à l'écran, elle ne sonne pas au micro.
    if (this.aLOreille) return
    this.arme = true
    this.volumeBas = Infinity
  }

  /** Avance à la main (l'enfant a touché l'écran). */
  avancer(): void {
    if (this.fini) return
    this.derniere = this.cle(this.notes[this.position]!)
    this.aLOreille = false
    this.position++
    this.arme = false
    this.volumeBas = Infinity
  }

  /**
   * Une trame d'écoute : la note stable entendue (ou null) et le volume.
   * Rend vrai si on vient d'avancer.
   */
  entendre(hz: number | null, volume: number): boolean {
    const avance = this.suivre(hz, volume)
    this.guetterLaFausse(avance, this.entendu(hz))
    return avance
  }

  /** Une fausse note se dit au parent qui ne voit pas l'écran (#156) ; elle ne fait toujours ni avancer ni reculer. */
  private guetterLaFausse(avance: boolean, entendue: number | null): void {
    this.fausse = false
    this.silence = entendue === null ? this.silence + 1 : 0
    if (avance) this.rejouee = false
    else if (this.silence >= SILENCE) this.rejouee = true
    const resonne = !this.rejouee && this.derniere !== null && entendue !== null && rang(entendue) === rang(this.derniere)
    if (avance || this.fini || entendue === null || resonne || entendue === this.cle(this.notes[this.position]!)) {
      this.aCote = null
      return
    }
    this.tenue = entendue === this.aCote ? this.tenue + 1 : 1
    this.aCote = entendue
    this.fausse = this.tenue === CONFIRMATION
  }

  private suivre(hz: number | null, volume: number): boolean {
    // Fini, on n'avance plus, mais on entend encore la dernière note s'éteindre.
    const attendue = this.fini ? null : this.cle(this.notes[this.position]!)
    const entendue = this.entendu(hz)
    // Sur un clavier appris, un son qui ne ressemble à aucune touche n'est pas un silence : une
    // note tenue qui vacille ne doit pas se revalider toute seule (relecture adverse du lot 11).
    if (hz !== null && entendue === null) {
      if (!this.arme) this.volumeBas = Math.min(this.volumeBas, volume)
      return false
    }

    if (!this.arme) {
      this.volumeBas = Math.min(this.volumeBas, volume)
      const precedente = this.derniere
      // On se réarme : silence, autre note, ou nouvelle attaque (le volume remonte nettement).
      const rattaquee = volume > Math.max(this.volumeBas * 1.8, 0.02)
      if (rattaquee) this.rejouee = true
      if (entendue === null || entendue !== precedente || rattaquee) this.arme = true
      // Une autre note que la précédente peut être tout de suite la bonne.
      if (!this.arme || entendue === null || entendue === precedente) return false
    }

    if (attendue === null || entendue !== attendue) return false
    this.derniere = attendue
    this.aLOreille = true
    this.position++
    this.arme = false
    this.volumeBas = volume
    return true
  }
}
