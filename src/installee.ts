/** Vrai quand l'application est ouverte depuis l'écran d'accueil, et non dans un onglet du navigateur. */
export function estInstallee(): boolean {
  // `standalone` : iPhone et iPad, y compris les versions d'avant `display-mode`.
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
}
