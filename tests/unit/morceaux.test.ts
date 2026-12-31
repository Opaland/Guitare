import { describe, expect, it } from 'vitest'
import { CORDES } from '../../src/core/guitare'
import { apercuDe, effort, MORCEAUX, morceau, notesDe, phrase, ranger, suivant } from '../../src/core/morceaux'
import { estTouchNoire, nom, PIANO_DE_LA_FAMILLE } from '../../src/core/notes'
import { ajouterEtoile, ajouterEtoileDuJeu, effacerEtoiles, lireEtoiles, lireEtoilesDuJeu } from '../../src/core/progres'

const noms = (id: string) => notesDe(morceau(id)!).map((n) => nom(n.midi)).join(' ')
const temps = (id: string) => morceau(id)!.lignes.map((l) => l.reduce((a, n) => a + n.temps, 0))

describe('écriture des phrases', () => {
  it('lit les notes, les longues et les courtes', () => {
    expect(phrase('do+')).toEqual([{ midi: 60, temps: 1.5 }])
    expect(phrase('do re- mi. sol--')).toEqual([
      { midi: 60, temps: 1 },
      { midi: 62, temps: 2 },
      { midi: 64, temps: 0.5 },
      { midi: 67, temps: 4 },
    ])
  })
  it('refuse une note inconnue plutôt que de l’inventer', () => {
    expect(() => phrase('do ut mi')).toThrow(/ut/)
  })
})

describe('les mélodies traditionnelles sont les bonnes', () => {
  it('Au clair de la lune (première phrase)', () => {
    expect(noms('au-clair-de-la-lune')).toBe('Do Do Do Ré Mi Ré Do Mi Ré Ré Do')
    // « Au clair de la » : quatre noires ; « lu-ne » : deux blanches.
    expect(temps('au-clair-de-la-lune')).toEqual([4, 4, 4, 4])
  })
  it('Ah ! vous dirai-je, maman (première partie)', () => {
    expect(noms('ah-vous-dirai-je-maman')).toBe('Do Do Sol Sol La La Sol Fa Fa Mi Mi Ré Ré Do')
    expect(temps('ah-vous-dirai-je-maman')).toEqual([4, 4, 4, 4])
  })
  it('Frère Jacques, chaque phrase deux fois', () => {
    const l = morceau('frere-jacques')!.lignes.map((ligne) => ligne.map((n) => nom(n.midi)).join(' '))
    expect(l).toEqual(['Do Ré Mi Do', 'Do Ré Mi Do', 'Mi Fa Sol', 'Mi Fa Sol', 'Sol La Sol Fa Mi Do', 'Sol La Sol Fa Mi Do', 'Do Sol Do', 'Do Sol Do'])
    expect(temps('frere-jacques')).toEqual([4, 4, 4, 4, 4, 4, 4, 4])
  })
  it('Je descends l’escalier (Mi Ré Do)', () => {
    expect(noms('mi-re-do')).toBe('Mi Ré Do Mi Ré Do Do Do Do Do Ré Ré Ré Ré Mi Ré Do')
    expect(temps('mi-re-do')).toEqual([4, 4, 4, 4])
  })
})

describe('adaptés à 4 ans', () => {
  it('au clavier : seulement des touches blanches, du Do du milieu au La ; les airs qui en sortent sont connus, et tiennent sur le piano de la famille', () => {
    /** Les touches hors de la première main : au-dessous du Do (l'autre Si ou l'autre Sol marche aussi), ou au-dessus du La. */
    const HORS_DE_LA_MAIN: Record<string, number[]> = {
      'frere-jacques': [55], 'sur-le-pont-davignon': [55, 59], 'mon-beau-sapin': [55, 59], 'savez-vous-planter-les-choux': [59, 72],
      'il-etait-une-bergere': [72], 'une-souris-verte': [71, 72, 74], 'une-poule-sur-un-mur': [71, 72, 74, 76],
      'il-etait-un-petit-navire': [71, 72, 74, 76], 'douce-nuit': [71, 72, 74, 76, 77],
    }
    for (const m of MORCEAUX.filter((x) => x.instrument === 'clavier')) {
      const midis = [...new Set(notesDe(m).map((n) => n.midi))].sort((a, b) => a - b)
      for (const midi of midis) expect(estTouchNoire(midi), m.id).toBe(false)
      expect(midis.filter((midi) => midi < 60 || midi > 69), m.id).toEqual(HORS_DE_LA_MAIN[m.id] ?? [])
      // La dernière blanche du piano de la famille est le Fa aigu.
      expect(midis.at(-1), m.id).toBeLessThanOrEqual(PIANO_DE_LA_FAMILLE.at(-1)!.midi)
      // Une note sous le Do n'est pas sur tous les petits claviers : le parent lit quoi faire.
      // Une note au-dessus du Do aigu non plus : la même, une octave plus bas, marche aussi.
      if (midis.at(-1)! > 72) expect(m.pourLeParent, m.id).toMatch(/la même note plus à gauche marche aussi/)
      if (midis[0]! < 60) expect(m.pourLeParent, m.id).toMatch(/si le clavier ne (l’a|les a) pas/)
    }
  })

  it('Frère Jacques : « ding, dang, dong » descend au Sol grave, une quarte sous le Do', () => {
    const fin = morceau('frere-jacques')!.lignes[7]!.map((n) => n.midi)
    expect(fin).toEqual([60, 55, 60])
  })

  it('à la guitare : seulement des cordes à vide, rien à appuyer', () => {
    const aVide = new Set(CORDES.map((c) => c.midi))
    for (const m of MORCEAUX.filter((x) => x.instrument === 'guitare')) for (const n of notesDe(m)) expect(aVide.has(n.midi), m.id).toBe(true)
  })

  it('le tout premier morceau de chaque instrument n’a que deux notes différentes', () => {
    for (const instrument of ['clavier', 'guitare'] as const) {
      const premier = MORCEAUX.find((m) => m.instrument === instrument && m.niveau === 1)!
      expect(new Set(notesDe(premier).map((n) => n.midi)).size).toBe(2)
    }
  })

  it('la difficulté monte doucement : jamais plus de trois notes nouvelles d’un niveau au suivant', () => {
    for (const instrument of ['clavier', 'guitare'] as const) {
      const connues = new Set<number>()
      for (const m of MORCEAUX.filter((x) => x.instrument === instrument).sort((a, b) => a.niveau - b.niveau)) {
        const nouvelles = new Set(notesDe(m).map((n) => n.midi).filter((x) => !connues.has(x)))
        expect(nouvelles.size, m.id).toBeLessThanOrEqual(3)
        nouvelles.forEach((x) => connues.add(x))
      }
    }
  })

  it('pas plus de huit notes par ligne, et un mot pour le parent partout', () => {
    for (const m of MORCEAUX) {
      for (const l of m.lignes) expect(l.length, m.id).toBeLessThanOrEqual(8)
      expect(m.pourLeParent.length, m.id).toBeGreaterThan(40)
    }
  })

  it('aucun morceau court, lent et sur quatre touches au plus ne vient après un morceau de 40 notes ou plus (#145)', () => {
    const clavier = MORCEAUX.filter((m) => m.instrument === 'clavier')
    const longs = clavier.filter((m) => notesDe(m).length >= 40)
    const simples = clavier.filter((m) => notesDe(m).length <= 30 && m.tempo <= 90 && new Set(notesDe(m).map((n) => n.midi)).size <= 4)
    expect(longs).toHaveLength(11)
    expect(simples.map((m) => m.id)).toEqual(['coucou', 'mi-re-do', 'au-clair-de-la-lune', 'dodo-lenfant-do', 'dansons-la-capucine'])
    for (const s of simples) for (const l of longs) expect(s.niveau, `${s.titre}, avant ${l.titre}`).toBeLessThan(l.niveau)
  })

  it('l’effort compte un point par note à apprendre, touche d’étendue, saut et note à la seconde', () => {
    const essai = (tempo: number, ...lignes: string[]) => effort({ ...morceau('coucou')!, tempo, lignes: lignes.map(phrase) })
    // Trois notes, trois touches voisines, trois notes en trois secondes.
    expect(essai(60, 'do re mi')).toBeCloseTo(3 + 3 + 0 + 1)
    expect(essai(120, 'do re mi'), 'plus vite').toBeCloseTo(3 + 3 + 0 + 2)
    expect(essai(60, 'do re sol'), 'plus large, avec un saut').toBeCloseTo(3 + 5 + 1 + 1)
    expect(essai(60, 'do re mi', 'do re mi'), 'une ligne répétée ne s’apprend qu’une fois').toBeCloseTo(3 + 3 + 0 + 1)
    expect(essai(60, 'do re mi', 'mi re do'), 'une ligne de plus').toBeCloseTo(6 + 3 + 0 + 1)
    expect(essai(60, 'la si do2'), 'deux touches de la seconde rangée').toBeCloseTo(3 + 3 + 0 + 1 + 6)
    // Du Sol grave au La : neuf touches blanches.
    expect(effort(morceau('frere-jacques')!)).toBeCloseTo(16 + 9 + 4 + 1.4)
  })

  it('l’ordre de la liste suit l’effort au clavier, puis à la guitare le nombre de cordes et la longueur', () => {
    const efforts = MORCEAUX.filter((m) => m.instrument === 'clavier').map(effort)
    expect(efforts).toEqual([...efforts].sort((a, b) => a - b))
    expect(MORCEAUX.map((m) => m.id)).toEqual([
      'coucou', 'mi-re-do', 'au-clair-de-la-lune', 'dodo-lenfant-do', 'a-paris-petit-cheval-gris', 'ah-vous-dirai-je-maman',
      'ode-a-la-joie', 'frere-jacques', 'dansons-la-capucine', 'ainsi-font', 'jai-du-bon-tabac', 'vive-le-vent',
      'il-court-le-furet', 'sur-le-pont-davignon', 'fais-dodo-colas', 'savez-vous-planter-les-choux', 'une-poule-sur-un-mur', 'mon-beau-sapin',
      'a-la-claire-fontaine', 'le-bon-roi-dagobert', 'il-etait-une-bergere', 'une-souris-verte', 'douce-nuit', 'il-etait-un-petit-navire',
      'grosse-voix-petite-voix', 'escalier-trois-cordes', 'petit-train',
    ])
  })

  it('le rangement ne doit rien à l’ordre du recueil ; à la guitare, les cordes comptent avant la longueur', () => {
    expect(ranger([...MORCEAUX].reverse())).toEqual(MORCEAUX)
    // Deux cordes, mais plus long que tous : il reste avant ceux de trois cordes.
    const deuxVoix = morceau('grosse-voix-petite-voix')!
    const long = { ...deuxVoix, id: 'long', lignes: Array.from({ length: 10 }, () => deuxVoix.lignes[0]!) }
    expect(ranger([long, morceau('petit-train')!, morceau('escalier-trois-cordes')!, deuxVoix]).map((m) => m.id)).toEqual(['grosse-voix-petite-voix', 'long', 'escalier-trois-cordes', 'petit-train'])
  })

  it('identifiants uniques, niveaux sans trou, et un « suivant » jusqu’au dernier', () => {
    expect(new Set(MORCEAUX.map((m) => m.id)).size).toBe(MORCEAUX.length)
    for (const instrument of ['clavier', 'guitare'] as const) {
      const niveaux = MORCEAUX.filter((m) => m.instrument === instrument).map((m) => m.niveau)
      expect(niveaux).toEqual(niveaux.map((_, i) => i + 1))
    }
    expect(suivant(morceau('coucou')!)?.id).toBe('mi-re-do')
    for (const instrument of ['clavier', 'guitare'] as const) {
      const liste = MORCEAUX.filter((m) => m.instrument === instrument)
      liste.forEach((m, i) => expect(suivant(m)?.id, m.id).toBe(liste[i + 1]?.id))
    }
    expect(suivant(morceau('il-etait-un-petit-navire')!)).toBeUndefined()
    expect(suivant(morceau('grosse-voix-petite-voix')!)?.instrument).toBe('guitare')
  })
})

describe('l’aperçu de la liste', () => {
  it('cinq notes, six pour « Le furet » et « Il était une bergère » : jamais deux débuts pareils', () => {
    const debuts = MORCEAUX.map((m) => apercuDe(m))
    expect(new Set(debuts.map((d) => d.map((n) => n.midi).join(' '))).size).toBe(MORCEAUX.length)
    expect(MORCEAUX.filter((_, i) => debuts[i]!.length !== 5).map((m) => [m.id, apercuDe(m).length])).toEqual([['il-court-le-furet', 6], ['il-etait-une-bergere', 6]])
  })
})

describe('étoiles', () => {
  const faux = () => {
    const m = new Map<string, string>()
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
  }
  it('une étoile par morceau terminé, gardées, effaçables', () => {
    const s = faux()
    expect(lireEtoiles(s)).toEqual({})
    expect(ajouterEtoile('coucou', s)).toBe(1)
    expect(ajouterEtoile('coucou', s)).toBe(2)
    expect(lireEtoiles(s)).toEqual({ coucou: 2 })
    effacerEtoiles(s)
    expect(lireEtoiles(s)).toEqual({})
  })
  it('ignore un stockage abîmé', () => {
    const s = faux()
    s.setItem('doremi.etoiles', '{"coucou":"beaucoup","x":-1,"ok":3}')
    expect(lireEtoiles(s)).toEqual({ ok: 3 })
    s.setItem('doremi.etoiles', 'pas du json')
    expect(lireEtoiles(s)).toEqual({})
  })
  it('celles des jeux d’oreille : un compte par jeu, à part de celles des morceaux, effacées avec elles (#178)', () => {
    const s = faux()
    ajouterEtoile('coucou', s)
    expect(lireEtoilesDuJeu('echo', s)).toBe(0)
    expect(ajouterEtoileDuJeu('echo', s)).toBe(1)
    expect(ajouterEtoileDuJeu('echo', s)).toBe(2)
    expect(ajouterEtoileDuJeu('voix', s)).toBe(1)
    expect((['voix', 'echo', 'tambour'] as const).map((j) => lireEtoilesDuJeu(j, s))).toEqual([1, 2, 0])
    // Le compte des morceaux, que la séance du jour lit, ne bouge pas.
    expect(s.getItem('doremi.etoiles')).toBe('{"coucou":1}')
    effacerEtoiles(s)
    expect((['voix', 'echo', 'tambour'] as const).map((j) => lireEtoilesDuJeu(j, s))).toEqual([0, 0, 0])
    expect(lireEtoiles(s)).toEqual({})
  })
  it('jeux d’oreille : une donnée illisible vaut zéro, et l’étoile suivante la répare (#178)', () => {
    for (const abimee of ['pas du json', 'null', '[3]', '"12"', '{"echo":"beaucoup"}', '{"echo":-4}', '{"echo":1.5}']) {
      const s = faux()
      s.setItem('doremi.etoiles-jeux', abimee)
      expect(lireEtoilesDuJeu('echo', s), abimee).toBe(0)
      expect(ajouterEtoileDuJeu('echo', s), abimee).toBe(1)
      expect(lireEtoilesDuJeu('echo', s), abimee).toBe(1)
    }
  })
})

describe('les conseils au parent disent vrai (lot 69)', () => {
  const conseil = (id: string) => morceau(id)!.pourLeParent
  const lignesEnNotes = (id: string) => morceau(id)!.lignes.map((l) => l.map((n) => `${nom(n.midi)}${n.midi} ${n.temps}`).join(' '))
  /** Les noms des touches d'une ligne, sans redite de suite. */
  const touches = (id: string, ligne: number) => morceau(id)!.lignes[ligne - 1]!.map((n) => nom(n.midi)).filter((x, i, l) => x !== l[i - 1])
  const foisLaPremiere = (id: string) => lignesEnNotes(id).filter((l, _, toutes) => l === toutes[0]).length

  it('« l’autre Si » montre bien un Si, et l’air a cette note sous le Do', () => {
    let vus = 0
    for (const m of MORCEAUX) {
      const sousLeDo = new Set(notesDe(m).filter((n) => n.midi < 60).map((n) => nom(n.midi)))
      for (const [, dit, montre] of m.instrument === 'clavier' ? m.pourLeParent.matchAll(/l’autre (?:(\S+) \()?\{([^}]+)\}/g) : []) {
        vus++
        if (dit) expect(montre, m.id).toBe(dit)
        expect([...sousLeDo], m.id).toContain(montre)
      }
    }
    expect(vus).toBeGreaterThanOrEqual(5)
  })

  it('le cheval gris : quatre touches, et deux premières lignes pareilles', () => {
    const id = 'a-paris-petit-cheval-gris'
    const midis = [...new Set(notesDe(morceau(id)!).map((n) => n.midi))].sort((a, b) => a - b)
    expect(conseil(id)).toContain(`Quatre touches voisines : ${midis.map((m) => `{${nom(m)}}`).join(', ')}.`)
    expect(foisLaPremiere(id)).toBe(2)
  })

  it('la poule : du Sol au Mi aigu, lignes 1 et 3, 2 et 4 pareilles', () => {
    const id = 'une-poule-sur-un-mur'
    const midis = notesDe(morceau(id)!).map((n) => n.midi)
    expect([Math.min(...midis), Math.max(...midis)]).toEqual([67, 76])
    expect(conseil(id)).toContain('du {Sol} au Mi aigu')
    const l = lignesEnNotes(id)
    expect([l[0], l[1]]).toEqual([l[2], l[3]])
  })

  it('le furet : « le furet du bois » descend et remonte, une touche après l’autre', () => {
    const l = touches('il-court-le-furet', 2)
    expect(l).toEqual(['Fa', 'Mi', 'Ré', 'Do', 'Ré', 'Mi', 'Fa'])
    expect(conseil('il-court-le-furet')).toContain(`descend de {${l[0]}} à {${l[3]}} et remonte`)
  })

  it('douce nuit : la première ligne et le nombre de ses retours', () => {
    expect(foisLaPremiere('douce-nuit')).toBe(4)
    expect(conseil('douce-nuit')).toContain(`La première ligne, ${touches('douce-nuit', 1).map((x) => `{${x}}`).join(', ')}, revient quatre fois`)
  })

  it('le petit navire : « ohé, ohé » n’a que le Si et le Ré aigu', () => {
    for (const ligne of [10, 14]) {
      expect(morceau('il-etait-un-petit-navire')!.paroles![ligne - 1]).toBe('O- hé, o- hé,')
      expect(morceau('il-etait-un-petit-navire')!.lignes[ligne - 1]!.map((n) => n.midi)).toEqual([71, 74, 71, 74])
    }
    expect(conseil('il-etait-un-petit-navire')).toContain('le {Si} et le Ré aigu, l’une après l’autre')
  })

  it('la souris verte : le Sol revient le plus, la première ligne quatre fois, et six Sol à la fin', () => {
    const id = 'une-souris-verte'
    const midis = notesDe(morceau(id)!).map((n) => n.midi)
    const fois = (m: number) => midis.filter((x) => x === m).length
    for (const m of new Set(midis)) if (m !== 67) expect(fois(67)).toBeGreaterThan(fois(m))
    expect(foisLaPremiere(id)).toBe(4)
    expect(morceau(id)!.lignes[9]!.map((n) => n.midi)).toEqual([67, 67, 67, 67, 67, 67, 69])
    expect(conseil(id)).toContain('le plus est le {Sol}. La première ligne revient quatre fois')
  })

  it('le pont d’Avignon : deux touches à la première ligne, quatre fois', () => {
    expect(conseil('sur-le-pont-davignon')).toContain(`deux touches, ${touches('sur-le-pont-davignon', 1).map((x) => `{${x}}`).join(' et ')}, et revient quatre fois`)
    expect(foisLaPremiere('sur-le-pont-davignon')).toBe(4)
  })

  it('le sapin : trois ou quatre notes par ligne, la fin comme le début', () => {
    const l = lignesEnNotes('mon-beau-sapin')
    expect(l.slice(8)).toEqual(l.slice(0, 4))
    for (const ligne of morceau('mon-beau-sapin')!.lignes) expect([3, 4]).toContain(ligne.length)
  })
})
