import { SAUT_IMPOSSIBLE, type Verdict } from './guitare'

/** Silence (ms) après lequel une note est un nouveau pincement : le détecteur hésite parfois une trame ou deux. */
export const SILENCE = 300
/** Le temps que la lecture stable oublie le son d'avant quand on repince sans silence (ms). */
const REPRISE = 300

/** Ce qu'une trame dit de la corde choisie : son écart, un son dont on n'est pas sûr, ou null pour le silence. */
export type Entendu = number | 'doute' | null

/**
 * D'un pincement à l'autre, la corde a-t-elle bougé ? (#132) On compare le début de chaque son : pendant qu'une
 * corde sonne, la note glisse un peu, et le parent tourne parfois sans attendre. Un nouveau pincement, c'est un
 * vrai silence, ou un volume qui remonte nettement (comme dans le suivi des morceaux). Un doute n'est pas un
 * silence : la même corde sonne peut-être toujours.
 */
export class Pincements {
  /** L'écart (centièmes) du pincement d'avant, ou null s'il n'y en a pas eu. */
  avant: number | null = null
  /** … et celui d'encore avant : après un grand saut, le repincement qui confirme s'y compare (lot 52). */
  avantDAvant: number | null = null
  /** L'écart au début du pincement en cours, ou du dernier. */
  actuel: number | null = null
  private silenceDepuis: number | null = null
  private attaqueDepuis: number | null = null
  private volumeBas = Infinity
  private nouveau = true

  /**
   * Ce verdict, vu de la corde choisie. Une autre corde reconnue peut être la corde choisie, très détendue, qui
   * passe par cette note : on ne la croit que si elle continue ce qu'on suivait déjà.
   */
  lire(verdict: Verdict | null): Entendu {
    if (!verdict) return null
    if (verdict.etat === 'melange') return 'doute'
    if (verdict.entendue && this.actuel !== null && Math.abs(verdict.cents - this.actuel) > SAUT_IMPOSSIBLE) return 'doute'
    return verdict.cents
  }

  /** Une trame : ce qu'on entend, le volume et l'heure en ms. */
  entendre(entendu: Entendu, volume: number, maintenant: number): void {
    if (entendu === null) {
      this.silenceDepuis ??= maintenant
      return
    }
    if (this.silenceDepuis !== null && maintenant - this.silenceDepuis >= SILENCE) this.nouveau = true
    this.silenceDepuis = null
    this.volumeBas = Math.min(this.volumeBas, volume)
    if (volume > Math.max(this.volumeBas * 1.8, 0.02)) this.attaqueDepuis ??= maintenant
    if (this.attaqueDepuis !== null && maintenant - this.attaqueDepuis >= REPRISE) this.nouveau = true
    if (entendu === 'doute' || !this.nouveau) return
    this.avantDAvant = this.avant
    this.avant = this.actuel
    this.actuel = entendu
    this.nouveau = false
    this.attaqueDepuis = null
    this.volumeBas = volume
  }
}

/** Autant de temps sans doute (ms) pour qu'un verdict soit établi : plus que l'attaque et la lecture stable. */
export const ETABLI = 400
/** Une corde qui s'éteint ne remonte pas : au-delà, quelque chose d'autre s'est mis à sonner. */
const REMONTE = 1.2
/** … et de plus que ce qui passe pour du silence : la fin d'une corde bat avec un ronflement, sans que rien ne s'ajoute. */
const AUDIBLE = 0.01
/** Un doute né d'un léger bruit ne déplace pas la note (centièmes) ; la période commune à deux cordes, si. */
const MEME_NOTE = 50
/** Sous cette part de son volume le plus fort, la corde est presque éteinte : le bruit seul peut déplacer la note lue. */
const PRESQUE_ETEINTE = 0.2

/** Un verdict établi par le pincement en cours ; `finit` : la corde est presque éteinte. */
export interface Tenu {
  verdict: Verdict
  finit: boolean
}

/**
 * Une corde qui s'éteint laisse le souffle de la pièce prendre une part de plus en plus grande du son : on
 * croirait deux cordes. Un doute né ainsi ne remplace pas le verdict établi par le même pincement (#131).
 */
export class Extinction {
  /** Le verdict établi par ce pincement, ou null. */
  tenu: Tenu | null = null
  private vu: { cents: number; depuis: number } | null = null
  private volumeBas = Infinity
  private volumeHaut = 0

  /** Une trame, silence compris (null) : le volume est celui de tout ce que le micro reçoit. */
  entendre(verdict: Verdict | null, volume: number, maintenant: number): void {
    if (volume > this.volumeBas * REMONTE + AUDIBLE) {
      this.tenu = this.vu = null
      this.volumeBas = this.volumeHaut = volume
    }
    this.volumeBas = Math.min(this.volumeBas, volume)
    this.volumeHaut = Math.max(this.volumeHaut, volume)
    const finit = volume < this.volumeHaut * PRESQUE_ETEINTE
    if (this.tenu) this.tenu = { ...this.tenu, finit }
    if (!verdict || verdict.etat === 'melange') return
    if (!this.vu || Math.abs(verdict.cents - this.vu.cents) > MEME_NOTE) {
      this.vu = { cents: verdict.cents, depuis: maintenant }
      this.tenu = null
    }
    if (maintenant - this.vu.depuis >= ETABLI) this.tenu = { verdict, finit }
  }
}

/** Ce qu'on montre : le verdict du moment, ou celui déjà établi si le doute ne vient que de l'extinction. */
export function malgreLExtinction(verdict: Verdict | null, tenu: Tenu | null): Verdict | null {
  if (verdict?.etat !== 'melange' || !tenu) return verdict
  return tenu.finit || Math.abs(verdict.cents - tenu.verdict.cents) <= MEME_NOTE ? tenu.verdict : verdict
}
