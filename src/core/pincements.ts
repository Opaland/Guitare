/** Silence (ms) après lequel une note est un nouveau pincement : le détecteur hésite parfois une trame ou deux. */
export const SILENCE = 300
/** Le temps que la lecture stable oublie le son d'avant quand on repince sans silence (ms). */
const REPRISE = 300

/**
 * D'un pincement à l'autre, la corde a-t-elle bougé ? (#132) On compare le début de chaque son : pendant qu'une
 * corde sonne, la note glisse un peu, et le parent tourne parfois sans attendre. Un nouveau pincement, c'est un
 * vrai silence, ou un volume qui remonte nettement (comme dans le suivi des morceaux).
 */
export class Pincements {
  /** L'écart (centièmes) du pincement d'avant, ou null s'il n'y en a pas eu. */
  avant: number | null = null
  /** L'écart au début du pincement en cours, ou du dernier. */
  actuel: number | null = null
  private silenceDepuis: number | null = null
  private attaqueDepuis: number | null = null
  private volumeBas = Infinity

  /** Une trame : l'écart entendu, ou null (silence, doute, autre corde), le volume et l'heure en ms. */
  entendre(cents: number | null, volume: number, maintenant: number): void {
    if (cents === null) {
      this.silenceDepuis ??= maintenant
      return
    }
    const apresSilence = this.silenceDepuis !== null && maintenant - this.silenceDepuis >= SILENCE
    this.silenceDepuis = null
    if (this.actuel === null || apresSilence) return this.retenir(cents, volume)
    this.volumeBas = Math.min(this.volumeBas, volume)
    if (volume > Math.max(this.volumeBas * 1.8, 0.02)) this.attaqueDepuis ??= maintenant
    if (this.attaqueDepuis !== null && maintenant - this.attaqueDepuis >= REPRISE) this.retenir(cents, volume)
  }

  /** On change de corde : rien à comparer. */
  oublier(): void {
    this.avant = this.actuel = this.silenceDepuis = this.attaqueDepuis = null
    this.volumeBas = Infinity
  }

  private retenir(cents: number, volume: number): void {
    this.avant = this.actuel
    this.actuel = cents
    this.attaqueDepuis = null
    this.volumeBas = volume
  }
}
