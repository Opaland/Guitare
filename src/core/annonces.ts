import { CORDES } from './guitare'
import { nom } from './notes'
import { estOurs } from './partition'

/**
 * Ce que l'application dit au lecteur d'écran pendant qu'on joue (Inès, #156). Court : une voix qui
 * parle pendant qu'on joue gêne autant que le silence.
 */

/** La note à jouer, et où : au clavier son nom suffit ; à la guitare, la corde, avec le numéro qu'elle porte à l'écran. */
export function direAJouer(midi: number, instrument: 'clavier' | 'guitare'): string {
  const corde = instrument === 'guitare' ? CORDES.find((c) => c.midi === midi) : undefined
  const hauteur = estOurs(midi) ? ' grave' : midi >= 72 ? ' aigu' : ''
  return `À jouer : ${nom(midi)}${hauteur}${corde ? `, corde ${corde.numero}` : ''}`
}

/** Une fausse note : jamais le même début qu'une bonne, et la note attendue redite. */
export const direFausse = (midi: number, instrument: 'clavier' | 'guitare') => `Pas celle-là. ${direAJouer(midi, instrument)}`

/** Sans fausse note pendant ce temps, la suivante s'annonce de nouveau. */
export const CALME = 3000

/** Un enfant qui tape dix fois à côté ne déclenche qu'une annonce : la première. */
export class Rafale {
  private derniere = -Infinity

  /** Vrai si cette fausse note doit se dire. `maintenant` en millisecondes. */
  nouvelle(maintenant: number): boolean {
    const dire = maintenant - this.derniere >= CALME
    this.derniere = maintenant
    return dire
  }

  /** Une bonne note est passée : la prochaine fausse se dit tout de suite. */
  oublier(): void {
    this.derniere = -Infinity
  }
}
