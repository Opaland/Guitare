/**
 * Un résultat qui apparaît hors de l'écran (téléphone couché, texte agrandi) n'existe pas pour le
 * parent : la page glisse juste assez pour le montrer (#104). Plus haut que l'écran, il se lit
 * par son début. Utilisable tel quel en `ref` : une fois, à l'arrivée.
 */
export function montrerLeResultat(element: HTMLElement | null): void {
  element?.scrollIntoView({ block: element.offsetHeight > window.innerHeight ? 'start' : 'nearest' })
}

/** Un doigt qui retape au même endroit tombe à moins de cela, en pixels. */
const AUTOUR_DU_DOIGT = 24

/**
 * Le même geste, sauf s'il coûte à la fête de l'enfant : le haut de `fete` sortirait de l'écran, ou un bouton
 * viendrait sous le doigt qui vient de jouer. Alors la page ne bouge pas.
 */
export function montrerSansDeranger(element: HTMLElement | null, fete: Element | null | undefined, doigt: { x: number; y: number } | null): void {
  if (!element || !fete) return
  const pas = element.getBoundingClientRect().bottom - window.innerHeight
  if (pas <= 0 || fete.getBoundingClientRect().top < pas) return
  const dessous = [...fete.querySelectorAll('a, button'), ...element.querySelectorAll('a, button')].some((b) => {
    const { left, right, top, bottom } = b.getBoundingClientRect()
    return doigt && doigt.x > left - AUTOUR_DU_DOIGT && doigt.x < right + AUTOUR_DU_DOIGT && doigt.y > top - pas - AUTOUR_DU_DOIGT && doigt.y < bottom - pas + AUTOUR_DU_DOIGT
  })
  if (!dessous) montrerLeResultat(element)
}
