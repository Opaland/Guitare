import { profilValide, type ProfilClavier } from './instruments'
import { ATTRIBUTION_PAR_DEFAUT, attributionValide, estParDefaut, LA_REFERENCE, type Attribution, type Reperes } from './notes'
import { STOCKAGE } from './stockage'

/** Réglages gardés sur l'appareil (jamais envoyés). */
const CLE_LA = 'doremi.la'

/** Bornes raisonnables d'un diapason : au-delà, c'est une erreur de mesure. */
export const LA_MIN = 425
export const LA_MAX = 455

export function laValide(hz: number): boolean {
  return Number.isFinite(hz) && hz >= LA_MIN && hz <= LA_MAX
}

export function lireLa(stockage: Pick<Storage, 'getItem'> | undefined = STOCKAGE): number {
  try {
    const hz = Number(stockage?.getItem(CLE_LA))
    return laValide(hz) ? hz : LA_REFERENCE
  } catch {
    return LA_REFERENCE
  }
}

/** Rend vrai si le réglage a pu être gardé sur l'appareil ; sinon il tient le temps de la page. */
export function ecrireLa(hz: number, stockage: Pick<Storage, 'setItem' | 'removeItem'> | undefined = STOCKAGE): boolean {
  try {
    if (laValide(hz) && Math.abs(hz - LA_REFERENCE) > 0.05) stockage?.setItem(CLE_LA, hz.toFixed(1))
    else stockage?.removeItem(CLE_LA)
    return true
  } catch {
    return false
  }
}

/** Le La d'un clavier décalé de tant de centièmes par rapport à 440 Hz. */
export function laDecale(cents: number): number {
  return LA_REFERENCE * 2 ** (cents / 1200)
}

const CLE_COULEURS = 'doremi.couleurs'

/** Les couleurs que la famille a choisies (celles du piano) ; par défaut, les gommettes de l'application. */
export function lireCouleurs(stockage: Pick<Storage, 'getItem'> | undefined = STOCKAGE): Attribution {
  try {
    const brut: unknown = JSON.parse(stockage?.getItem(CLE_COULEURS) ?? 'null')
    return attributionValide(brut) ? brut : ATTRIBUTION_PAR_DEFAUT
  } catch {
    return ATTRIBUTION_PAR_DEFAUT
  }
}

export function ecrireCouleurs(a: Attribution, stockage: Pick<Storage, 'setItem' | 'removeItem'> | undefined = STOCKAGE): boolean {
  try {
    if (estParDefaut(a)) stockage?.removeItem(CLE_COULEURS)
    else stockage?.setItem(CLE_COULEURS, JSON.stringify(a))
    return true
  } catch {
    /* navigation privée : les couleurs ne tiennent que le temps de la page */
    return false
  }
}

const CLE_REPERES = 'doremi.reperes'

/** Le piano de la famille par défaut ; un appareil qui avait choisi ses couleurs garde ses gommettes. */
export function lireReperes(stockage: Pick<Storage, 'getItem'> | undefined = STOCKAGE): Reperes {
  try {
    const brut = stockage?.getItem(CLE_REPERES)
    if (brut === 'piano' || brut === 'gommettes') return brut
    return brut == null && !estParDefaut(lireCouleurs(stockage)) ? 'gommettes' : 'piano'
  } catch {
    return 'piano'
  }
}

export function ecrireReperes(r: Reperes, stockage: Pick<Storage, 'setItem'> | undefined = STOCKAGE): boolean {
  try {
    stockage?.setItem(CLE_REPERES, r)
    return true
  } catch {
    return false
  }
}

const CLE_CLAVIER = 'doremi.clavier'

/** Le clavier appris tel qu'il est (au contrôle), ou null : un clavier juste n'en a pas besoin. */
export function lireClavier(stockage: Pick<Storage, 'getItem'> | undefined = STOCKAGE): ProfilClavier | null {
  try {
    const brut: unknown = JSON.parse(stockage?.getItem(CLE_CLAVIER) ?? 'null')
    return profilValide(brut) ? { hz: brut.hz.map(Number) } : null
  } catch {
    return null
  }
}

/** Rend vrai si le clavier a pu être gardé sur l'appareil ; sinon il tient le temps de la page. */
export function ecrireClavier(profil: ProfilClavier | null, stockage: Pick<Storage, 'setItem' | 'removeItem'> | undefined = STOCKAGE): boolean {
  try {
    if (profil === null) stockage?.removeItem(CLE_CLAVIER)
    else stockage?.setItem(CLE_CLAVIER, JSON.stringify({ hz: profil.hz.map((f) => Math.round(f * 100) / 100) }))
    return true
  } catch {
    return false
  }
}

const CLE_GUITARE = 'doremi.guitare'

/**
 * Vrai tant que le parent n'a pas dit « c'est une vraie guitare » : celle de la famille est un jouet,
 * on ne demande pas de l'accorder. Au moindre doute aussi : rien à tendre (règle 4).
 */
export function lireGuitareJouet(stockage: Pick<Storage, 'getItem'> | undefined = STOCKAGE): boolean {
  try {
    return stockage?.getItem(CLE_GUITARE) !== 'vraie'
  } catch {
    return true
  }
}

/** Rend vrai si le choix a pu être gardé. */
export function ecrireGuitareJouet(jouet: boolean, stockage: Pick<Storage, 'setItem'> | undefined = STOCKAGE): boolean {
  try {
    stockage?.setItem(CLE_GUITARE, jouet ? 'jouet' : 'vraie')
    return stockage !== undefined
  } catch {
    return false
  }
}

const CLE_PORTEE = 'doremi.portee'

/** Vrai si le parent a choisi la vraie portée pour les morceaux au piano ; par défaut, les ronds seuls. */
export function lirePortee(stockage: Pick<Storage, 'getItem'> | undefined = STOCKAGE): boolean {
  try {
    return stockage?.getItem(CLE_PORTEE) === 'oui'
  } catch {
    return false
  }
}

/** Rend vrai si le choix a pu être gardé. */
export function ecrirePortee(portee: boolean, stockage: Pick<Storage, 'setItem' | 'removeItem'> | undefined = STOCKAGE): boolean {
  try {
    if (portee) stockage?.setItem(CLE_PORTEE, 'oui')
    else stockage?.removeItem(CLE_PORTEE)
    return stockage !== undefined
  } catch {
    return false
  }
}
