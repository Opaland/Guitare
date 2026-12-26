import { ecartEnCents, LA_REFERENCE } from './notes'

/** Les six cordes d'une guitare classique, de la plus grosse à la plus fine. */
export interface Corde {
  /** 6 = la plus grosse (en haut quand on tient la guitare), 1 = la plus fine. */
  numero: number
  midi: number
  /** Comment la reconnaître sans rien savoir. */
  repere: string
}

export const CORDES: readonly Corde[] = [
  { numero: 6, midi: 40, repere: 'la plus grosse' },
  { numero: 5, midi: 45, repere: 'la 2e en partant de la grosse' },
  { numero: 4, midi: 50, repere: 'la 3e en partant de la grosse' },
  { numero: 3, midi: 55, repere: 'la 3e en partant de la fine' },
  { numero: 2, midi: 59, repere: 'la 2e en partant de la fine' },
  { numero: 1, midi: 64, repere: 'la plus fine' },
]

/** À ± 8 centièmes, personne n'entend la différence sur une corde nylon. */
export const TOLERANCE_JUSTE = 8
export const TOLERANCE_PRESQUE = 25
/**
 * Au-delà d'un bon demi-ton au-dessus de sa note, une corde nylon force :
 * on arrête avant, pas au moment où elle casse.
 */
export const SEUIL_DANGER = 120
/** En dessous, on est si loin qu'on pince peut-être une autre corde. */
const SEUIL_AUTRE_CORDE = 250

export type Etat = 'juste' | 'presque-grave' | 'presque-aigu' | 'trop-grave' | 'trop-aigu' | 'danger' | 'autre-corde'

export interface Verdict {
  etat: Etat
  /** Écart à la note visée, en centièmes de demi-ton (négatif = trop grave). */
  cents: number
  /** Un mot. */
  titre: string
  /** Le geste à faire, pour quelqu'un qui n'entend pas si c'est juste. */
  geste: string
  /** La corde qu'on croit entendre, si ce n'est pas celle choisie. */
  entendue?: Corde
}

export function cordeLaPlusProche(hz: number, la = LA_REFERENCE): Corde {
  return CORDES.reduce((a, b) => (Math.abs(ecartEnCents(hz, b.midi, la)) < Math.abs(ecartEnCents(hz, a.midi, la)) ? b : a))
}

export function jugerCorde(hz: number, corde: Corde, la = LA_REFERENCE): Verdict {
  const cents = ecartEnCents(hz, corde.midi, la)
  const abs = Math.abs(cents)

  if (abs <= TOLERANCE_JUSTE) return { etat: 'juste', cents, titre: 'Juste !', geste: 'Ne touchez plus à cette corde.' }

  if (abs > SEUIL_AUTRE_CORDE) {
    const entendue = cordeLaPlusProche(hz, la)
    if (entendue.numero !== corde.numero && Math.abs(ecartEnCents(hz, entendue.midi, la)) <= 100) {
      return {
        etat: 'autre-corde',
        cents,
        entendue,
        titre: 'Une autre corde ?',
        geste:
          `J'entends plutôt la corde ${entendue.numero}. Pincez bien la corde ${corde.numero}, ${corde.repere}.` +
          (cents > 0 ? ` Si c'est bien elle, elle est beaucoup trop tendue : détendez-la doucement.` : ''),
      }
    }
  }

  if (cents > SEUIL_DANGER) {
    return {
      etat: 'danger',
      cents,
      titre: 'Stop !',
      geste: 'Cette corde est beaucoup trop tendue, elle peut casser. Détendez-la tout de suite, doucement.',
    }
  }

  if (cents < 0) {
    return abs <= TOLERANCE_PRESQUE
      ? { etat: 'presque-grave', cents, titre: 'Presque', geste: 'Tendez encore un tout petit peu, très doucement.' }
      : { etat: 'trop-grave', cents, titre: 'Trop grave', geste: 'Tendez la corde : tournez la mécanique un quart de tour, puis pincez à nouveau.' }
  }
  return abs <= TOLERANCE_PRESQUE
    ? { etat: 'presque-aigu', cents, titre: 'Presque', geste: 'Détendez un tout petit peu, très doucement.' }
    : { etat: 'trop-aigu', cents, titre: 'Trop aigu', geste: 'Détendez la corde : tournez la mécanique dans l’autre sens, puis pincez à nouveau.' }
}

/** Position de l'aiguille, de −1 (tout à gauche, trop grave) à +1 (trop aigu). */
export function positionAiguille(cents: number, etendue = 60): number {
  return Math.max(-1, Math.min(1, cents / etendue))
}
