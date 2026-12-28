import { describe, expect, it } from 'vitest'
import { direParoles, MORCEAUX, morceau, motsDeLaLigne, syllabes } from '../../src/core/morceaux'

const texte = (id: string) => direParoles(morceau(id)!.paroles!).replace(/\u00a0/g, ' ')

describe('les paroles à chanter (lot 22)', () => {
  it('une syllabe par note, ligne par ligne', () => {
    const chantes = MORCEAUX.filter((m) => m.paroles)
    expect(chantes.map((m) => m.id)).toEqual(['coucou', 'au-clair-de-la-lune', 'ah-vous-dirai-je-maman', 'frere-jacques', 'a-la-claire-fontaine', 'jai-du-bon-tabac', 'fais-dodo-colas', 'dodo-lenfant-do', 'dansons-la-capucine', 'ainsi-font', 'il-etait-une-bergere', 'le-bon-roi-dagobert'])
    for (const m of chantes) {
      expect(m.paroles, m.titre).toHaveLength(m.lignes.length)
      m.lignes.forEach((l, i) => expect(syllabes(m.paroles![i]!), `${m.titre}, ligne ${i + 1}`).toHaveLength(l.length))
    }
  })

  it('un mot se coupe devant une consonne : « vi-lain », pas « vil-ain »', () => {
    for (const m of MORCEAUX) for (const l of m.paroles ?? []) {
      l.split(' ').forEach((s, i, tous) => {
        if (/[^-]-$/.test(tous[i - 1] ?? '')) expect(s, `${m.titre} : ${l}`).toMatch(/^[bcdfghjlmnpqrstvz]/)
      })
    }
  })

  // Recopiées des pages citées dans docs/MELODIES.md (règle 1 : rien de mémoire).
  it('les mots sont ceux de la source', () => {
    expect(texte('au-clair-de-la-lune')).toBe('Au clair de la lune, Mon ami Pierrot,')
    expect(texte('ah-vous-dirai-je-maman')).toBe('Ah ! vous dirai-je, maman, Ce qui cause mon tourment ?')
    expect(texte('frere-jacques')).toBe('Frère Jacques, Frère Jacques, Dormez-vous ? Dormez-vous ? Sonnez les matines ! Sonnez les matines ! Ding, daing, dong ! Ding, daing, dong !')
    expect(texte('a-la-claire-fontaine')).toBe('À la claire fontaine, M’en allant promener, J’ai trouvé l’eau si belle Que je m’y suis baignée. Il y a longtemps que je t’aime, Jamais je ne t’oublierai !')
    const refrain = 'J’ai du bon tabac dans ma tabatière, J’ai du bon tabac, tu n’en auras pas.'
    expect(texte('jai-du-bon-tabac')).toBe(`${refrain} J’en ai du fin et du bien râpé, Mais ce n’est pas pour ton vilain nez ! ${refrain}`)
  })

  it('les mots des six chansons du lot 31 sont ceux des partitions', () => {
    const colas = 'Fais dodo Colas mon p’tit frère, Fais dodo t’auras du lolo.'
    expect(texte('fais-dodo-colas')).toBe(`${colas} Maman est en haut qui fait du gâteau, Papa est en bas qui fait du chocolat. ${colas}`)
    expect(texte('dodo-lenfant-do')).toBe('Do do l’enfant do, l’enfant dormira tantôt ;')
    expect(texte('dansons-la-capucine')).toBe('Dansons la capucine Y’a pas de pain chez nous ! Y’en a chez la voisine Mais ce n’est pas pour nous.')
    expect(texte('ainsi-font')).toBe('Ainsi font, font, font Les petites marionnettes, Ainsi font, font, font Trois p’tits tours Et puis s’en vont.')
    // La partition écrit « un ber-gère » pour une syllabe de moins : « un’ bergère » le dit sans faute.
    expect(texte('il-etait-une-bergere')).toBe('Il était un’ bergère, Et ron ron ron, Petit patapon, Il était un’ bergère Qui gardait ses moutons, ron ron, Qui gardait ses moutons.')
    expect(texte('le-bon-roi-dagobert')).toBe(
      'Le bon roi Dagobert Avait sa culotte à l’envers ! Le bon roi Dagobert Avait sa culotte à l’envers ; Le grand Saint Éloi Lui dit : ô mon roi ! Votre Majesté Est mal culotté. « C’est vrai, lui dit le roi, Je vais la remettre à l’endroit. »')
  })

  it('« Vive le vent » n’a pas de paroles : les françaises ne sont pas libres de droits, et le parent le lit', () => {
    expect(morceau('vive-le-vent')!.paroles).toBeUndefined()
    expect(morceau('vive-le-vent')!.pourLeParent).toMatch(/paroles françaises ne sont pas libres/)
  })

  it('une syllabe coupée porte son trait, comme sur une partition, et se recolle à la lecture', () => {
    expect(syllabes('Dor- mez-- vous_?')).toEqual(['Dor-', 'mez-', 'vous\u00a0?'])
    expect(syllabes('Il y_a long-')).toEqual(['Il', 'y\u00a0a', 'long-'])
    expect(direParoles(['Dor- mez-- vous_?', 'À la clai-', 're fon- tai- ne,'])).toBe('Dormez-vous\u00a0? À la claire fontaine,')
  })

  it('une ligne seule donne ses mots entiers, même coupés par la ligne', () => {
    const fontaine = morceau('a-la-claire-fontaine')!.paroles!
    expect(motsDeLaLigne(fontaine, 0)).toBe('À la claire')
    expect(motsDeLaLigne(fontaine, 1)).toBe('claire fontaine,')
    expect(motsDeLaLigne(fontaine, 2)).toBe('M’en allant')
    expect(motsDeLaLigne(morceau('ah-vous-dirai-je-maman')!.paroles!, 0)).toBe('Ah\u00a0! vous dirai-je,')
    expect(motsDeLaLigne(morceau('au-clair-de-la-lune')!.paroles!, 2)).toBe('Mon ami Pierrot,')
  })
})
