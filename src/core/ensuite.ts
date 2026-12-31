import { lignesDifferentes, MORCEAUX, morceau, notesDe, type Morceau } from './morceaux'
import type { Etape, Seance } from './seances'
import { STOCKAGE, type Stockage } from './stockage'

/**
 * Après les huit séances : une séance du jour sans fin, faite de ce que l'enfant sait déjà.
 * Reprendre un air connu, apprendre une ligne du suivant, finir par un jeu — cinq minutes, rien à préparer,
 * et rien de la guitare : elle convient à toutes les familles (étude, E10 et E13).
 */
export const ENSUITE = 0

const CLE = 'doremi.ensuite'

/** Du plus simple au plus difficile. */
const AU_CLAVIER = MORCEAUX.filter((m) => m.instrument === 'clavier').sort((a, b) => a.niveau - b.niveau)

const JEUX: readonly Etape[] = [
  { texte: 'Pour finir, l’ours et l’oiseau : il écoute un son, et dit s’il est grave ou aigu.', route: 'oreille', bouton: 'Ouvrir « L’ours et l’oiseau »' },
  { texte: 'Pour finir, le tambour : l’écran tape un rythme, il le retape. Puis c’est lui qui invente, et vous qui retapez dans vos mains.', route: 'oreille/tambour', bouton: 'Ouvrir « Le tambour »' },
  { texte: 'Pour finir, l’écho : l’écran joue une note ou deux, il les rejoue. Chantez-les avec lui.', route: 'oreille/echo', bouton: 'Ouvrir « L’écho »' },
  { texte: 'Pour finir, il invente : une minute de musique à lui, sans modèle. Vous écoutez, et vous applaudissez.', route: 'jouer', bouton: 'Ouvrir « Jouer librement »' },
]

/** Un air « pour le plaisir » tient dans la séance : au-delà, on n'en fait pas la mise en route. */
const AIR_COURT = 32

interface Choix {
  jour: string
  connu: string
  /** Null quand tous les morceaux du clavier sont sus. */
  neuf: { id: string; ligne: number } | null
}

const auClavier = (id: unknown): Morceau | undefined => (typeof id === 'string' ? AU_CLAVIER.find((m) => m.id === id) : undefined)

function lireChoix(jour: string, stockage: Stockage | undefined): Choix | null {
  try {
    const brut = JSON.parse(stockage?.getItem(CLE) ?? 'null') as Partial<Choix> | null
    if (!brut || brut.jour !== jour || !auClavier(brut.connu)) return null
    if (brut.neuf !== null && !auClavier(brut.neuf?.id)?.lignes[(brut.neuf?.ligne ?? 0) - 1]) return null
    return brut as Choix
  } catch {
    return null
  }
}

/** Le rang d'un jour, « 2026-12-27 » : deux jours de suite ont deux rangs de suite. */
const rangDuJour = (jour: string) => Math.round(Date.parse(`${jour}T00:00:00Z`) / 86_400_000)

function choisir(jour: string, etoiles: Readonly<Record<string, number>>, lignes: Readonly<Record<string, number>>): Choix {
  const prochaineLigne = (m: Morceau) => lignesDifferentes(m).find((l) => l > (lignes[m.id] ?? 0))
  // Su : joué une fois en entier, ou appris jusqu'à sa dernière ligne.
  const su = (m: Morceau) => Boolean(etoiles[m.id]) || prochaineLigne(m) === undefined
  const airs = AU_CLAVIER.filter((m) => su(m) && notesDe(m).length <= AIR_COURT)
  const connus = airs.length > 0 ? airs : AU_CLAVIER.slice(0, 1)
  const connu = connus[rangDuJour(jour) % connus.length]!
  const reste = AU_CLAVIER.filter((m) => !su(m) && m !== connu)
  // Un morceau commencé se finit d'abord, même si un plus simple est venu se placer avant lui (#145).
  const neuf = reste.find((m) => lignes[m.id]) ?? reste[0]
  return { jour, connu: connu.id, neuf: neuf ? { id: neuf.id, ligne: prochaineLigne(neuf)! } : null }
}

/**
 * La séance de ce jour-là. Le choix est gardé pour la journée : une étoile ou une ligne gagnée
 * à la première étape ne doit pas changer la suivante sous les yeux du parent.
 */
export function seanceEnsuite(
  jour: string,
  etoiles: Readonly<Record<string, number>>,
  lignes: Readonly<Record<string, number>>,
  stockage: Stockage | undefined = STOCKAGE,
): Seance {
  let choix = lireChoix(jour, stockage)
  if (!choix) {
    choix = choisir(jour, etoiles, lignes)
    try {
      stockage?.setItem(CLE, JSON.stringify(choix))
    } catch {
      /* navigateur qui refuse : la séance peut changer après une étoile, rien de grave */
    }
  }
  const connu = morceau(choix.connu)!
  const { neuf } = choix
  return {
    numero: ENSUITE,
    titre: 'Un air connu, un peu de neuf',
    materiel: [{ dessins: ['clavier', 'telephone'], texte: 'Le clavier, ou l’écran, rien d’autre' }],
    etapes: [
      { texte: `Un air qu’il connaît, pour le plaisir : « ${connu.titre} ». Une seule fois${connu.paroles ? ', et vous chantez' : ''}.`, route: `morceaux/${connu.id}`, bouton: `Ouvrir « ${connu.titre} »` },
      neuf
        ? {
            texte: `Un peu de neuf : une seule ligne de « ${morceau(neuf.id)!.titre} ». Écoutez-la d’abord ensemble, puis à lui. La suivante attendra la prochaine séance.`,
            route: `morceaux/${neuf.id}/ligne/${neuf.ligne}`,
            bouton: `Ouvrir la ligne ${neuf.ligne}`,
          }
        : { texte: 'Il a vu tous les morceaux du clavier : à lui de choisir. S’il est à l’aise, cachez un repère ou deux.', route: 'morceaux', bouton: 'Voir les morceaux' },
      JEUX[rangDuJour(jour) % JEUX.length]!,
    ],
  }
}

export function effacerEnsuite(stockage: Stockage | undefined = STOCKAGE): void {
  try {
    stockage?.removeItem(CLE)
  } catch {
    /* rien à effacer */
  }
}
