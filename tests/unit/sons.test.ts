import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DOSSIERS, ENREGISTREMENTS, midiDeLEnregistrement } from '../../src/core/sons'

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
