import { afterEach, describe, expect, it } from 'vitest'
import { MORCEAUX, morceau, notesDe } from '../../src/core/morceaux'
import { CORDES } from '../../src/core/guitare'
import { couleur, direCouleurs, PIANO_DE_LA_FAMILLE, utiliserReperes, type Reperes } from '../../src/core/notes'
import { accord, type Accord } from '../../src/core/accords'
import { seanceEnsuite } from '../../src/core/ensuite'
import { derniereActivite, effacerSeances, etapesALire, finirPourAujourdhui, jour, lireDerniere, lireSeancesFaites, marquerSeance, programme, seanceDuJour, SEANCES, seancesPour, direMateriel, type Objet, type Seance } from '../../src/core/seances'

const ROUTES_FIXES = ['guitare', 'piano', 'morceaux', 'accords', 'accords/mim/guitare', 'parents/gommettes', 'parents/gommettes-guitare', 'oreille', 'oreille/echo', 'oreille/tambour']

/** Tout ce que « Il vous faut » écrit. */
const materiel = (s: Pick<Seance, 'materiel'>) => s.materiel.map((c) => c.texte).join('. ')

describe('les séances de cinq minutes', () => {
  it('le matériel annonce toute gommette de guitare que l’écran montre, à la séance où elle sert (revue globale, Cl2)', () => {
    const annoncees = new Set<number>()
    for (const s of SEANCES) {
      const nouvelles = s.materiel.flatMap((c) => c.notes ?? [])
      // Les gommettes du clavier ne sont pas sur le chevalet.
      const surLaGuitare = /guitare/i.test(materiel(s))
      if (surLaGuitare) for (const n of nouvelles) annoncees.add(n)
      for (const e of s.etapes) {
        const m = e.route?.startsWith('morceaux/') ? morceau(e.route.slice('morceaux/'.length)) : undefined
        if (m?.instrument !== 'guitare') continue
        // La plus grosse corde compte à part : c'est l'ours, sa gommette a des oreilles.
        for (const n of notesDe(m)) expect([...annoncees], `séance ${s.numero}, ${m.titre} : gommette ${couleur(n.midi).nom}`).toContain(n.midi)
      }
      // Et l'on colle avant de jouer : la séance qui annonce des gommettes a une étape « Voir où coller ».
      if (nouvelles.length > 0) expect(s.etapes.some((e) => e.route === (surLaGuitare ? 'parents/gommettes-guitare' : 'parents/gommettes')), `séance ${s.numero}`).toBe(true)
    }
    expect([...annoncees].sort((x, y) => x - y)).toEqual([CORDES[0]!.midi, 55, 59, 64])
    expect(materiel(SEANCES[2]!)).toContain('dessinez deux oreilles')
  })

  it('le dessin montre ce que dit le mot, et rien d’autre (lot 65)', () => {
    const MOTS = { telephone: /téléphone|écran/i, clavier: /^Le clavier/, guitare: /guitare/i, public: /public/ } as const
    for (const jouet of [false, true]) for (const reperes of ['piano', 'gommettes'] as const) for (const decale of [false, true]) for (const s of seancesPour(jouet, reperes, decale)) {
      for (const c of s.materiel) {
        const qui = `séance ${s.numero} : ${c.texte}`
        // Un dessin ou des gommettes, jamais une case vide ; et court : c'est un mot sous une image.
        expect((c.dessins?.length ?? 0) > 0, qui).toBe(c.notes === undefined)
        expect(c.texte.length, qui).toBeLessThanOrEqual(80)
        expect(/gommettes/.test(c.texte), qui).toBe(c.notes !== undefined)
        for (const [objet, mot] of Object.entries(MOTS)) if (!c.notes) expect(c.dessins!.includes(objet as Objet), `${qui} : ${objet}`).toBe(mot.test(c.texte))
      }
    }
    expect(direMateriel(SEANCES[2]!.materiel)).toBe('la guitare, accordée avant ; deux gommettes : sur l’une, dessinez deux oreilles')
  })

  it('toute séance avec la guitare rappelle de l’accorder avant (étude, E19)', () => {
    const avecGuitare = SEANCES.filter((s) => /guitare/i.test(materiel(s)))
    expect(avecGuitare.map((s) => s.numero)).toEqual([3, 5, 7, 8])
    for (const s of avecGuitare) expect(materiel(s), `séance ${s.numero}`).toMatch(/accordée (avant|juste avant)/)
  })

  it('huit séances numérotées de 1 à 8, deux à trois étapes chacune', () => {
    expect(SEANCES.map((s) => s.numero)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    for (const s of SEANCES) {
      expect(s.etapes.length, s.titre).toBeGreaterThanOrEqual(2)
      expect(s.etapes.length, s.titre).toBeLessThanOrEqual(3)
    }
  })

  it('guitare-jouet : aucune séance ne demande d’accorder ni de jouer sur la vraie guitare, et deux mènent aux jeux d’oreille (revue de Tonton Marc)', () => {
    const liste = seancesPour(true)
    expect(liste.map((s) => s.numero)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    for (const s of liste) {
      expect(s.etapes.length, s.titre).toBeGreaterThanOrEqual(2)
      expect(s.etapes.length, s.titre).toBeLessThanOrEqual(3)
      expect(materiel(s), s.titre).not.toMatch(/accord/)
      // La seule guitare dont on parle est le jouet.
      for (const t of [materiel(s), ...s.etapes.map((e) => e.texte)]) expect(t.replace(/guitare-jouet|n’importe quelle guitare/gi, ''), s.titre).not.toMatch(/guitare|[Tt]endez/)
      for (const e of s.etapes) {
        expect(e.route, s.titre).not.toBe('guitare')
        expect(e.route ?? '', s.titre).not.toMatch(/\/guitare$/)
        expect(e.texte, s.titre).not.toMatch(/[Aa]ccordez|vraie guitare|chevalet/)
      }
    }
    // La séance 6 finit par l'ours et l'oiseau, avec ou sans vraie guitare.
    for (const l of [liste, SEANCES]) expect(l[5]!.etapes.at(-1)!.route).toBe('oreille')
    expect(liste[2]!.etapes.map((e) => e.route)).toContain('oreille')
    expect(liste[4]!.etapes.map((e) => e.route)).toContain('oreille/echo')
    // Avec une vraie guitare, rien ne change — et les séances 3, 5, 7 et 8 la demandent bien accordée.
    expect(seancesPour(false, 'gommettes')).toBe(SEANCES)
    expect(SEANCES.filter((s) => /accordée/.test(materiel(s))).map((s) => s.numero)).toEqual([3, 5, 7, 8])
    // Le programme suit la liste de la famille : séance 3 à faire, c'est la version sans accordage.
    const p = programme([1, 2], null, '2026-12-27', liste)
    expect(p).toMatchObject({ quoi: 'a-faire', seance: { numero: 3 } })
    expect(p.quoi === 'a-faire' && materiel(p.seance)).toMatch(/guitare-jouet, comme elle est/)
  })

  it('une séance au moins mène aux jeux d’oreille, même avec une vraie guitare', () => {
    expect(SEANCES.flatMap((s) => s.etapes.map((e) => e.route))).toContain('oreille')
    // Le tambour prépare la ligne rapide de la séance 4.
    expect(SEANCES[3]!.etapes.find((e) => /plus vite/.test(e.texte))!.route).toBe('oreille/tambour')
  })

  it('chaque lien mène à un écran ou à un morceau qui existe', () => {
    for (const s of [...SEANCES, ...seancesPour(true)]) {
      for (const e of s.etapes) {
        if (!e.route) continue
        expect(e.bouton, `${s.titre} : un lien a un bouton`).toBeTruthy()
        if (e.route.startsWith('morceaux/')) expect(morceau(e.route.slice(9)), e.route).toBeDefined()
        else expect(ROUTES_FIXES, e.route).toContain(e.route)
      }
    }
  })

  it('la séance du premier accord ouvre bien le Mi mineur à la guitare (revue du lot 4)', () => {
    const etape = SEANCES[4]!.etapes.find((e) => e.route?.startsWith('accords/'))!
    const [, id, instrument] = etape.route!.split('/')
    expect(accord(id as Accord['id']).nomComplet).toBe('Mi mineur')
    expect(instrument).toBe('guitare')
    expect(etape.texte).toMatch(/Mi mineur/)
  })

  it('séance 7 : le parent accompagne à la guitare, pas sur les touches de l’enfant', () => {
    expect(SEANCES[6]!.etapes[2]!.texte).toMatch(/à la guitare.*chef au clavier/)
  })

  it('séances 7 et 8 avec une vraie guitare : l’écran remplace le clavier, comme aux séances 4 et 6 (lot 54)', () => {
    for (const reperes of ['piano', 'gommettes'] as const) for (const n of [7, 8]) {
      const s = seancesPour(false, reperes)[n - 1]!
      expect(materiel(s), `séance ${n}`).toMatch(/^Le clavier ou l’écran/)
      expect(materiel(s), `séance ${n}`).toMatch(/guitare.*accordée juste avant/)
      expect(s.bref, `séance ${n}`).toMatch(/^clavier ou écran.*guitare/)
    }
  })

  it('la toute première séance ne demande aucun matériel ni aucune préparation', () => {
    expect(materiel(SEANCES[0]!)).toMatch(/rien d’autre/)
    expect(SEANCES[0]!.etapes.some((e) => e.route === 'guitare')).toBe(false)
  })

  it('toute séance avec la guitare commence par dire de l’accorder, ou le rappelle dans le matériel', () => {
    for (const s of SEANCES.filter((x) => /guitare/i.test(materiel(x)) && x.numero !== 7)) expect(materiel(s), s.titre).toMatch(/accordée/)
    expect(SEANCES.filter((x) => /guitare/i.test(materiel(x))).length).toBeGreaterThanOrEqual(3)
  })

  it('aucune étape n’est un pavé : 220 caractères au plus', () => {
    for (const s of SEANCES) for (const e of s.etapes) expect(e.texte.length, e.texte).toBeLessThanOrEqual(220)
  })
})

describe('séance du jour', () => {
  const faux = () => {
    const m = new Map<string, string>()
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
  }

  it('la première pas encore faite, même si on en a sauté', () => {
    expect(seanceDuJour([]).numero).toBe(1)
    expect(seanceDuJour([1, 2]).numero).toBe(3)
    expect(seanceDuJour([1, 3]).numero).toBe(2)
    expect(seanceDuJour([1, 2, 3, 4, 5, 6, 7, 8]).numero).toBe(8)
  })

  it('se coche, se décoche, et ignore un stockage abîmé', () => {
    const s = faux()
    expect(marquerSeance(2, true, s)).toEqual([2])
    expect(marquerSeance(1, true, s)).toEqual([1, 2])
    expect(marquerSeance(1, true, s)).toEqual([1, 2])
    expect(marquerSeance(2, false, s)).toEqual([1])
    s.setItem('doremi.seances', '[1,1,"deux",99,3]')
    expect(lireSeancesFaites(s)).toEqual([1, 3])
    s.setItem('doremi.seances', '{')
    expect(lireSeancesFaites(s)).toEqual([])
  })

  it('une séance par jour : après « C’est fait », à demain ; le lendemain, la suivante (revue globale, S3)', () => {
    const s = faux()
    expect(programme(lireSeancesFaites(s), lireDerniere(s), '2026-12-27')).toMatchObject({ quoi: 'a-faire', seance: { numero: 1 } })
    finirPourAujourdhui(1, '2026-12-27', s)
    expect(lireSeancesFaites(s)).toEqual([1])
    expect(programme(lireSeancesFaites(s), lireDerniere(s), '2026-12-27')).toMatchObject({ quoi: 'a-demain', prochaine: { numero: 2 } })
    expect(programme(lireSeancesFaites(s), lireDerniere(s), '2026-12-28')).toMatchObject({ quoi: 'a-faire', seance: { numero: 2 } })
    // Trois semaines plus tard aussi : on ne compte pas les jours, on regarde seulement si c'est aujourd'hui.
    expect(programme(lireSeancesFaites(s), lireDerniere(s), '2027-01-17')).toMatchObject({ quoi: 'a-faire', seance: { numero: 2 } })
  })

  it('décocher la séance finie aujourd’hui annule le « à demain » ; en décocher une autre, non', () => {
    const s = faux()
    finirPourAujourdhui(1, '2026-12-27', s)
    finirPourAujourdhui(2, '2026-12-27', s)
    marquerSeance(1, false, s)
    expect(lireDerniere(s)).toEqual({ numero: 2, jour: '2026-12-27' })
    expect(programme(lireSeancesFaites(s), lireDerniere(s), '2026-12-27').quoi).toBe('a-demain')
    marquerSeance(2, false, s)
    expect(lireDerniere(s)).toBeNull()
    // Recochée depuis la liste, sans « C'est fait pour aujourd'hui » : ce n'est pas « à demain ».
    marquerSeance(2, true, s)
    expect(programme(lireSeancesFaites(s), lireDerniere(s), '2026-12-27').quoi).toBe('a-faire')
    marquerSeance(2, false, s)
    expect(programme(lireSeancesFaites(s), lireDerniere(s), '2026-12-27')).toMatchObject({ quoi: 'a-faire', seance: { numero: 1 } })
  })

  it('la huitième finie : à demain sans suivante, puis le concert se rejoue', () => {
    const s = faux()
    for (const x of SEANCES) finirPourAujourdhui(x.numero, '2026-12-27', s)
    expect(programme(lireSeancesFaites(s), lireDerniere(s), '2026-12-27')).toEqual({ quoi: 'a-demain', prochaine: null })
    expect(programme(lireSeancesFaites(s), lireDerniere(s), '2026-12-28')).toMatchObject({ quoi: 'tout-fait', seance: { numero: 8 } })
  })

  it('remise à zéro : le jour est oublié avec les coches ; un jour abîmé est ignoré', () => {
    const s = faux()
    finirPourAujourdhui(1, '2026-12-27', s)
    effacerSeances(s)
    expect(lireDerniere(s)).toBeNull()
    for (const abime of ['{', '{"numero":99,"jour":"2026-12-27"}', '{"numero":1,"jour":"demain"}', '[1]', 'null']) {
      s.setItem('doremi.seance-du-jour', abime)
      expect(lireDerniere(s), abime).toBeNull()
    }
  })

  it('le jour est celui de l’appareil, pas celui de Greenwich', () => {
    expect(jour(new Date(2026, 11, 27, 23, 59))).toBe('2026-12-27')
    expect(jour(new Date(2027, 0, 1, 0, 1))).toBe('2027-01-01')
    // 13 h à Greenwich le 27, c'est déjà le 28 à Auckland (fuseau des tests, vite.config.ts).
    expect(new Date().getTimezoneOffset()).not.toBe(0)
    expect(jour(new Date('2026-12-27T13:00:00Z'))).toBe('2026-12-28')
  })
})

describe('les mots des séances suivent l’écran', () => {
  it('la touche à jouer est « entourée » : aucune étape ne parle d’une touche qui brille', () => {
    const textes = SEANCES.flatMap((s) => s.etapes.map((e) => e.texte)).join(' ')
    expect(textes).not.toMatch(/qui brille/)
    expect(textes).toMatch(/la touche entourée/)
  })
})

describe('ce qu’il faut, dit d’avance dans la liste (lot 24)', () => {
  it('chaque séance le dit en trois mots, et les mêmes instruments que le texte entier', () => {
    for (const jouet of [false, true]) {
      for (const s of seancesPour(jouet)) {
        const qui = `séance ${s.numero}${jouet ? ', guitare-jouet' : ''}`
        expect(s.bref, qui).toBeTruthy()
        expect(s.bref!.length, qui).toBeLessThanOrEqual(34)
        for (const mot of [/clavier/i, /guitare/i, /guitare-jouet/i, /téléphone/i, /écran/i]) if (mot.test(s.bref!)) expect(materiel(s), `${qui} : ${mot}`).toMatch(mot)
        // Un instrument demandé se lit d'avance, sauf le téléphone, qu'on a déjà dans la main.
        for (const mot of [/clavier/i, /guitare/i]) if (mot.test(materiel(s))) expect(s.bref, `${qui} : ${mot}`).toMatch(mot)
        // Des gommettes à coller ce jour-là, il faut les avoir achetées.
        expect(/gommettes/.test(s.bref!), `${qui} : gommettes`).toBe(s.etapes.some((e) => /^Collez/.test(e.texte)))
      }
    }
  })
})

describe('ce que dit l’audit de la première semaine (lot 25)', () => {
  it('« accordée juste avant » : la séance donne le chemin de l’accordeur, sans étape de plus', () => {
    for (const s of seancesPour(false)) expect(s.accorder === true, `séance ${s.numero}`).toBe(/accordée juste avant/.test(materiel(s)))
    // Une guitare-jouet ne s'accorde jamais (règle 4).
    for (const s of seancesPour(true)) expect(s.accorder, `séance ${s.numero}`).toBeUndefined()
  })
})

/** Toutes les séances qu'une famille peut lire : les huit, avec ou sans vraie guitare, et sept séances du jour. */
const toutes = (reperes: Reperes) => [
  ...[false, true].flatMap((jouet) => seancesPour(jouet, reperes).map((s) => ({ qui: `séance ${s.numero}${jouet ? ', guitare-jouet' : ''}`, s }))),
  ...[1, 2, 3, 4, 5, 6, 7].map((j) => ({ qui: `séance du jour, ${j} janvier`, s: seanceEnsuite(`2027-01-0${j}`, {}, {}, undefined) })),
]

describe('une couleur portée par deux touches se dit avec son dessin (#144)', () => {
  afterEach(() => void utiliserReperes('piano'))
  const lire = (reperes: Reperes) => {
    utiliserReperes(reperes)
    return toutes(reperes).map(({ qui, s }) => ({ qui, texte: direCouleurs([s.titre, materiel(s), ...s.etapes.map((e) => e.texte)].join(' ')) }))
  }

  it('avec le piano : ni « le vert » ni « l’orange » tout court, dans aucune séance', () => {
    const doubles = [...new Set(PIANO_DE_LA_FAMILLE.map((t) => t.couleur).filter((c, i, l) => l.indexOf(c) !== i))]
    expect(doubles).toEqual(['orange', 'vert', 'violet'])
    const textes = lire('piano')
    for (const { qui, texte } of textes) expect(texte, qui).not.toMatch(new RegExp(`(?<!rond |lapin )(?<!\\p{L})(${doubles.join('|')})(?!\\p{L})`, 'u'))
    expect(textes[1]!.texte).toContain('« trouve le rond vert », « trouve le rouge »')
    expect(textes[6]!.texte).toContain('rouge, rond vert, lapin vert, jaune')
  })

  it('avec les gommettes, chaque couleur est unique : le texte reste simple', () => {
    const textes = lire('gommettes')
    for (const { qui, texte } of textes) expect(texte, qui).not.toMatch(/(rond|lapin) (rouge|orange|jaune|vert|bleu|violet|rose)/)
    expect(textes[1]!.texte).toContain('« trouve le bleu », « trouve le rouge »')
  })

  it('séances 4 et 6 : le clavier, ou l’écran ; aucune étape ne demande le vrai', () => {
    for (const reperes of ['piano', 'gommettes'] as const) for (const jouet of [false, true]) for (const n of [4, 6]) {
      const s = seancesPour(jouet, reperes)[n - 1]!
      expect(materiel(s), `séance ${n}`).toMatch(/^Le clavier, ou l’écran/)
      expect(s.bref, `séance ${n}`).toBe('clavier ou écran')
      for (const e of s.etapes) expect(e.texte).not.toMatch(/vrai/)
    }
  })
})

describe('la fin d’une séance (#143)', () => {
  it('la dernière étape, et elle seule, dit de noter la séance — sauf si c’est déjà fait', () => {
    for (const reperes of ['piano', 'gommettes'] as const) for (const { qui, s } of toutes(reperes)) {
      const textes = etapesALire(s, false).map((e) => e.texte)
      expect(textes.filter((t) => t.includes('« C’est fait pour aujourd’hui »')), qui).toEqual([textes.at(-1)])
      expect(textes.at(-1)!.startsWith(s.etapes.at(-1)!.texte), qui).toBe(true)
      expect(textes.at(-1)!.length, qui).toBeLessThanOrEqual(260)
      expect(etapesALire(s, true), qui).toBe(s.etapes)
    }
  })

  it('la dernière activité est celle après quoi il ne reste rien à lire ; aucune aux séances 7 et 8', () => {
    const dernieres = (jouet: boolean) => seancesPour(jouet, 'piano').map(derniereActivite)
    expect(dernieres(false)).toEqual(['morceaux/coucou', 'morceaux/coucou', 'morceaux/grosse-voix-petite-voix', 'morceaux/coucou', 'accords/mim/guitare', 'oreille', undefined, undefined])
    // Guitare-jouet, séance 5 : après l'écho, il reste à gratter les cordes.
    expect(dernieres(true)).toEqual(['morceaux/coucou', 'morceaux/coucou', 'morceaux/grosse-voix-petite-voix', 'morceaux/coucou', undefined, 'oreille', undefined, undefined])
    for (const j of [1, 2, 3, 4, 5, 6, 7]) {
      const s = seanceEnsuite(`2027-01-0${j}`, {}, {}, undefined)
      expect(derniereActivite(s), `${j} janvier`).toBe(s.etapes[2]!.route)
      expect(derniereActivite(s)).toBeTruthy()
    }
  })
})

describe('les séances et l’ordre des morceaux (#145)', () => {
  it('un morceau nouveau n’est jamais plus simple que celui d’une séance d’avant, et le concert annonce les suivants dans l’ordre', () => {
    for (const jouet of [false, true]) {
      const liste = seancesPour(jouet)
      for (const instrument of ['clavier', 'guitare']) {
        const nouveaux = [...new Set(liste.flatMap((s) => s.etapes.map((e) => e.route ?? '')))]
          .map((r) => morceau(r.replace('morceaux/', '')))
          .filter((m) => m?.instrument === instrument)
          .map((m) => m!.niveau)
        expect(nouveaux).toEqual(instrument === 'clavier' ? [1, 2, 3] : [1, 2])
      }
      const annonces = [...liste[7]!.etapes.at(-1)!.texte.matchAll(/« (.+?) »/g)].map((x) => MORCEAUX.find((m) => m.titre === x[1])!)
      expect(annonces).toHaveLength(3)
      const niveaux = annonces.filter((m) => m.instrument === 'clavier').map((m) => m.niveau)
      expect(niveaux).toEqual([...niveaux].sort((a, b) => a - b))
    }
  })
})

describe('la séance 7 et un clavier décalé (#139, revue de Tonton Marc)', () => {
  it('l’enfant joue le chef sur l’écran, jamais sur le vrai clavier ; les autres séances ne changent pas', () => {
    for (const reperes of ['piano', 'gommettes'] as const) for (const jouet of [false, true]) {
      const [juste, decale] = [seancesPour(jouet, reperes), seancesPour(jouet, reperes, true)]
      expect(decale.filter((s) => s.numero !== 7)).toEqual(juste.filter((s) => s.numero !== 7))
      const s = decale[6]!
      expect(s.titre).toBe(juste[6]!.titre)
      expect(s.accorder).toBe(juste[6]!.accorder)
      expect(s.etapes.map((e) => e.route)).toEqual(juste[6]!.etapes.map((e) => e.route))
      expect(materiel(s)).toMatch(/^Le téléphone ou la tablette.*votre clavier ne sonne pas comme la ronde/)
      expect(s.etapes[1]!.texte).toContain('sur l’écran')
      for (const t of [s.bref, ...s.etapes.map((e) => e.texte)]) expect(t).not.toMatch(/clavier/)
      for (const e of s.etapes) expect(e.texte.length).toBeLessThanOrEqual(220)
      if (jouet) expect(materiel(s)).not.toMatch(/accordée/)
    }
  })
})
