/**
 * Ce que le téléphone fait au micro et au son, dit au parent là où cela sert.
 * Chaque phrase vient d'un constat lu dans l'étude du 26/12 (S1, S15, S16, E18) :
 * rien de promis qu'on n'ait pas lu.
 */

/** iPhone, iPod, iPad — un iPad récent se présente comme un Mac, mais il a un écran tactile. */
export function estAppareilApple(agent: string, pointsTactiles = 0): boolean {
  return /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && pointsTactiles > 1)
}

export const AIDE_ECOUTE = {
  /** Avant d'ouvrir le micro, sur iPhone seulement. */
  redemande: 'Sur iPhone et iPad, l’application posée sur l’écran d’accueil redemande le micro à chaque ouverture : c’est normal.',
  /** Près d'un exemple sonore, sur iPhone seulement. */
  silence: 'Vous n’entendez pas l’exemple ? Sur iPhone, vérifiez le bouton silencieux sur le côté et montez le volume. Tant que le micro écoute, le téléphone joue moins fort.',
  /** Pendant l'écoute, sur tous les appareils. */
  coque: 'L’écran n’entend rien ? Vérifiez qu’une coque ou un autocollant ne bouche pas le micro, et qu’aucune autre application ne s’en sert.',
} as const
