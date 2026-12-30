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
/** Celui qu'on a vraiment activé, pas seulement atteint : s'il disparaît, c'est le geste qui l'a voulu ; sinon, c'est le son. */
let active: Element | null = null

/** La voix de ce fichier, hors de React : une zone polie, une qui coupe la parole. Nées avec la page, donc déjà surveillées quand elles parlent. */
const voix: Partial<Record<'polite' | 'assertive', HTMLElement>> = {}

if (typeof window !== 'undefined') {
  for (const ton of ['polite', 'assertive'] as const) {
    const zone = document.createElement('div')
    zone.className = 'hors-ecran'
    zone.setAttribute('aria-live', ton)
    zone.setAttribute('aria-atomic', 'true')
    zone.dataset.testid = `redite-${ton}`
    document.body.append(zone)
    voix[ton] = zone
  }
  const toucher = (e: Event) => {
    dernier = (e.target as Element).closest('a, button, summary, input') ?? dernier
    active = dernier
  }
  // Le contour du focus aide au clavier ; au doigt, il encadrerait un titre sans raison (styles.css).
  const geste = (quoi: 'doigt' | 'clavier') => () => {
    document.documentElement.dataset.geste = quoi
  }
  window.addEventListener('pointerdown', toucher, true)
  window.addEventListener('click', toucher, true)
  window.addEventListener('focusin', (e) => {
    dernier = e.target as Element
    active = null
  }, true)
  window.addEventListener('pointerdown', geste('doigt'), true)
  window.addEventListener('keydown', geste('clavier'), true)
}

/** Le temps que le lecteur d'écran prenne le focus, en millisecondes. */
const SILENCE_DE_LA_ZONE = 500

/** Le temps qu'une redite soit prise par le lecteur d'écran, puis elle s'efface : elle ne doit pas se relire en parcourant la page. */
const DUREE_D_UNE_REDITE = 2000

/** Ce qu'un lecteur d'écran lirait de cet élément. Les détails repliés se taisent, et `sauf` aussi : on vient de le lire. */
function lu(noeud: Node, sauf?: Element): string {
  if (noeud.nodeType === Node.TEXT_NODE) return noeud.textContent ?? ''
  if (!(noeud instanceof Element) || noeud === sauf || noeud.matches('[aria-hidden="true"], details')) return ''
  if (noeud.getAttribute('role') === 'img') return `${noeud.getAttribute('aria-label') ?? ''} `
  const texte = [...noeud.childNodes].map((n) => (n instanceof Element && n.getAttribute('aria-live') === 'off' ? '' : lu(n, sauf))).join('')
  return noeud.matches('p, h2, h3, li, button, a') ? `${texte} ` : texte
}
const lireALaVoix = (element: Element, sauf?: Element) => lu(element, sauf).replace(/\s+/g, ' ').trim()

let effacer = 0
function redire(texte: string, ton: 'polite' | 'assertive' = 'polite'): void {
  const zone = voix[ton]
  if (!zone || !texte) return
  zone.textContent = texte
  window.clearTimeout(effacer)
  effacer = window.setTimeout(() => Object.values(voix).forEach((z) => { z.textContent = '' }), DUREE_D_UNE_REDITE)
}

/** La zone qui se tait en ce moment, et de quoi la réveiller plus tôt. */
let silence: { zone: Element; finir: () => void } | null = null

/**
 * La zone se tait pendant que le focus se lit. Ce qui y change entre-temps ne serait jamais dit : c'est redit à son réveil,
 * une fois. « Stop ! » (`data-voix="vite"`) n'attend pas (règle 4). `toutDire` : le focus ne lit que le titre, le reste
 * n'a encore été dit par personne.
 */
function faireTaire(zone: Element, element: Element, toutDire: boolean): void {
  const avant = zone.getAttribute('aria-live')
  zone.setAttribute('aria-live', 'off')
  let dit = lireALaVoix(zone)
  const presse = () => (zone as HTMLElement).dataset.voix === 'vite'
  let resteADire = toutDire && !presse()
  let coupe = false
  const alerter = () => {
    // Une seule fois par silence : les centièmes qui bougent ne relancent pas l'alerte.
    if (coupe || !presse()) return
    coupe = true
    resteADire = false
    dit = lireALaVoix(zone)
    redire(dit, 'assertive')
  }
  alerter()
  const guet = new MutationObserver(alerter)
  guet.observe(zone, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['data-voix'] })
  const finir = () => {
    window.clearTimeout(minuteur)
    guet.disconnect()
    if (avant === null) zone.removeAttribute('aria-live')
    else zone.setAttribute('aria-live', avant)
    silence = null
  }
  const minuteur = window.setTimeout(() => {
    finir()
    if (!zone.isConnected) return
    const maintenant = lireALaVoix(zone)
    if (maintenant !== dit) redire(maintenant)
    else if (resteADire) redire(lireALaVoix(zone, element))
  }, SILENCE_DE_LA_ZONE)
  silence = { zone, finir }
}

/**
 * Donne le focus sans bouger la page. La zone « aria-live » autour se tait un instant : elle dirait la même chose une seconde fois.
 * `parLeSon` : personne n'a rien demandé, c'est le son qui a changé l'écran ; ce qui suit le titre doit se dire aussi.
 */
export function allerA(element: HTMLElement, parLeSon = false): void {
  if (element.tabIndex < 0) element.tabIndex = -1
  // Deux fois de suite dans la même zone : elle se tait de nouveau, pour toute la durée.
  if (silence?.zone.contains(element)) silence.finir()
  const zone = element.closest<HTMLElement>('[aria-live]:not([aria-live="off"]), [role="status"]:not([aria-live]), [role="alert"]:not([aria-live])')
  if (zone) faireTaire(zone, element, parLeSon || zone.dataset.voix !== undefined)
  element.focus({ preventScroll: true })
  garder(element)
}

/**
 * Safari donne le résultat dès l'appui, puis reprend le focus pour la page à la fin de ce même appui, sans rien demander :
 * le bouton touché n'est plus là pour le recevoir. On le rend, une fois ; l'appui ou la touche suivante, eux, font ce qu'ils veulent.
 */
let lacher: () => void = () => undefined
function garder(element: HTMLElement): void {
  lacher()
  const rendre = (e: FocusEvent) => {
    lacher()
    // Laisser l'appui finir avant de regarder où est passé le focus.
    if (e.relatedTarget === null) window.setTimeout(() => {
      if (element.isConnected && (document.activeElement === null || document.activeElement === document.body)) element.focus({ preventScroll: true })
    })
  }
  const minuteur = window.setTimeout(() => lacher(), SILENCE_DE_LA_ZONE)
  lacher = () => {
    window.clearTimeout(minuteur)
    element.removeEventListener('blur', rendre)
    for (const geste of ['pointerdown', 'keydown']) window.removeEventListener(geste, lacher, true)
    lacher = () => undefined
  }
  element.addEventListener('blur', rendre)
  for (const geste of ['pointerdown', 'keydown']) window.addEventListener(geste, lacher, true)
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
    if (cible) allerA(cible, dernier !== active)
  })
  return useCallback((element: HTMLElement | null) => {
    if (element) cibles.current.push(element)
  }, [])
}
