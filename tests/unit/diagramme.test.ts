import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Diagramme } from '../../src/composants/Diagramme'
import { accord, RONDE } from '../../src/core/accords'
import { CORDES } from '../../src/core/guitare'
import { nom } from '../../src/core/notes'

/** Les attributs de toutes les balises d'une sorte, dans le dessin. */
const balises = (svg: string, sorte: string) =>
  [...svg.matchAll(new RegExp(`<${sorte} ([^>]*?)/?>`, 'g'))].map((m) => Object.fromEntries([...m[1]!.matchAll(/([\w-]+)="([^"]*)"/g)].map((a) => [a[1]!, a[2]!])))

describe('le diagramme n’est pas en miroir : la grosse corde est à gauche (#108)', () => {
  for (const id of [...RONDE, 'mim'] as const) {
    for (const version of ['facile', 'complet'] as const) {
      it(`${id}, ${version}`, () => {
        const doigte = accord(id).guitare[version]
        const svg = renderToStaticMarkup(createElement(Diagramme, { doigte, titre: id }))
        const cordes = balises(svg, 'line').filter((l) => l.x1 === l.x2)
        const colonnes = cordes.map((l) => Number(l.x1))
        // De gauche à droite, de la corde 6 à la corde 1, donc du trait le plus épais au plus fin.
        expect(colonnes).toEqual([...colonnes].sort((a, b) => a - b))
        const epaisseurs = cordes.map((l) => Number(l['stroke-width']))
        expect(epaisseurs).toEqual([...epaisseurs].sort((a, b) => b - a))
        const corde = (x: number) => colonnes.indexOf(x)
        const noms = [...svg.matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map((m) => m[1])
        const doigts = balises(svg, 'circle')
          .filter((c) => c.class === 'doigt')
          .map((c, i) => [corde(Number(c.cx)), noms[i]])
        expect(doigts).toEqual(doigte.flatMap((c, i) => (c > 0 ? [[i, nom(CORDES[i]!.midi + c)]] : [])))
        const vides = balises(svg, 'circle')
          .filter((c) => c.class === 'a-vide')
          .map((c) => corde(Number(c.cx)))
        expect(vides).toEqual(doigte.flatMap((c, i) => (c === 0 ? [i] : [])))
      })
    }
  }
})
