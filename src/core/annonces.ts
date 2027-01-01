import { CORDES } from './guitare'
import { nom } from './notes'
import { estGrave, estOurs } from './partition'

/**
 * Ce que l'application dit au lecteur d'écran pendant qu'on joue (Inès, #156). Court : une voix qui
 * parle pendant qu'on joue gêne autant que le silence.
 */

/** La note à jouer, et où : au clavier son nom suffit, « grave » à gauche du Do du milieu (Frère Jacques) ; à la guitare, la corde, avec le numéro qu'elle porte à l'écran. */
export function direAJouer(midi: number, instrument: 'clavier' | 'guitare'): string {
  const corde = instrument === 'guitare' ? CORDES.find((c) => c.midi === midi) : undefined
  const hauteur = estOurs(midi) || (instrument === 'clavier' && estGrave(midi)) ? ' grave' : midi >= 72 ? ' aigu' : ''
  return `À jouer : ${nom(midi)}${hauteur}${corde ? `, corde ${corde.numero}` : ''}`
}

/**
 * Une fausse note : jamais le même début qu'une bonne, et la note attendue redite. `sure` : on sait quelle touche a été
 * jouée (à l'écran, ou sur un instrument appris). Au micro sans cela, la bonne touche d'un jouet faux passe pour une autre
 * note : on dit ce qu'on entend, pas que l'enfant s'est trompé.
 */
export const direFausse = (midi: number, instrument: 'clavier' | 'guitare', sure = true) =>
  `${sure ? 'Pas celle-là.' : 'J’entends une autre note.'} ${direAJouer(midi, instrument)}`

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
