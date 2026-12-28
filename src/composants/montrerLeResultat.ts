/**
 * Un résultat qui apparaît hors de l'écran (téléphone couché, texte agrandi) n'existe pas pour le
 * parent : la page glisse juste assez pour le montrer (#104). Plus haut que l'écran, il se lit
 * par son début. Utilisable tel quel en `ref` : une fois, à l'arrivée.
 */
export function montrerLeResultat(element: HTMLElement | null): void {
  element?.scrollIntoView({ block: element.offsetHeight > window.innerHeight ? 'start' : 'nearest' })
}
