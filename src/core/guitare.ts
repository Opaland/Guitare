import type { IndiceDeMelange } from './hauteur'
import { ecartEnCents, LA_REFERENCE } from './notes'

/** Les six cordes d'une guitare classique, de la plus grosse à la plus fine. */
export interface Corde {
  /** 6 = la plus grosse (en haut quand on tient la guitare), 1 = la plus fine. */
  numero: number
  midi: number
  /** Comment la reconnaître sans rien savoir. */
  repere: string
}

export const CORDES: readonly Corde[] = [
  { numero: 6, midi: 40, repere: 'la plus grosse' },
  { numero: 5, midi: 45, repere: 'la 2e en partant de la grosse' },
  { numero: 4, midi: 50, repere: 'la 3e en partant de la grosse' },
  { numero: 3, midi: 55, repere: 'la 3e en partant de la fine' },
  { numero: 2, midi: 59, repere: 'la 2e en partant de la fine' },
  { numero: 1, midi: 64, repere: 'la plus fine' },
]

/** Ce que le micro cherche quand on pince une corde : la même plage dans l'accordeur et dans l'essai en famille. */
export const PLAGE_GUITARE = { hzMin: 55, hzMax: 700 }

/** À ± 8 centièmes, personne n'entend la différence sur une corde nylon. */
export const TOLERANCE_JUSTE = 8
export const TOLERANCE_PRESQUE = 25
/**
 * Au-delà d'un bon demi-ton au-dessus de sa note, une corde nylon force :
 * on arrête avant, pas au moment où elle casse.
 */
export const SEUIL_DANGER = 120
/**
 * Au-delà de cet écart, on pince peut-être une autre corde que celle choisie, même si on n'en reconnaît aucune :
 * une voisine mal accordée ne sonne comme aucune des six. Dessous, « tendez » a toujours une condition (règle 4).
 */
const SEUIL_AUTRE_CORDE = 250

/**
 * Si bas, c'est peut-être une corde plus grave qui sonne : ses harmoniques recouvrent alors ceux de la corde
 * choisie, même un peu trop tendue (octave au-dessous, moins 300 centièmes de marge), et rien ne les distingue (#131).
 */
const SEUIL_TRES_BAS = -850
/** Au-delà de cette part d'énergie étrangère à la note, une autre corde sonne assez pour fausser « tendez »… */
const PART_ETRANGERE_GRAVE = 0.02
/** … ou « juste » et « trop aigu », où se tromper ne casse rien. */
const PART_ETRANGERE = 0.05
/** Une période commune à deux cordes est toujours loin sous la corde choisie. */
const PERIODE_COMMUNE_SOUS = -500

/** Près de la note aussi : une aiguille qui ne suit pas la main, c'est la mécanique d'une autre corde (revue globale, C3). */
const SI_RIEN_NE_BOUGE = 'Si elle ne bouge pas, arrêtez : ce n’est pas la bonne mécanique.'
const SI_CA_NE_MONTE_PAS = 'Si l’écran ne dit pas que ça monte, arrêtez.'
const SI_L_AIGUILLE_NE_BOUGE_PAS = 'Si l’aiguille ne bouge pas, arrêtez : ce n’est pas la bonne mécanique.'

/**
 * Des cordes neuves mettent une à deux semaines à se stabiliser (étude du 26/12, E25 :
 * « Full stability typically requires one to two weeks »), pas « plusieurs jours ».
 */
export const CORDES_NEUVES = 'Des cordes neuves se détendent pendant une à deux semaines : refaites un tour avant chaque séance.'

export type Etat = 'juste' | 'presque-grave' | 'presque-aigu' | 'trop-grave' | 'trop-aigu' | 'danger' | 'autre-corde' | 'melange'

export interface Verdict {
  etat: Etat
  /** Écart à la note visée, en centièmes de demi-ton (négatif = trop grave). */
  cents: number
  /** Un mot. */
  titre: string
  /** Le geste à faire, pour quelqu'un qui n'entend pas si c'est juste. */
  geste: string
  /** La corde qu'on croit entendre, si ce n'est pas celle choisie. */
  entendue?: Corde
}

/** Autour de l'octave au-dessus, en centièmes : là, c'est le micro qu'on soupçonne, pas la corde. */
export const MARGE_OCTAVE = 100
/** Les cordes filées (6, 5, 4) : celles dont un petit micro perd la fondamentale. */
export const CORDE_GRAVE_DEPUIS = 4

export function cordeLaPlusProche(hz: number, la = LA_REFERENCE): Corde {
  return CORDES.reduce((a, b) => (Math.abs(ecartEnCents(hz, b.midi, la)) < Math.abs(ecartEnCents(hz, a.midi, la)) ? b : a))
}

/** « environ 3 demi-tons » : pour voir qu'on avance quand l'aiguille est au bord du cadran. */
function distance(cents: number): string {
  const demiTons = Math.abs(cents) / 100
  return demiTons < 1.5 ? 'environ 1 demi-ton' : `environ ${Math.round(demiTons)} demi-tons`
}

/**
 * Le geste quand le parent vient de dire « C'est la corde N que je pince » alors qu'il en avait choisi une
 * autre, plus grave (`doute`). S'il se trompe, c'est elle, montée jusqu'à la note de sa voisine : aucune
 * consigne ne fait tendre avant qu'elle soit vérifiée (règle 4).
 */
export function gesteDansLeDoute(verdict: Verdict, corde: Corde, doute: Corde): string {
  if (verdict.etat === 'danger' || verdict.etat === 'melange') return verdict.geste
  if (verdict.etat === 'juste') return `Si c'est bien la corde ${corde.numero}, ${corde.repere}, n'y touchez plus. Et vérifiez maintenant la corde ${doute.numero}, sans rien tendre.`
  return `Ne tendez rien pour l'instant. Vérifiez d'abord la corde ${doute.numero}, ${doute.repere} : si l'écran dit « Stop ! », c'est elle qui est trop tendue. Sinon, revenez à la corde ${corde.numero}.`
}

/** `verifiees` : les cordes déjà jugées justes. Une corde qui sonne comme l'une d'elles est peut-être montée jusqu'à elle. */
export function jugerCorde(hz: number, corde: Corde, la = LA_REFERENCE, verifiees: ReadonlySet<number> = new Set()): Verdict {
  const cents = ecartEnCents(hz, corde.midi, la)
  const abs = Math.abs(cents)

  if (abs <= TOLERANCE_JUSTE) return { etat: 'juste', cents, titre: 'Juste !', geste: 'Ne touchez plus à cette corde.' }

  // On est si loin qu'on pince peut-être une autre corde que celle choisie.
  const voisine = abs > SEUIL_AUTRE_CORDE ? cordeLaPlusProche(hz, la) : corde
  const entendue = voisine.numero !== corde.numero && Math.abs(ecartEnCents(hz, voisine.midi, la)) <= 100 ? voisine : undefined

  // Au-dessus de sa note, le doute profite toujours à la corde : « Stop ! »
  // d'abord, l'hypothèse de l'autre corde ensuite (revue du lot 1, Gaspard).
  // Corde grave entendue pile une octave au-dessus (à un demi-ton près), sans qu'une autre corde
  // l'explique : souvent le micro du téléphone, qui entend mal le grave et prend le deuxième
  // harmonique pour la note (issue 21). Le doute profite toujours à la corde — « Stop ! » reste,
  // et le danger est dit en premier — mais le geste donne de quoi vérifier avant de détendre une
  // corde qui était juste. Jamais pour les cordes fines : là, une octave au-dessus n'a rien de
  // rassurant (revue du lot 8, Gaspard).
  if (!entendue && corde.numero >= CORDE_GRAVE_DEPUIS && Math.abs(cents - 1200) <= MARGE_OCTAVE) {
    return {
      etat: 'danger',
      cents,
      titre: 'Stop !',
      geste: `Ne tendez plus. Touchez la corde ${corde.numero} : si elle est bien plus dure que celle d'à côté, détendez-la tout de suite, doucement. Si elle est souple comme les autres, c'est le micro qui l'entend une octave trop haut : pincez plus doucement, le téléphone plus près. Si l'écran le redit, ne tournez plus rien.`,
    }
  }

  if (cents > SEUIL_DANGER) {
    return {
      etat: 'danger',
      cents,
      entendue,
      titre: 'Stop !',
      // Peut-être une autre corde que celle choisie : la vérification passe avant le geste,
      // sinon on détend une corde qui était juste (revue globale, C1).
      geste: entendue && verifiees.has(entendue.numero)
        ? `J'entends la note de la corde ${entendue.numero}. Si c'est bien la corde ${corde.numero}, ${corde.repere}, elle est beaucoup trop tendue : détendez-la tout de suite, doucement, elle peut casser. Sinon, ne tournez rien et pincez la ${corde.numero}.`
        : entendue
        ? `Vérifiez d'abord que vous pincez bien la corde ${corde.numero} : j'entends la ${entendue.numero}. Si c'est bien la ${corde.numero}, détendez-la tout de suite, doucement : elle peut casser.`
        : `Cette corde est beaucoup trop tendue (${distance(cents)} trop haut), elle peut casser. Détendez-la tout de suite, doucement.`,
    }
  }

  if (cents < -SEUIL_AUTRE_CORDE) {
    // Une corde neuve très détendue passe aussi par là : le titre ne doute que si une autre corde est probable.
    const autre = entendue !== undefined || cents < SEUIL_TRES_BAS
    return {
      etat: autre ? 'autre-corde' : 'trop-grave',
      cents,
      entendue,
      titre: autre ? 'Une autre corde ?' : 'Trop grave',
      geste: `${entendue ? `J'entends plutôt la corde ${entendue.numero}. ` : ''}Posez la main sur les autres cordes et pincez la corde ${corde.numero}, ${corde.repere}. Si c'est bien elle, seule, elle est ${distance(cents)} trop bas : tendez d'un quart de tour, doucement, et repincez : l'écran dit si ça monte. S'il ne le dit pas, arrêtez.`,
    }
  }

  if (cents < 0) {
    if (abs <= TOLERANCE_PRESQUE) return { etat: 'presque-grave', cents, titre: 'Presque', geste: `Tendez encore un tout petit peu, très doucement, et pincez à nouveau. ${SI_L_AIGUILLE_NE_BOUGE_PAS}` }
    return {
      etat: 'trop-grave',
      cents,
      titre: 'Trop grave',
      geste:
        abs > ETENDUE_AIGUILLE
          ? `Encore loin : ${distance(cents)} trop bas. Tendez la corde d'un quart de tour et pincez à nouveau : l'écran dit si ça monte. S'il ne le dit pas, arrêtez : ce n'est pas la bonne mécanique.`
          : `Tendez la corde d’un quart de tour, puis pincez à nouveau. Si l’aiguille recule, tournez dans l’autre sens. ${SI_RIEN_NE_BOUGE}`,
    }
  }
  if (abs <= TOLERANCE_PRESQUE) return { etat: 'presque-aigu', cents, titre: 'Presque', geste: `Détendez un tout petit peu, jusqu’à passer juste sous la note, puis remontez très doucement vers le vert. ${SI_L_AIGUILLE_NE_BOUGE_PAS}` }
  return {
    etat: 'trop-aigu',
    cents,
    titre: 'Trop aigu',
    geste:
      abs > ETENDUE_AIGUILLE
        ? `${distance(cents)[0]!.toUpperCase()}${distance(cents).slice(1)} trop haut. Détendez la corde d'un quart de tour et pincez à nouveau : l'écran dit si ça descend. Par petits mouvements, jusqu'à passer un peu sous la note.`
        : `Détendez d’un quart de tour, un peu sous la note, puis remontez doucement vers le vert. Si l’aiguille s’éloigne, tournez dans l’autre sens. ${SI_RIEN_NE_BOUGE}`,
  }
}

/**
 * Le verdict de ce qu'on vient d'écouter. Si une autre corde sonne encore, on ne juge rien : la note lue est
 * peut-être leur période commune, bien plus basse, et « tendez » casserait une corde déjà trop tendue (#131).
 * « Stop ! » passe avant le doute.
 */
export function jugerEcoute(hz: number, indices: readonly IndiceDeMelange[], corde: Corde, la = LA_REFERENCE, verifiees: ReadonlySet<number> = new Set()): Verdict {
  const verdict = jugerCorde(hz, corde, la, verifiees)
  if (verdict.etat === 'danger') return verdict
  const seuil = verdict.cents < -TOLERANCE_JUSTE ? PART_ETRANGERE_GRAVE : PART_ETRANGERE
  const suspects = indices.filter((i) => i.horsNote > seuil || (i.commune && ecartEnCents(i.hz, corde.midi, la) < PERIODE_COMMUNE_SOUS))
  // Une seule trame suspecte peut n'être que le choc du doigt.
  if (suspects.length < 2) return verdict
  return {
    etat: 'melange',
    cents: verdict.cents,
    titre: 'Deux sons ?',
    geste: `Ne tournez rien. Posez la main sur les autres cordes pour les faire taire, et repincez la corde ${corde.numero}, ${corde.repere}. Si l'écran le redit, éloignez-vous du bruit.`,
  }
}

/** Un écart qui change d'autant (centièmes) d'un pincement à l'autre : la corde a bougé, ce n'est plus l'à-peu-près de la mesure. */
export const SEUIL_PROGRES = 15
/**
 * Un saut plus grand que ce que fait un quart de tour : on a sans doute pincé une autre corde. Un quart de tour
 * n'a jamais été mesuré sur une vraie guitare (#43) ; un demi-ton et demi lui laisse de la marge, et reste loin
 * des quatre demi-tons qui séparent les deux cordes les plus proches.
 */
export const SAUT_IMPOSSIBLE = 150
/** Vrai dans les deux cas : le parent a beaucoup tourné, ou c'est une autre corde qui a sonné. La mesure suivante tranche. */
const apresUnSaut = (corde: Corde) =>
  `La note a beaucoup changé : la corde a beaucoup bougé, ou une autre a sonné. Ne tournez rien : posez la main sur les autres cordes et repincez la corde ${corde.numero}, ${corde.repere}.`

/**
 * Le geste, avec ce qui a changé depuis le pincement d'avant (`avant`, en centièmes) : loin de la note, l'aiguille
 * est au bord et les demi-tons sont arrondis, un vrai progrès n'y paraît pas (#132). Rien ne change à « Stop ! »
 * ni quand deux cordes sonnent ; si c'est peut-être une autre corde, le progrès se dit et la condition reste. Après un
 * saut trop grand pour y croire, on ne fait pas tendre sur cette seule mesure. `debut` : l'écart au début de ce pincement-ci ; la
 * comparaison ne change plus tant qu'il sonne, sinon la phrase clignoterait autour du seuil. `avantDAvant` : le
 * pincement d'encore avant. Quand celui-ci confirme un grand saut, on dit dans quel sens il est allé : sans cela, la
 * carte ferait croire à la mauvaise mécanique. Mais deux cordes différentes donnent la même suite, d'où le « si » ; et
 * la consigne ordinaire suit telle quelle, on n'encourage pas plus (Cédric, règle 4).
 */
export function gesteAvecProgres(verdict: Verdict, corde: Corde, avant: number | null, debut = verdict.cents, avantDAvant: number | null = null): string {
  const { etat, cents, geste } = verdict
  if (avant === null || etat === 'juste' || etat === 'danger' || etat === 'melange') return geste
  const change = debut - avant
  // Sous la note seulement : au-dessus, « détendez » ne casse rien. Une autre corde reconnue a déjà sa phrase (lot 52).
  if (cents < 0 && !verdict.entendue && Math.abs(change) > SAUT_IMPOSSIBLE) return apresUnSaut(corde)
  const saut = avantDAvant === null ? 0 : avant - avantDAvant
  if (cents < 0 && !verdict.entendue && Math.abs(saut) > SAUT_IMPOSSIBLE && Math.abs(change) < SEUIL_PROGRES) {
    return `Si vous pincez la corde ${corde.numero} depuis le début, elle a ${saut > 0 ? 'monté' : 'baissé'}. ${geste}`
  }
  // La note a été dépassée : le geste a changé de sens, il se suffit.
  if (Math.abs(change) < SEUIL_PROGRES || Math.abs(change) > SAUT_IMPOSSIBLE || cents * avant < 0) return geste
  const sens = change > 0 ? 'Ça monte' : 'Ça descend'
  if (cents < -SEUIL_AUTRE_CORDE) return change > 0 ? `Ça monte. ${geste}` : `Ça descend : si vous venez de tourner cette corde, vous vous éloignez de la note. ${geste}`
  const reste = Math.abs(cents) > ETENDUE_AIGUILLE ? ` Encore ${distance(cents)}.` : ''
  if (Math.abs(debut) > Math.abs(avant)) {
    return cents > 0
      ? `${sens}, vous vous éloignez de la note. Détendez doucement, un quart de tour, puis pincez à nouveau.`
      : `${sens}, vous vous éloignez de la note. Si vous venez de tourner, tournez doucement dans l'autre sens, un quart de tour au plus, puis pincez à nouveau. ${SI_CA_NE_MONTE_PAS}`
  }
  if (etat === 'presque-grave' || etat === 'presque-aigu') return `${sens}. ${geste}`
  return cents > 0
    ? `${sens}, vous approchez de la note.${reste} Continuez de détendre doucement, un quart de tour au plus, jusqu'à passer un peu sous la note.`
    : `${sens}, vous approchez de la note.${reste} Continuez doucement, un quart de tour au plus, puis pincez à nouveau. ${SI_CA_NE_MONTE_PAS}`
}

/**
 * Ce verdict parle-t-il à coup sûr de la corde choisie ? Très bas, une autre corde pas encore accordée peut
 * sonner n'importe où : c'est sûr quand les cinq autres sont justes et que ce n'est la note d'aucune.
 */
export function parleDeLaCorde(verdict: Verdict, corde: Corde, accordees: ReadonlySet<number>): boolean {
  if (verdict.etat === 'melange' || verdict.entendue) return false
  return verdict.cents >= -SEUIL_AUTRE_CORDE || CORDES.every((c) => c.numero === corde.numero || accordees.has(c.numero))
}

/** Au-delà de cet écart (en centièmes), l'aiguille est au bord du cadran. */
export const ETENDUE_AIGUILLE = 60

/** Position de l'aiguille, de −1 (tout à gauche, trop grave) à +1 (trop aigu). */
export function positionAiguille(cents: number, etendue = ETENDUE_AIGUILLE): number {
  return Math.max(-1, Math.min(1, cents / etendue))
}
