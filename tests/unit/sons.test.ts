import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { courbeDuLimiteur, DOSSIERS, ENREGISTREMENTS, ENTREE_MAXIMALE, jouable, midiDeLEnregistrement, PLAFOND, SEUIL_DU_LIMITEUR } from '../../src/core/sons'

const TIMBRES = ['corde', 'clavier'] as const

describe('les instruments enregistrés', () => {
  it('chaque son annoncé est un fichier, et chaque fichier est annoncé', () => {
    for (const t of TIMBRES) {
      const dossier = `public/sons/${DOSSIERS[t]}`
      expect(readdirSync(dossier).sort()).toEqual(ENREGISTREMENTS[t].map((n) => `${n}.mp3`).sort())
    }
  })

  it('aucune note jouée n’est à plus de deux demi-tons d’un enregistrement', () => {
    const plages = { corde: [40, 76], clavier: [36, 84] } as const
    for (const t of TIMBRES)
      for (let midi = plages[t][0]; midi <= plages[t][1]; midi++) {
        const ecart = Math.min(...ENREGISTREMENTS[t].map((n) => Math.abs(midiDeLEnregistrement(n) - midi)))
        expect(ecart, `${t} ${midi}`).toBeLessThanOrEqual(2)
      }
  })

  it('le tout reste léger (moins de 1,2 Mo), et la licence les accompagne', () => {
    let poids = 0
    for (const t of TIMBRES) for (const n of ENREGISTREMENTS[t]) poids += statSync(`public/sons/${DOSSIERS[t]}/${n}.mp3`).size
    expect(poids).toBeLessThan(1_200_000)
    expect(existsSync('public/sons/LICENCE.md')).toBe(true)
    expect(readFileSync('public/sons/LICENCE.md', 'utf8')).toContain('CC BY 3.0')
  })
})

describe('un enregistrement manque (#176)', () => {
  it('n’importe lequel au piano, sauf le tout premier ou le dernier : la voisine suffit toujours', () => {
    const tous = ENREGISTREMENTS.clavier.map(midiDeLEnregistrement)
    for (const manque of tous.slice(1, -1)) {
      const reste = tous.filter((m) => m !== manque)
      for (let midi = tous[0]!; midi <= tous.at(-1)!; midi++) expect(jouable(midi, reste, 'clavier'), `sans ${manque}, note ${midi}`).toBe(true)
    }
  })

  it('deux côte à côte : seules les notes à plus de trois demi-tons passent en note simple', () => {
    const reste = ENREGISTREMENTS.clavier.map(midiDeLEnregistrement).filter((m) => m !== 60 && m !== 63)
    expect(Array.from({ length: 49 }, (_, i) => 36 + i).filter((m) => !jouable(m, reste, 'clavier'))).toEqual([61, 62])
    expect(jouable(60, [], 'clavier')).toBe(false)
  })
})

describe('ce qui protège l’enceinte (#176)', () => {
  const courbe = courbeDuLimiteur()
  const entree = (i: number) => ((2 * i) / (courbe.length - 1) - 1) * ENTREE_MAXIMALE

  it('laisse passer tel quel tout ce qui est sous le seuil, silence compris', () => {
    expect(courbe[(courbe.length - 1) / 2]).toBe(0)
    courbe.forEach((y, i) => {
      if (Math.abs(entree(i)) <= SEUIL_DU_LIMITEUR) expect(y).toBeCloseTo(entree(i), 6)
    })
  })

  it('ne dépasse jamais le plafond, et ne redescend jamais quand le son monte', () => {
    courbe.forEach((y, i) => {
      expect(Math.abs(y)).toBeLessThanOrEqual(PLAFOND + 1e-6)
      if (i) expect(y).toBeGreaterThanOrEqual(courbe[i - 1]!)
    })
  })
})
