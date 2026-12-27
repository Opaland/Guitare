import { describe, expect, it } from 'vitest'
import { insecable } from '../../src/core/typographie'

describe('la typographie française', () => {
  it('un guillemet ou un signe double ne reste jamais seul au bord d’une ligne', () => {
    expect(insecable('Appuyez sur « Écouter » et chantez !')).toBe('Appuyez sur «\u00a0Écouter\u00a0» et chantez\u00a0!')
    expect(insecable('Il faut : ceci ; ou cela ?')).toBe('Il faut\u00a0: ceci\u00a0; ou cela\u00a0?')
    expect(insecable('Rien à changer, 10:30.')).toBe('Rien à changer, 10:30.')
  })
})
