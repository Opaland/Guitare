/**
 * Un résultat qui apparaît hors de l'écran (téléphone couché, texte agrandi) n'existe pas pour le
 * parent : la page glisse juste assez pour le montrer (#104). Plus haut que l'écran, il se lit
 * par son début. Utilisable tel quel en `ref` : une fois, à l'arrivée.
 * `aGarder` : ce que l'enfant regarde. La page s'arrête avant de le faire sortir, quitte à montrer moins.
 */
export function montrerLeResultat(element: HTMLElement | null, aGarder: readonly Element[] = []): void {
  if (!element) return
  const { top, bottom } = element.getBoundingClientRect()
  const place = aGarder.length > 0 ? Math.min(...aGarder.map((e) => e.getBoundingClientRect().top)) - AU_DESSUS : 0
  // Déjà sortie, ou l'alerte est plus haut : plus rien à garder.
  if (place > 0 && top > 0) {
    const pas = Math.max(0, Math.min(bottom - window.innerHeight, place))
    // Son début doit se voir, sinon la tape semble sans effet : la note cède alors l'air du dessus, et quelques pixels.
    const manqueLeDebut = top + DEBUT - window.innerHeight - pas
    window.scrollBy({ top: pas + Math.min(AU_DESSUS + 6, Math.max(0, manqueLeDebut)) })
    return
  }
  element.scrollIntoView({ block: element.offsetHeight > window.innerHeight ? 'start' : 'nearest' })
}

/** L'air laissé au-dessus de la note : elle pulse, et déborde un peu de sa place. */
const AU_DESSUS = 14

/** La marge d'une carte et une première ligne de titre. */
const DEBUT = 44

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
