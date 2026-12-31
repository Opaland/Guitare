import { describe, expect, it } from 'vitest'
import { direParoles, MORCEAUX, morceau, motsDeLaLigne, syllabes } from '../../src/core/morceaux'

const texte = (id: string) => direParoles(morceau(id)!.paroles!).replace(/\u00a0/g, ' ')

describe('les paroles à chanter (lot 22)', () => {
  it('une syllabe par note, ligne par ligne', () => {
    const chantes = MORCEAUX.filter((m) => m.paroles)
    expect(chantes.map((m) => m.id)).toEqual(['coucou', 'au-clair-de-la-lune', 'dodo-lenfant-do', 'a-paris-petit-cheval-gris', 'ah-vous-dirai-je-maman', 'frere-jacques', 'dansons-la-capucine', 'ainsi-font', 'jai-du-bon-tabac', 'il-court-le-furet', 'sur-le-pont-davignon', 'fais-dodo-colas', 'savez-vous-planter-les-choux', 'une-poule-sur-un-mur', 'mon-beau-sapin', 'a-la-claire-fontaine', 'le-bon-roi-dagobert', 'il-etait-une-bergere', 'une-souris-verte', 'il-etait-un-petit-navire'])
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

  // Syllabes écrites sous les partitions (« Mon beau sapin » : le texte de Laurent Delcasso, 1856), pages citées dans docs/MELODIES.md.
  it('les mots des chansons du lot 69 sont ceux des sources', () => {
    expect(texte('a-paris-petit-cheval-gris')).toBe('À Paris, à Paris Sur un petit cheval gris.')
    expect(texte('savez-vous-planter-les-choux')).toBe('Savez-vous planter les choux, À la mode, à la mode, Savez-vous planter les choux, À la mode de chez nous ?')
    expect(texte('une-poule-sur-un-mur')).toBe('Une poule sur un mur, Qui picotait du pain dur, Picoti, picota, Lèv’ la queue et puis s’en va.')
    const furet = 'Il court, il court le furet, Le furet du bois, Mes dam’s, Il court, il court le furet, Le furet du bois joli.'
    expect(texte('il-court-le-furet')).toBe(`${furet} Il a passé par ici Le furet du bois, Mes dames, Il a passé par ici Le furet du bois joli ! ${furet}`)
    const ohe = 'Ohé, ohé, matelot, matelot navigue sur les flots.'
    expect(texte('il-etait-un-petit-navire')).toBe(`Il était un petit navire, Il était un petit navire, Qui n’avait ja-ja-jamais navigué, Qui n’avait ja-ja-jamais navigué. Ohé, ohé ! ${ohe} ${ohe}`)
    expect(texte('une-souris-verte')).toBe(
      'Une souris verte Qui courait dans l’herbe, Je l’attrape par la queue, Je la montre à ces messieurs Ces messieurs me disent : Trempez-la dans l’huile, Trempez-la dans l’eau, Ça fera un escargot Tout chaud. Je la mets dans un tiroir, Elle me dit qu’il fait trop noir, Je la mets dans mon chapeau, Elle me dit qu’il fait trop chaud.')
    const pont = 'Sur le pont d’Avignon, on y danse, on y danse, Sur le pont d’Avignon, on y danse tous en rond.'
    expect(texte('sur-le-pont-davignon')).toBe(`${pont} Les belles dames font comm’ ça, et puis encor’ comm’ ça. ${pont}`)
    expect(texte('mon-beau-sapin')).toBe('Mon beau sapin, roi des forêts, Que j’aime ta verdure. Quand par l’hiver, bois et guérets Sont dépouillés de leurs attraits. Mon beau sapin, roi des forêts, Tu gardes ta parure.')
  })

  it('« Douce nuit » n’a pas de paroles, et le parent lit pourquoi', () => {
    expect(morceau('douce-nuit')!.paroles).toBeUndefined()
    expect(morceau('douce-nuit')!.pourLeParent).toMatch(/leur auteur n’est pas vérifié/)
  })

  it('une syllabe tenue sur deux notes ne s’écrit et ne se lit qu’une fois', () => {
    expect(syllabes('Lèv’ la ~ queue')).toEqual(['Lèv’', 'la', '', 'queue'])
    expect(direParoles(['Lèv’ la ~ queue'])).toBe('Lèv’ la queue')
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
