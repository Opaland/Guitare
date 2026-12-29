import { describe, expect, it } from 'vitest'
import { aConfirmer, compteRendu, direCorde, ecrireControle, ecrireEssai, effacerControle, ESSAI_VIDE, essaiCommence, lireControle, lireEssai, MesureDeCorde, peutEtreTropTendue, QUESTIONS_ESSAI, type Contexte, type Essai, type MesureCorde } from '../../src/core/essai'
import { CORDES } from '../../src/core/guitare'
import { ATTRIBUTION_PAR_DEFAUT, echanger, ecartEnCents, frequence, rang } from '../../src/core/notes'
import { TOUCHES_BLANCHES } from '../../src/core/piano'

const CONTEXTE: Contexte = { version: '9.9.9', appareil: 'Un navigateur', jouet: false, la: 440, controle: null, clavier: null, couleurs: ATTRIBUTION_PAR_DEFAUT }
/** Joue des trames d'affilée ; rend la première mesure. */
function trames(m: MesureDeCorde, hz: number | null, n: number, volume = 0): MesureCorde | null {
  for (let i = 0; i < n; i++) {
    const r = m.entendre(hz, volume)
    if (r) return r
  }
  return null
}
const faux = () => {
  const m = new Map<string, string>()
  return { m, s: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } }
}

describe('mesurer une corde', () => {
  it('écoute une seconde et demie, puis rend la fréquence', () => {
    const m = new MesureDeCorde()
    expect(m.etat).toBe('attente')
    expect(trames(m, 110, 30)).toBeNull()
    expect(m.etat).toBe('ecoute')
    expect(trames(m, 110, 5)).toEqual({ hz: 110 })
    expect(m.etat).toBe('silence')
  })
  it('l’attaque d’une corde pincée, trop haute, ne fausse pas la mesure (revue du lot 18)', () => {
    for (const depart of [60, 150]) {
      const m = new MesureDeCorde()
      let r: MesureCorde | null = null
      for (let i = 0; r === null; i++) r = m.entendre(frequence(40) * 2 ** ((depart * Math.exp((-i * 0.045) / 0.25)) / 1200))
      expect(Math.abs(ecartEnCents(r.hz!, 40)), `attaque à +${depart}`).toBeLessThan(8)
      // … et n'est pas prise pour une autre note : ce serait une fausse piste pour l'issue 21.
      expect(r.autres, `attaque à +${depart}`).toBeUndefined()
    }
  })
  it('un son bref est mesuré quand même, et noté bref', () => {
    const m = new MesureDeCorde()
    trames(m, 200, 9)
    expect(trames(m, null, 6)).toEqual({ hz: 200, court: true })
  })
  it('une octave qui saute est notée à côté (issue 21)', () => {
    const m = new MesureDeCorde()
    trames(m, 164.8, 8)
    const r = trames(m, 82.4, 40)!
    expect(r.hz).toBe(82.4)
    expect(r.autres).toEqual([164.8])
    // Une ou deux trames de travers ne sont pas une autre hauteur.
    trames(m, null, 6)
    trames(m, 300, 2)
    expect(trames(m, 82.4, 40)).toEqual({ hz: 82.4 })
    // Trois suffisent, à partir de quelques demi-tons : 5 oui, 2 non.
    for (const [ecart, vue] of [[5, true], [2, false]] as const) {
      trames(m, null, 6)
      trames(m, 110 * 2 ** (ecart / 12), 3)
      expect(trames(m, 110, 40)!.autres !== undefined, `${ecart} demi-tons`).toBe(vue)
    }
  })
  it('la même corde qui sonne encore ne compte pas pour la suivante ; après un silence, si', () => {
    const m = new MesureDeCorde()
    trames(m, 110, 40)
    expect(trames(m, 110, 100)).toBeNull()
    trames(m, null, 1)
    expect(trames(m, 110, 100)).toBeNull()
    trames(m, null, 6)
    expect(m.etat).toBe('attente')
    expect(trames(m, 110, 40)).toEqual({ hz: 110 })
  })
  it('prend le milieu de la seconde moitié, exactement', () => {
    const m = new MesureDeCorde()
    let r: MesureCorde | null = null
    for (let i = 0; r === null; i++) r = m.entendre(100 + i / 100)
    // Trente-trois trames : la moitié commence à la 17e (rang 16), son milieu est au rang 24.
    expect(r.hz).toBe(100.24)
  })
  it('bref ou non, et combien de silence termine un son : les bords', () => {
    for (const [n, court] of [[13, true], [14, false]] as const) {
      const m = new MesureDeCorde()
      trames(m, 110, n)
      expect(trames(m, null, 3)).toBeNull()
      expect(trames(m, null, 1), `${n} trames`).toEqual(court ? { hz: 110, court: true } : { hz: 110 })
      expect(m.etat).toBe('silence')
    }
    // Des trous qui ne se suivent pas ne terminent rien.
    const m = new MesureDeCorde()
    trames(m, 110, 5)
    expect(trames(m, null, 3)).toBeNull()
    trames(m, 110, 1)
    expect(trames(m, null, 3)).toBeNull()
    expect(m.etat).toBe('ecoute')
  })
  it('du bruit autour : la mesure est gardée, et dite moins sûre', () => {
    const m = new MesureDeCorde()
    trames(m, 110, 8, 0.1)
    expect(trames(m, null, 4, 0.1)).toEqual({ hz: 110, bruit: true })
    // Du bruit avant la corde, longtemps.
    trames(m, null, 6)
    trames(m, null, 8, 0.1)
    expect(trames(m, 110, 40)).toEqual({ hz: 110, bruit: true })
    // Le début d'un vrai pincement (la note se décide en trois trames) n'est pas du bruit.
    trames(m, null, 6)
    trames(m, null, 3, 0.1)
    expect(trames(m, 110, 40)).toEqual({ hz: 110 })
  })
  it('passer pendant un bourdon ou une note entamée : ce n’est pas « rien entendu »', () => {
    const m = new MesureDeCorde()
    trames(m, 110, 4)
    expect(m.passer()).toEqual({ hz: null, bruit: true })
    // Le bourdon continue : on attend toujours le silence.
    trames(m, 110, 20)
    expect(m.passer()).toEqual({ hz: null, bruit: true })
    trames(m, null, 6)
    expect(m.passer()).toEqual({ hz: null })
  })
  it('passer : « rien entendu » seulement si rien n’est arrivé', () => {
    const m = new MesureDeCorde()
    trames(m, null, 10, 0)
    expect(m.passer()).toEqual({ hz: null })
    trames(m, null, 6)
    trames(m, null, 3, 0.1)
    expect(m.passer()).toEqual({ hz: null, bruit: true })
  })
})

describe('ce que dit une corde', () => {
  const [mi, la] = [CORDES[0]!, CORDES[1]!]
  const dit = (c: typeof mi, midi: number) => direCorde(c, { hz: frequence(midi) })
  it('à sa note, près, plus bas, plus haut, à l’octave, ou muette', () => {
    expect(dit(la, 45)).toBe('La 1, à sa note (+0 centième)')
    // Même tolérance que l'accordeur : à 38 centièmes, ce n'est pas « à sa note » (revue du lot 18).
    expect(dit(la, 45.38)).toBe('La 1, près de sa note (+38 centièmes)')
    expect(dit(la, 42)).toBe('Fa♯ 1, 3 demi-tons plus bas que sa note')
    expect(dit(la, 46)).toBe('La♯ 1, 1 demi-ton plus haut que sa note')
    expect(dit(mi, 52)).toContain('1 octave trop haut (le micro peut se tromper d’octave)')
    expect(dit(mi, 64)).toContain('2 octaves trop haut')
    expect(direCorde(mi, { hz: null })).toBe('rien entendu')
    expect(direCorde(mi, { hz: null, bruit: true })).toContain('un son, mais aucune note')
    expect(direCorde(mi, { hz: 82.4, court: true, autres: [164.8] })).toContain('son très bref, mesure moins sûre ; entendu aussi Mi 2 (164,8 Hz)')
  })
  it('trop haute : ne plus la tendre ; et jamais de consigne pour tourner une mécanique (règle 4)', () => {
    expect(dit(la, 47)).toContain('ne la tendez plus')
    // Le même seuil que l'alerte de l'accordeur, 120 centièmes.
    expect(dit(la, 46.1)).not.toContain('tend')
    expect(dit(la, 46.3)).toContain('ne la tendez plus')
    for (const c of CORDES) for (let midi = 30; midi < 90; midi += 0.5) expect(dit(c, midi).replace('peut-être trop tendue, ne la tendez plus', '')).not.toMatch(/tend|tourn|détend|serr/i)
  })
  it('très loin de sa note, on demande si c’était bien elle', () => {
    expect(aConfirmer(mi, { hz: 220 })).toBe(true)
    expect(aConfirmer(mi, { hz: frequence(47.5) })).toBe(true)
    expect(aConfirmer(mi, { hz: frequence(46.5) })).toBe(false)
    expect(aConfirmer(mi, { hz: frequence(36) })).toBe(false)
    expect(aConfirmer(mi, { hz: null })).toBe(false)
  })
})

describe('le compte rendu', () => {
  const essai: Essai = { cordes: [{ hz: frequence(40) }, { hz: null }], reponses: { duree: 'Moins de 5 minutes' }, champs: { longueur: '48' } }
  it('dit ce qui a été fait et ce qui ne l’a pas été', () => {
    const t = compteRendu(essai, CONTEXTE)
    expect(t).toContain('Corde 6 (la plus grosse) : 82,4 Hz, Mi 1, à sa note')
    expect(t).toContain('Corde 5 (la 2e en partant de la grosse) : rien entendu')
    expect(t.match(/pas mesurée/g)).toHaveLength(4)
    expect(t).toContain('Longueur de corde : 48 cm')
    expect(t).toContain('Modèle : pas donné')
    expect(t).toContain('Durée d’une séance : Moins de 5 minutes')
    expect(t.match(/pas répondu/g)).toHaveLength(QUESTIONS_ESSAI.length - 1)
  })
  it('une valeur d’origine n’est jamais donnée pour une mesure (revue du lot 18)', () => {
    const t = compteRendu(ESSAI_VIDE, CONTEXTE)
    expect(t).toContain('Contrôle : pas fait')
    expect(t).toContain('Guitare accordée sur le piano : non')
    expect(t).toContain('Couleurs : celles de l’application, jamais changées')
    expect(t).not.toMatch(/440|Do rouge/)
  })
  it('reprend le contrôle du piano, ses couleurs, la guitare-jouet et la panne du micro', () => {
    const controle = TOUCHES_BLANCHES.map((m) => ({ demandee: rang(m), hz: frequence(m + 0.3) }))
    const t = compteRendu({ ...ESSAI_VIDE, panne: 'Le micro est refusé' }, { ...CONTEXTE, jouet: true, controle, couleurs: echanger(ATTRIBUTION_PAR_DEFAUT, 'La', 'rose') })
    expect(t).toContain('Contrôle : Le clavier est un peu trop haut partout')
    expect(t.match(/\+30 centièmes/g)).toHaveLength(7)
    expect(t).toContain('notée comme un jouet')
    expect(t).toContain('Clavier appris tel qu’il est : non')
    const u = compteRendu(ESSAI_VIDE, { ...CONTEXTE, la: 446.5, clavier: { hz: controle.map((c) => c.hz) } })
    expect(u).toContain('Clavier appris tel qu’il est : oui')
    expect(u).toContain('Guitare accordée sur le piano : oui, La à 446,5 Hz')
    expect(t).toContain('La rose')
    expect(t).toContain('Micro : Le micro est refusé')
  })
  it('aucune question n’envoie à l’accordeur, qui dirait « tendez »', () => {
    for (const q of QUESTIONS_ESSAI) {
      expect(q.texte).not.toMatch(/accordeur/i)
      for (const [route] of q.liens ?? []) expect(route).not.toMatch(/^guitare/)
    }
  })
})

describe('garder l’essai', () => {
  it('se garde et se relit ; un stockage abîmé ne casse rien', () => {
    const { m, s } = faux()
    const e: Essai = { cordes: [{ hz: 82.4, autres: [164.8] }, { hz: null, bruit: true }], reponses: { micro: 'Oui' }, champs: { telephone: 'x' }, panne: 'Le micro est refusé' }
    expect(ecrireEssai(e, s)).toBe(true)
    expect(lireEssai(s)).toEqual(e)
    for (const abime of ['{', '3', '{"cordes":[1]}', '{"cordes":[{"hz":"a"}]}', '{"cordes":[{"hz":-1}]}', '{"cordes":[{"hz":1,"autres":["a"]}]}', JSON.stringify({ cordes: Array(7).fill({ hz: 1 }) })]) {
      m.set('doremi.essai', abime)
      expect(lireEssai(s), abime).toEqual(ESSAI_VIDE)
    }
    m.set('doremi.essai', '{"cordes":[],"reponses":{"micro":"<b>","autre":"Oui"},"champs":{"autre":"x","longueur":3}}')
    expect(lireEssai(s)).toEqual(ESSAI_VIDE)
    expect(ecrireEssai(ESSAI_VIDE, s)).toBe(true)
    expect(m.size).toBe(0)
    expect(essaiCommence({ ...ESSAI_VIDE, panne: 'x' })).toBe(true)
  })
  it('dit quand le navigateur refuse', () => {
    expect(ecrireEssai({ ...ESSAI_VIDE, panne: 'x' }, { setItem() { throw new Error('plein') }, removeItem() {} })).toBe(false)
  })
  it('le contrôle du clavier se garde entier, ou pas du tout', () => {
    const { m, s } = faux()
    const mesures = TOUCHES_BLANCHES.map((t) => ({ demandee: rang(t), hz: frequence(t) }))
    ecrireControle(mesures, s)
    expect(lireControle(s)).toEqual(mesures)
    effacerControle(s)
    expect(lireControle(s)).toBeNull()
    for (const abime of ['[1,2]', '{', 'null', '[1,2,3,4,5,6,"a"]']) {
      m.set('doremi.controle', abime)
      expect(lireControle(s), abime).toBeNull()
    }
  })
})

describe('l’alerte d’une corde trop tendue (#135, règle 4)', () => {
  it('elle se lève exactement quand la phrase dit de ne plus tendre', () => {
    for (const corde of CORDES) {
      for (let cents = -1400; cents <= 1400; cents += 10) {
        const m = { hz: frequence(corde.midi) * 2 ** (cents / 1200) }
        expect(peutEtreTropTendue(corde, m), `corde ${corde.numero}, ${cents}`).toBe(direCorde(corde, m).includes('ne la tendez plus'))
      }
      expect(peutEtreTropTendue(corde, { hz: frequence(corde.midi + 3) })).toBe(true)
      expect(peutEtreTropTendue(corde, { hz: frequence(corde.midi) })).toBe(false)
      expect(peutEtreTropTendue(corde, { hz: null })).toBe(false)
    }
  })
})
