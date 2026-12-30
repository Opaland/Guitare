export type Stockage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** Ce que le navigateur a refusé d'écrire, gardé le temps de la page ; `vu` : ce que l'appareil contenait au moment du refus. */
const memoire = new Map<string, { valeur: string; vu: string | null }>()

/** Ce que l'appareil contient vraiment, sans ce qui n'est gardé que le temps de la page. */
export const APPAREIL: Pick<Storage, 'getItem'> = {
  getItem(cle) {
    try {
      return globalThis.localStorage?.getItem(cle) ?? null
    } catch {
      return null
    }
  },
}

/** Prévenus après chaque écriture ou effacement : l'alerte vient au refus, et part quand tout est gardé (#153). */
const abonnes = new Set<() => void>()
let prevus = false
function prevenir() {
  if (prevus) return
  prevus = true
  // Plus tard : la séance du jour peut s'écrire pendant que React dessine.
  queueMicrotask(() => {
    prevus = false
    abonnes.forEach((f) => f())
  })
}
export function suivreLeStockage(f: () => void): () => void {
  abonnes.add(f)
  return () => void abonnes.delete(f)
}

/** Une étoile, une séance ou un réglage ne tient que le temps de la page : l'appareil l'a refusé. */
export const ecritureRefusee = (): boolean => memoire.size > 0

/**
 * Ce qui attend d'être écrit. Un autre onglet a écrit ou tout effacé depuis le refus : c'est lui qui a raison,
 * l'attente est abandonnée. Sinon une étoile refusée hier écraserait toutes celles gagnées à côté.
 */
function enAttente(cle: string): string | undefined {
  const attente = memoire.get(cle)
  if (!attente) return undefined
  if (APPAREIL.getItem(cle) === attente.vu) return attente.valeur
  memoire.delete(cle)
  prevenir()
  return undefined
}

/**
 * Un autre onglet vient d'écrire ou d'effacer. Un appareil vide, rempli puis remis à zéro à côté est de nouveau vide :
 * le comparer ne dit rien, il faut l'avoir entendu (lot 54). Une nouvelle d'avant le refus ne part pas de ce qu'on avait vu.
 */
export function unAutreOngletAEcrit({ key, oldValue, newValue }: Pick<StorageEvent, 'key' | 'oldValue' | 'newValue'>): void {
  if (key === null || memoire.get(key)?.vu !== oldValue || newValue === oldValue) return
  memoire.delete(key)
  prevenir()
}
// Absent là où il n'y a pas de page (tests unitaires).
globalThis.addEventListener?.('storage', unAutreOngletAEcrit)

/** L'appareil accepte de nouveau (place libérée) : ce qu'il avait refusé s'écrit enfin. */
function reessayer() {
  for (const cle of [...memoire.keys()]) {
    const valeur = enAttente(cle)
    if (valeur === undefined) continue
    try {
      globalThis.localStorage.setItem(cle, valeur)
      memoire.delete(cle)
      prevenir()
    } catch {
      /* encore refusé : toujours en mémoire, toujours dit */
    }
  }
}

/**
 * Le stockage de l'appareil, sans mauvaise surprise. Un navigateur peut l'interdire (la seule
 * LECTURE de `localStorage` lève alors une erreur) ou refuser d'écrire (plein, navigation
 * privée) : le choix tient alors jusqu'à la fermeture de la page, et `setItem` lève l'erreur
 * pour que l'écran puisse le dire.
 */
export const STOCKAGE: Stockage = {
  getItem(cle) {
    return enAttente(cle) ?? APPAREIL.getItem(cle)
  },
  setItem(cle, valeur) {
    memoire.set(cle, { valeur, vu: APPAREIL.getItem(cle) })
    prevenir()
    const appareil = globalThis.localStorage as Storage | undefined
    if (!appareil) throw new Error('Aucun stockage sur cet appareil')
    appareil.setItem(cle, valeur)
    memoire.delete(cle)
    reessayer()
  },
  removeItem(cle) {
    memoire.delete(cle)
    prevenir()
    globalThis.localStorage?.removeItem(cle)
    reessayer()
  },
}

/** Autant que les étoiles et les séances d'une famille : une sonde d'un caractère passait dans une mémoire presque pleine (#153). */
const SONDE = '0'.repeat(1000)

function passe(sonde: string): boolean {
  try {
    globalThis.localStorage.setItem('doremi.sonde', sonde)
    globalThis.localStorage.removeItem('doremi.sonde')
    return true
  } catch {
    return false
  }
}

/**
 * Ce navigateur garde-t-il tout ? Un essai, aussitôt retiré : mieux vaut le dire avant qu'une étoile se perde.
 * « refuse » : quelque chose n'est pas écrit, ou rien ne passe. « presque-plein » : tout est écrit jusqu'ici, la suite risque de ne pas l'être.
 */
export function etatDeLAppareil(): 'garde' | 'presque-plein' | 'refuse' {
  // D'abord ce qui attend : trop peu de place pour la sonde peut suffire à une étoile.
  reessayer()
  if (ecritureRefusee()) return 'refuse'
  if (passe(SONDE)) return 'garde'
  return passe('0') ? 'presque-plein' : 'refuse'
}
