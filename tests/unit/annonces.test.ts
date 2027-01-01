import { estGrave } from '../../src/core/partition'
import { describe, expect, it } from 'vitest'
import { CALME, direAJouer, direFausse, Rafale } from '../../src/core/annonces'
import { CORDES } from '../../src/core/guitare'
import { MORCEAUX, notesDe } from '../../src/core/morceaux'

describe('ce qui se dit au lecteur d’écran pendant qu’on joue (#156)', () => {
  it('au clavier, le nom suffit ; le Do du haut se distingue de celui du bas', () => {
    expect(direAJouer(64, 'clavier')).toBe('À jouer : Mi')
    expect(direAJouer(60, 'clavier')).toBe('À jouer : Do')
    expect(direAJouer(72, 'clavier')).toBe('À jouer : Do aigu')
  })

  it('le Sol grave de Frère Jacques ne se confond pas avec l’aigu ; la corde de Sol, elle, reste « Sol »', () => {
    expect(notesDe(MORCEAUX.find((m) => m.id === 'frere-jacques')!).map((n) => n.midi)).toContain(55)
    expect(direAJouer(55, 'clavier')).toBe('À jouer : Sol grave')
    expect(direAJouer(67, 'clavier')).toBe('À jouer : Sol')
    expect(direAJouer(55, 'guitare')).toBe('À jouer : Sol, corde 3')
  })

  it('à la guitare, la corde est dite : les deux Mi ne se confondent pas', () => {
    expect(direAJouer(40, 'guitare')).toBe('À jouer : Mi grave, corde 6')
    expect(direAJouer(64, 'guitare')).toBe('À jouer : Mi, corde 1')
    expect(new Set(CORDES.map((c) => direAJouer(c.midi, 'guitare'))).size).toBe(6)
  })

  it('chaque note d’un morceau de guitare a sa corde', () => {
    for (const m of MORCEAUX.filter((x) => x.instrument === 'guitare')) for (const n of notesDe(m)) expect(direAJouer(n.midi, 'guitare')).toMatch(/, corde [1-6]$/)
  })

  it('une fausse note ne commence pas comme une bonne, et redit la note attendue', () => {
    expect(direFausse(67, 'clavier')).toBe('Pas celle-là. À jouer : Sol')
    // Au micro, instrument non appris : c'est peut-être la bonne touche d'un jouet faux.
    expect(direFausse(67, 'clavier', false)).toBe('J’entends une autre note. À jouer : Sol')
  })

  it('dix fausses notes de suite, une seule annonce ; après un calme ou une bonne note, on redit', () => {
    const r = new Rafale()
    expect(Array.from({ length: 10 }, (_, i) => r.nouvelle(i * 1000)).filter(Boolean)).toHaveLength(1)
    expect(r.nouvelle(9000 + CALME)).toBe(true)
    expect(r.nouvelle(9000 + CALME + 100)).toBe(false)
    r.oublier()
    expect(r.nouvelle(9000 + CALME + 200)).toBe(true)
  })
})

describe('estGrave : sous le Do du milieu (#205)', () => {
  it('le Si et le Sol d’en dessous sont graves, le Do du milieu non', () => {
    expect([55, 59, 60, 71].map(estGrave)).toEqual([true, true, false, false])
  })
})
