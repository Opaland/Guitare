/**
 * Espaces insécables à la française : dans « ainsi », et devant ! ? : ; — sinon un guillemet ou un
 * point d'exclamation reste seul au bord d'une ligne, sur un téléphone ou en texte agrandi.
 */
export function insecable(texte: string): string {
  return texte.replace(/« /g, '«\u00a0').replace(/ ([»!?:;])/g, '\u00a0$1')
}
