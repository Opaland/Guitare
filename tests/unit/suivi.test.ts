import { describe, expect, it } from 'vitest'
import { frequence } from '../../src/core/notes'
import { Suivi } from '../../src/core/suivi'

const hz = frequence

/** Joue des trames : [midi | null, volume, nombre de trames]. */
function jouer(s: Suivi, ...trames: [number | null, number, number?][]) {
  for (const [midi, volume, n = 1] of trames) for (let i = 0; i < n; i++) s.entendre(midi === null ? null : hz(midi), volume)
}

describe('suivre l’enfant qui joue', () => {
  it('avance sur la bonne note, à n’importe quelle octave', () => {
    const s = new Suivi([64, 62, 60])
    jouer(s, [64, 0.3, 4])
    expect(s.position).toBe(1)
    jouer(s, [null, 0, 3], [74, 0.3, 4]) // Ré une octave plus haut
    expect(s.position).toBe(2)
    jouer(s, [null, 0, 3], [48, 0.3, 4]) // Do une octave plus bas
    expect(s.fini).toBe(true)
  })

  it('une fausse note ne fait rien : ni avance, ni recul', () => {
    const s = new Suivi([64, 62])
    jouer(s, [65, 0.3, 5], [null, 0, 3], [67, 0.3, 5])
    expect(s.position).toBe(0)
    jouer(s, [null, 0, 3], [64, 0.3, 3])
    expect(s.position).toBe(1)
  })

  it('une note tenue ne compte qu’une fois', () => {
    const s = new Suivi([60, 60, 60, 62])
    jouer(s, [60, 0.3, 40])
    expect(s.position).toBe(1)
  })

  it('deux fois la même note : compte après un silence', () => {
    const s = new Suivi([60, 60, 60, 62])
    jouer(s, [60, 0.3, 5], [null, 0, 2], [60, 0.3, 5], [null, 0, 2], [60, 0.3, 5])
    expect(s.position).toBe(3)
  })

  it('deux fois la même note sans silence : compte sur la nouvelle attaque (le volume remonte)', () => {
    const s = new Suivi([60, 60, 62])
    // La note s'éteint doucement, puis est rejouée avant de s'être tue.
    jouer(s, [60, 0.4], [60, 0.3], [60, 0.2], [60, 0.12], [60, 0.1])
    expect(s.position).toBe(1)
    jouer(s, [60, 0.4], [60, 0.3])
    expect(s.position).toBe(2)
  })

  it('une petite variation de volume n’est pas une nouvelle attaque', () => {
    const s = new Suivi([60, 60])
    jouer(s, [60, 0.3], [60, 0.28], [60, 0.31], [60, 0.29], [60, 0.33])
    expect(s.position).toBe(1)
  })

  it('enchaîne deux notes différentes sans silence', () => {
    const s = new Suivi([64, 62, 60])
    jouer(s, [64, 0.3, 4], [62, 0.3, 4], [60, 0.3, 4])
    expect(s.fini).toBe(true)
  })

  it('à la guitare, la grosse corde de Mi et la fine ne se remplacent pas', () => {
    const s = new Suivi([40, 64], undefined, true)
    jouer(s, [64, 0.3, 4], [null, 0, 3])
    expect(s.position).toBe(0)
    jouer(s, [40, 0.3, 4], [null, 0, 3], [40, 0.3, 4])
    expect(s.position).toBe(1)
    jouer(s, [null, 0, 3], [64, 0.3, 4])
    expect(s.fini).toBe(true)
  })

  it('clavier appris : une note tenue qui vacille hors de sa touche ne se revalide pas toute seule', () => {
    // Un clavier juste, appris : à 45 centièmes du Do, le son ne ressemble à aucune touche.
    const reconnaitre = (f: number) => {
      const m = 69 + 12 * Math.log2(f / 440)
      return Math.abs(m - Math.round(m)) <= 0.4 ? ((Math.round(m) % 12) + 12) % 12 : null
    }
    const s = new Suivi([60, 60, 60], 440, false, reconnaitre)
    jouer(s, [60, 0.3, 4])
    expect(s.position).toBe(1)
    // Le même Do, tenu, au même volume, qui sort de sa touche puis y revient, trois fois.
    for (let i = 0; i < 3; i++) jouer(s, [60.45, 0.3, 3], [60, 0.3, 4])
    expect(s.position).toBe(1)
    // Un vrai silence, puis une nouvelle attaque : là, on avance.
    jouer(s, [null, 0, 3], [60, 0.3, 4])
    expect(s.position).toBe(2)
  })

  it('clavier appris : le son faiblit en sortant de sa touche, puis la même touche est rejouée : elle compte', () => {
    const reconnaitre = (f: number) => (Math.abs(69 + 12 * Math.log2(f / 440) - 60) <= 0.4 ? 0 : null)
    const s = new Suivi([60, 60, 60], 440, false, reconnaitre)
    jouer(s, [60, 0.4, 1], [60.45, 0.1, 1], [60, 0.4, 3])
    expect(s.position).toBe(2)
  })

  it('toucher l’écran avance aussi, et on peut recommencer', () => {
    const s = new Suivi([60, 62])
    s.avancer()
    s.avancer()
    s.avancer()
    expect(s.position).toBe(2)
    expect(s.entendre(hz(60), 0.3)).toBe(false)
    s.recommencer()
    expect(s.position).toBe(0)
    expect(s.entendre(hz(60), 0.3)).toBe(true)
  })

  it('fini à l’oreille, la dernière note sonne encore : recommencer attend une nouvelle attaque (relecture du lot 25)', () => {
    const s = new Suivi([60, 62, 60])
    jouer(s, [60, 0.3, 3], [62, 0.3, 3], [60, 0.3, 3])
    expect(s.fini).toBe(true)
    s.recommencer()
    jouer(s, [60, 0.28, 10], [60, 0.2, 10])
    expect(s.position).toBe(0)
    jouer(s, [60, 0.6, 3])
    expect(s.position).toBe(1)
  })

  it('fini à l’oreille, puis le silence : après « Encore ! », la première note compte tout de suite', () => {
    const s = new Suivi([60, 62, 60])
    jouer(s, [60, 0.3, 3], [62, 0.3, 3], [60, 0.3, 3], [null, 0, 5])
    s.recommencer()
    expect(s.entendre(hz(60), 0.05)).toBe(true)
  })

  it('fini à l’écran, le vrai instrument commence par la même note : elle compte tout de suite', () => {
    const s = new Suivi([60, 62, 60])
    s.avancer()
    s.avancer()
    s.avancer()
    s.recommencer()
    expect(s.entendre(hz(60), 0.3)).toBe(true)
  })

  it('une note à l’oreille, la fin à l’écran, puis recommencer : la première compte tout de suite', () => {
    const s = new Suivi([60, 60])
    jouer(s, [60, 0.3, 3])
    s.avancer()
    s.recommencer()
    expect(s.entendre(hz(60), 0.3)).toBe(true)
  })

  it('une note touchée à l’écran, la même encore dans l’oreille : elle ne valide pas la suivante', () => {
    const s = new Suivi([60, 60])
    s.avancer()
    jouer(s, [60, 0.3, 5])
    expect(s.position).toBe(1)
  })

  // —— Lot 49 : la fausse note se dit au parent qui ne voit pas l'écran (#156) ——
  /** Combien de fausses notes confirmées pendant ces trames. */
  const fausses = (s: Suivi, ...trames: [number | null, number, number][]) => {
    let combien = 0
    for (const [midi, volume, n] of trames) for (let i = 0; i < n; i++) {
      s.entendre(midi === null ? null : hz(midi), volume)
      if (s.fausse) combien++
    }
    return combien
  }

  it('une fausse note tenue se signale une fois, un passage bref jamais', () => {
    expect(fausses(new Suivi([64, 62]), [65, 0.3, 40])).toBe(1)
    expect(fausses(new Suivi([64, 62]), [65, 0.3, 3], [67, 0.3, 3], [69, 0.3, 3])).toBe(0)
    expect(fausses(new Suivi([64, 62]), [65, 0.3, 10], [null, 0, 4], [65, 0.3, 10])).toBe(2)
  })

  it('ni la bonne note, ni la fin du morceau, ni le silence ne sont de fausses notes', () => {
    expect(fausses(new Suivi([64]), [null, 0, 10], [64, 0.3, 20], [null, 0, 5], [65, 0.3, 20])).toBe(0)
  })

  it('la note qu’on vient de réussir peut sonner longtemps, même entendue une octave plus haut : pas une faute', () => {
    expect(fausses(new Suivi([40, 64], undefined, true), [40, 0.3, 10], [40, 0.2, 20], [52, 0.15, 10], [null, 0, 1], [40, 0.1, 10])).toBe(0)
  })

  it('mais rejouée à la place de la suivante, elle est fausse : après un silence, ou d’une nouvelle attaque', () => {
    expect(fausses(new Suivi([67, 64]), [67, 0.3, 10], [null, 0, 4], [67, 0.3, 10])).toBe(1)
    expect(fausses(new Suivi([67, 64]), [67, 0.3, 5], [67, 0.1, 5], [67, 0.4, 10])).toBe(1)
  })

  it('clavier appris : un son qui ne ressemble à aucune touche n’est pas une fausse note', () => {
    expect(fausses(new Suivi([64], 440, false, () => null), [65, 0.3, 20])).toBe(0)
  })
})
