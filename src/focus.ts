import { useCallback, useLayoutEffect, useRef } from 'react'
import { lire } from './route'

/**
 * Où va le focus, pour qui ne voit pas l'écran ou joue au clavier (#158). Deux cas seulement :
 * on change d'écran, il va au titre ; le bouton touché disparaît, il va à ce qui l'a remplacé.
 * Sans cela il retombe sur la page, et le lecteur d'écran repart du début.
 */

export const APPLI = 'Do Ré Mi Couleurs'

/** L'adresse du dernier écran affiché ; null tant que l'application s'ouvre. */
let ecranVu: string | null = null
let dejaNavigue = false
/** Le dernier élément touché ou en focus. Sur iPhone, un bouton touché ne prend pas le focus : il faut les deux. */
let dernier: Element | null = null

if (typeof window !== 'undefined') {
  const toucher = (e: Event) => {
    dernier = (e.target as Element).closest('a, button, summary, input') ?? dernier
  }
  // Le contour du focus aide au clavier ; au doigt, il encadrerait un titre sans raison (styles.css).
  const geste = (quoi: 'doigt' | 'clavier') => () => {
    document.documentElement.dataset.geste = quoi
  }
  window.addEventListener('pointerdown', toucher, true)
  window.addEventListener('click', toucher, true)
  window.addEventListener('focusin', (e) => { dernier = e.target as Element }, true)
  window.addEventListener('pointerdown', geste('doigt'), true)
  window.addEventListener('keydown', geste('clavier'), true)
}

/** Le temps que le lecteur d'écran prenne le focus, en millisecondes. */
const SILENCE_DE_LA_ZONE = 500

/** Donne le focus sans bouger la page. La zone « aria-live » autour se tait un instant : elle dirait la même chose une seconde fois. */
export function allerA(element: HTMLElement): void {
  if (element.tabIndex < 0) element.tabIndex = -1
  const zone = element.closest('[aria-live]:not([aria-live="off"]), [role="status"]:not([aria-live]), [role="alert"]:not([aria-live])')
  if (zone) {
    const avant = zone.getAttribute('aria-live')
    zone.setAttribute('aria-live', 'off')
    window.setTimeout(() => (avant === null ? zone.removeAttribute('aria-live') : zone.setAttribute('aria-live', avant)), SILENCE_DE_LA_ZONE)
  }
  element.focus({ preventScroll: true })
}

/** Faux à l'ouverture de l'application : le focus y reste au navigateur. */
export const aNavigue = (): boolean => dejaNavigue

/** Le titre de la page, défini ici et nulle part ailleurs. `precision` d'abord : c'est elle qui distingue deux écrans de même titre. */
export function useTitreDePage(titre: string, precision?: string): void {
  useLayoutEffect(() => {
    document.title = [...new Set([precision, titre, APPLI])].filter(Boolean).join(' · ')
  }, [titre, precision])
}

/** Le focus au `h1` du nouvel écran, « retour » compris. À appeler dans `App` : l'écran d'avant, lui, apprend l'adresse avant de partir. */
export function useFocusAuTitre(route: string): void {
  useLayoutEffect(() => {
    const change = ecranVu !== null && ecranVu !== route
    ecranVu = route
    if (!change) return
    dejaNavigue = true
    const h1 = document.querySelector<HTMLElement>('main h1')
    if (h1) allerA(h1)
  }, [route])
}

function focusPerdu(): boolean {
  // On change d'écran : c'est au titre de prendre le focus.
  if (!dernier || ecranVu !== lire()) return false
  const actif = document.activeElement
  return (actif === null || actif === document.body || actif.matches(':disabled')) && (!dernier.isConnected || dernier.matches(':disabled'))
}

/**
 * À poser en `ref` sur le résultat ou la consigne (plusieurs, au besoin) : quand le bouton touché
 * disparaît, le focus va au dernier arrivé d'entre eux. Tant que ce bouton est là, rien ne bouge.
 */
export function useSuite() {
  const cibles = useRef<HTMLElement[]>([])
  useLayoutEffect(() => {
    if (!focusPerdu()) return
    cibles.current = cibles.current.filter((c) => c.isConnected)
    const cible = cibles.current.at(-1)
    if (cible) allerA(cible)
  })
  return useCallback((element: HTMLElement | null) => {
    if (element) cibles.current.push(element)
  }, [])
}
