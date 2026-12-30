/**
 * Les touches et les cordes répondent à l'appui : l'écran peut changer avant que le doigt se relève,
 * et le clic du relâcher tombe alors sur ce qui vient d'arriver dessous (#102). À appeler pendant
 * l'appui qui change l'écran : son clic ne déclenche rien, et ne reprend pas le focus donné au résultat (#158).
 * L'appui suivant, ou le clavier, passe.
 */
export function avalerLeClicDeCeToucher(): void {
  const finir = () => {
    window.removeEventListener('click', avaler, true)
    window.removeEventListener('mousedown', garderLeFocus, true)
    window.removeEventListener('pointerdown', suivant, true)
  }
  const garderLeFocus = (e: MouseEvent) => e.preventDefault()
  const avaler = (e: MouseEvent) => {
    // `detail` à zéro : clavier ou lecteur d'écran, pas le doigt.
    if (e.detail === 0) return
    e.preventDefault()
    e.stopPropagation()
    finir()
  }
  // Un second doigt posé pendant le premier n'est pas « l'appui suivant ».
  const suivant = (e: PointerEvent) => {
    if (e.isPrimary) finir()
  }
  window.addEventListener('click', avaler, true)
  window.addEventListener('mousedown', garderLeFocus, true)
  window.addEventListener('pointerdown', suivant, true)
}
