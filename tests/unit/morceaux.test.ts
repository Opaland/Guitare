import { describe, expect, it } from 'vitest'
import { CORDES } from '../../src/core/guitare'
import { MORCEAUX, morceau, notesDe, phrase, suivant } from '../../src/core/morceaux'
import { estTouchNoire, nom } from '../../src/core/notes'
import { ajouterEtoile, effacerEtoiles, lireEtoiles } from '../../src/core/progres'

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
  it('au clavier : seulement des touches blanches, du Do du milieu au La — jusqu’au Do aigu pour « Il était une bergère »', () => {
    for (const m of MORCEAUX.filter((x) => x.instrument === 'clavier')) {
      for (const n of notesDe(m)) {
        expect(estTouchNoire(n.midi), m.id).toBe(false)
        // Seule exception : le Sol grave de « ding, dang, dong » (revue du lot 3, Claire).
        if (m.id === 'frere-jacques' && n.midi === 55) continue
        expect(n.midi, m.id).toBeGreaterThanOrEqual(60)
        expect(n.midi, m.id).toBeLessThanOrEqual(m.id === 'il-etait-une-bergere' ? 72 : 69)
      }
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

  it('les chansons du lot 31 vont de la plus courte à la plus longue, avant la touche nouvelle', () => {
    const tailles = MORCEAUX.filter((m) => m.instrument === 'clavier' && m.niveau >= 10 && m.niveau <= 13)
      .sort((a, b) => a.niveau - b.niveau)
      .map((m) => notesDe(m).length)
    expect(tailles).toHaveLength(4)
    expect(tailles).toEqual([...tailles].sort((a, b) => a - b))
  })

  it('identifiants uniques, niveaux sans trou, et un « suivant » jusqu’au dernier', () => {
    expect(new Set(MORCEAUX.map((m) => m.id)).size).toBe(MORCEAUX.length)
    for (const instrument of ['clavier', 'guitare'] as const) {
      const niveaux = MORCEAUX.filter((m) => m.instrument === instrument).map((m) => m.niveau)
      expect(niveaux).toEqual(niveaux.map((_, i) => i + 1))
    }
    expect(suivant(morceau('coucou')!)?.id).toBe('mi-re-do')
    expect(suivant(morceau('frere-jacques')!)?.id).toBe('ode-a-la-joie')
    const lot31 = ['jai-du-bon-tabac', 'dodo-lenfant-do', 'ainsi-font', 'dansons-la-capucine', 'fais-dodo-colas', 'il-etait-une-bergere', 'le-bon-roi-dagobert']
    lot31.slice(1).forEach((id, i) => expect(suivant(morceau(lot31[i]!)!)?.id).toBe(id))
    expect(suivant(morceau('le-bon-roi-dagobert')!)).toBeUndefined()
    expect(suivant(morceau('grosse-voix-petite-voix')!)?.instrument).toBe('guitare')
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
})
