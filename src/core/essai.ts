import { CORDES, SEUIL_DANGER, TOLERANCE_JUSTE, type Corde } from './guitare'
import { ecartEnCents, estParDefaut, frequence, LA_REFERENCE, NOTES_BLANCHES, noteLaPlusProche, PALETTE, rang, type Attribution, type Reperes } from './notes'
import { ecartCirculaire, ficheDeMesures, virgule, type ProfilClavier } from './instruments'
import { bilan, TOUCHES_BLANCHES, type Mesure } from './piano'
import { STOCKAGE } from './stockage'

/**
 * L'essai en famille : ce que seuls de vrais instruments et de vrais téléphones peuvent dire
 * (issues 21, 43 et 45). On mesure les cordes telles qu'elles sont, SANS rien tendre, on pose
 * les questions qu'aucun test ne tranche, et on rend un compte rendu à copier. Rien n'est envoyé.
 */

/** Une corde pincée part trop haut puis redescend : on l'écoute une seconde et demie (trente-trois trames)… */
const TRAMES = 33
/** … et un son plus bref que cela est mesuré quand même, mais noté « court » (l'écoute garde une note six trames après sa fin). */
const TRAMES_COURT = 14
/** Trames de silence qui terminent un son, ou qui font taire la corde d'avant. */
const SILENCE = 4
/** En centièmes : au-delà, une autre hauteur que celle retenue, et non plus la simple attaque qui redescend ; vue trois fois, elle est notée. */
const AUTRE_HAUTEUR = 300
/** Autant de trames sonores sans note autour d'une corde : il y a du bruit. */
const TRAMES_DE_BRUIT = 8
/** Un son sans note au-dessus de ce volume : le micro a entendu quelque chose. */
export const VOLUME_AUDIBLE = 0.02

function mediane(l: readonly number[]): number {
  const t = [...l].sort((a, b) => a - b)
  return t[Math.floor(t.length / 2)]!
}

const enCents = (a: number, b: number) => 1200 * Math.log2(a / b)

/** Une corde mesurée. `hz` null : aucune note — ce qui est une mesure aussi. */
export interface MesureCorde {
  hz: number | null
  /** Le son s'est éteint très vite. */
  court?: true
  /** Du bruit : sans note, le micro a quand même entendu quelque chose ; avec une note, elle est moins sûre. */
  bruit?: true
  /** D'autres hauteurs entendues pendant la même corde : l'octave qui saute (issue 21). */
  autres?: number[]
}

export type EtatMesure = 'attente' | 'ecoute' | 'silence'

/** Écoute une corde pincée après l'autre ; entre deux, il faut que le son se taise. */
export class MesureDeCorde {
  /** Ce que le parent doit savoir : j'attends, j'écoute, ou faites taire la corde. */
  etat: EtatMesure = 'attente'
  private notes: number[] = []
  private silences = 0
  /** Trames sonores où aucune note n'a été reconnue. */
  private sansNote = 0
  /** La dernière trame portait un son, avec ou sans note. */
  private sonne = false

  /** Une trame : la note stable entendue, ou null, et le niveau de tout ce que reçoit le micro. Rend la mesure quand la corde est finie. */
  entendre(hz: number | null, niveau = 0): MesureCorde | null {
    this.sonne = hz !== null || niveau > VOLUME_AUDIBLE
    if (hz === null) {
      this.silences++
      if (this.etat === 'silence') {
        if (this.silences >= SILENCE) this.etat = 'attente'
        return null
      }
      if (this.sonne) this.sansNote++
      return this.etat === 'ecoute' && this.silences >= SILENCE ? this.conclure() : null
    }
    this.silences = 0
    if (this.etat === 'silence') return null
    this.etat = 'ecoute'
    this.notes.push(hz)
    return this.notes.length >= TRAMES ? this.conclure() : null
  }

  private conclure(): MesureCorde {
    const notes = this.notes
    // Au début d'un pincement, la note met deux ou trois trames à se décider : ce n'est pas du bruit.
    const bruit = this.sansNote >= TRAMES_DE_BRUIT || (this.silences > 0 && this.sonne)
    // La seconde moitié seulement : l'attaque d'une corde pincée est plus haute que sa note.
    const hz = mediane(notes.slice(Math.floor(notes.length / 2)))
    const restantes = notes.filter((n) => Math.abs(enCents(n, hz)) > AUTRE_HAUTEUR)
    const autres: number[] = []
    for (const n of restantes) {
      if (autres.some((a) => Math.abs(enCents(a, n)) <= AUTRE_HAUTEUR)) continue
      const pareilles = restantes.filter((x) => Math.abs(enCents(x, n)) <= AUTRE_HAUTEUR)
      if (pareilles.length >= 3) autres.push(mediane(pareilles))
    }
    const mesure: MesureCorde = { hz, ...(notes.length < TRAMES_COURT && !bruit && { court: true as const }), ...(bruit && { bruit: true as const }), ...(autres.length > 0 && { autres }) }
    this.suivante()
    return mesure
  }

  /** Le parent passe : on dit au moins si un son est arrivé. */
  passer(): MesureCorde {
    const bruit = this.sansNote > 0 || this.sonne || this.notes.length > 0
    this.suivante()
    return { hz: null, ...(bruit && { bruit: true as const }) }
  }

  /** Tout oublier, sauf que la corde qu'on vient de passer, de mesurer ou d'interrompre sonne peut-être encore. */
  suivante(): void {
    this.notes = []
    this.silences = 0
    this.sansNote = 0
    this.etat = 'silence'
  }
}

/** Si loin de sa note (en centièmes), c'est peut-être une voix ou une autre corde : on demande. */
const A_CONFIRMER = 700

export function aConfirmer(corde: Corde, m: MesureCorde): boolean {
  return m.hz !== null && Math.abs(ecartEnCents(m.hz, corde.midi)) > A_CONFIRMER
}

const nomDe = (hz: number) => {
  const n = noteLaPlusProche(hz)
  return `${n.nom} ${n.octave}`
}
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`

/** Une corde bien plus haute que sa note : elle peut casser (règle 4). Une octave au-dessus, c'est plutôt le micro qui se trompe. */
export function peutEtreTropTendue(corde: Corde, m: MesureCorde): boolean {
  return m.hz !== null && Math.round(ecartEnCents(m.hz, corde.midi)) > SEUIL_DANGER && !octaveACote(corde, m.hz)
}

function octaveACote(corde: Corde, hz: number): boolean {
  return Math.abs(Math.round(ecartEnCents(hz, corde.midi))) > 1100 && Math.abs(ecartCirculaire(hz, frequence(corde.midi))) <= 50
}

/** Ce que dit la mesure : pendant l'essai, aucune consigne ne fait tourner une mécanique (règle 4). */
export function direCorde(corde: Corde, m: MesureCorde): string {
  if (m.hz === null) return m.bruit ? 'un son, mais aucune note reconnue (trop bref ou brouillé)' : 'rien entendu'
  const cents = Math.round(ecartEnCents(m.hz, corde.midi))
  const abs = Math.abs(cents)
  const signe = `${cents >= 0 ? '+' : '−'}${pluriel(abs, 'centième')}`
  const sens = cents > 0 ? 'haut' : 'bas'
  let dit: string
  if (abs <= TOLERANCE_JUSTE) dit = `à sa note (${signe})`
  else if (abs <= 50) dit = `près de sa note (${signe})`
  else if (octaveACote(corde, m.hz)) dit = `sa note, mais ${pluriel(Math.round(abs / 1200), 'octave')} trop ${sens} (le micro peut se tromper d’octave)`
  else dit = `${pluriel(Math.max(1, Math.round(abs / 100)), 'demi-ton')} plus ${sens} que sa note${peutEtreTropTendue(corde, m) ? ' : peut-être trop tendue, ne la tendez plus' : ''}`
  return [
    `${nomDe(m.hz)}, ${dit}`,
    ...(m.court ? ['son très bref, mesure moins sûre'] : []),
    ...(m.bruit ? ['du bruit autour, mesure moins sûre'] : []),
    ...(m.autres ? [`entendu aussi ${m.autres.map((a) => `${nomDe(a)} (${virgule(a, 1)} Hz)`).join(', ')}`] : []),
  ].join(' ; ')
}

export interface QuestionEssai {
  id: string
  texte: string
  /** Le même sujet en trois mots, pour le compte rendu. */
  court: string
  choix: readonly string[]
  /** Il faut avoir joué avec l'enfant pour répondre. */
  enfant?: true
  /** Les écrans à ouvrir : route et nom. */
  liens?: readonly (readonly [string, string])[]
}

/**
 * Aucune ne passe par l'accordeur : il dirait « tendez » alors qu'on vient de demander de ne rien
 * tourner, et une guitare déclarée jouet n'y a pas accès.
 */
export const QUESTIONS_ESSAI: readonly QuestionEssai[] = [
  { id: 'micro', court: 'Micro après un autre écran', texte: 'Lancez l’écoute dans « Quelle note je joue ? », puis ouvrez « Coucou ! » et touchez « Jouer sur le vrai clavier ». Le micro a-t-il démarré les deux fois ?', choix: ['Oui', 'Non', 'Pas essayé'], liens: [['piano', 'Quelle note je joue ?'], ['morceaux/coucou', 'Coucou !']] },
  { id: 'exemple', court: 'Son quand le micro est ouvert', texte: 'Toujours dans « Coucou ! », pendant que le micro écoute, touchez « Écouter ». Entendez-vous le morceau ?', choix: ['Bien', 'Très faiblement', 'Pas du tout', 'Pas essayé'] },
  { id: 'redemande', court: 'Autorisation du micro, application installée', texte: 'Application posée sur l’écran d’accueil : fermez-la, rouvrez-la. Redemande-t-elle le micro ?', choix: ['À chaque fois', 'Une seule fois', 'Pas installée'] },
  { id: 'duree', enfant: true, court: 'Durée d’une séance', texte: 'Combien de temps votre enfant a-t-il eu envie de rester ?', choix: ['Moins de 5 minutes', '5 à 10 minutes', 'Plus de 10 minutes'] },
  { id: 'tambour', enfant: true, court: 'Le tambour', texte: 'Au jeu du tambour, quand votre enfant tape comme l’écran, l’écran dit-il oui ?', choix: ['Presque toujours', 'Une fois sur deux', 'Rarement', 'Pas essayé'], liens: [['oreille/tambour', 'Le tambour']] },
]

/** Ce que le téléphone ne sait pas dire de lui-même, ni de la guitare. */
export const CHAMPS_ESSAI = [
  { id: 'telephone', texte: 'Modèle du téléphone ou de la tablette', court: 'Modèle', exemple: 'iPhone 12' },
  { id: 'longueur', texte: 'Longueur d’une corde, entre les deux barres où elle repose, en centimètres', court: 'Longueur de corde', exemple: '48' },
] as const
const LONGUEUR_CHAMP = 40

export interface Essai {
  /** Dans l'ordre de CORDES : de la plus grosse à la plus fine ; autant que de cordes déjà faites. */
  cordes: readonly MesureCorde[]
  reponses: Readonly<Record<string, string>>
  champs: Readonly<Record<string, string>>
  /** Le micro n'a pas marché : le titre de la panne, tel que l'écran l'a dit. */
  panne?: string
}

export const ESSAI_VIDE: Essai = { cordes: [], reponses: {}, champs: {} }

const CLE = 'doremi.essai'

const nombre = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0

function mesureValide(m: unknown): m is MesureCorde {
  if (typeof m !== 'object' || m === null) return false
  const { hz, autres } = m as MesureCorde
  return (hz === null || nombre(hz)) && (autres === undefined || (Array.isArray(autres) && autres.every(nombre)))
}

/** N'accepte que ce que l'écran a pu écrire : le stockage peut contenir n'importe quoi. */
export function lireEssai(stockage: Pick<Storage, 'getItem'> | undefined = STOCKAGE): Essai {
  try {
    const e = JSON.parse(stockage?.getItem(CLE) ?? 'null') as Partial<Essai> | null
    if (!e || !Array.isArray(e.cordes) || e.cordes.length > CORDES.length) return ESSAI_VIDE
    if (!e.cordes.every(mesureValide)) return ESSAI_VIDE
    const reponses: Record<string, string> = {}
    for (const q of QUESTIONS_ESSAI) {
      const r = e.reponses?.[q.id]
      if (r !== undefined && q.choix.includes(r)) reponses[q.id] = r
    }
    const champs: Record<string, string> = {}
    for (const c of CHAMPS_ESSAI) {
      const v = e.champs?.[c.id]
      if (typeof v === 'string' && v !== '') champs[c.id] = v.slice(0, LONGUEUR_CHAMP)
    }
    return { cordes: e.cordes, reponses, champs, ...(typeof e.panne === 'string' && { panne: e.panne }) }
  } catch {
    return ESSAI_VIDE
  }
}

export function essaiCommence(e: Essai): boolean {
  return e.cordes.length > 0 || Object.keys(e.reponses).length > 0 || Object.keys(e.champs).length > 0 || e.panne !== undefined
}

/** Rend vrai si l'essai a pu être gardé sur l'appareil ; sinon il tient le temps de la page. */
export function ecrireEssai(e: Essai, stockage: Pick<Storage, 'setItem' | 'removeItem'> | undefined = STOCKAGE): boolean {
  try {
    if (essaiCommence(e)) stockage?.setItem(CLE, JSON.stringify(e))
    else stockage?.removeItem(CLE)
    return true
  } catch {
    return false
  }
}

const CLE_CONTROLE = 'doremi.controle'

/** Le dernier contrôle complet du clavier : sans cela, ses mesures se perdaient en quittant l'écran. */
export function ecrireControle(mesures: readonly Mesure[], stockage: Pick<Storage, 'setItem'> | undefined = STOCKAGE): void {
  try {
    stockage?.setItem(CLE_CONTROLE, JSON.stringify(mesures.map((m) => m.hz)))
  } catch {
    /* il tient le temps de la page */
  }
}

export function effacerControle(stockage: Pick<Storage, 'removeItem'> | undefined = STOCKAGE): void {
  try {
    stockage?.removeItem(CLE_CONTROLE)
  } catch {
    /* rien à effacer */
  }
}

export function lireControle(stockage: Pick<Storage, 'getItem'> | undefined = STOCKAGE): Mesure[] | null {
  try {
    const hz: unknown = JSON.parse(stockage?.getItem(CLE_CONTROLE) ?? 'null')
    if (!Array.isArray(hz) || hz.length !== TOUCHES_BLANCHES.length || !hz.every(nombre)) return null
    return hz.map((f, i) => ({ demandee: rang(TOUCHES_BLANCHES[i]!), hz: f }))
  } catch {
    return null
  }
}

export interface Contexte {
  version: string
  appareil: string
  jouet: boolean
  la: number
  controle: readonly Mesure[] | null
  clavier: ProfilClavier | null
  couleurs: Attribution
  /** Absent : les sept gommettes. */
  reperes?: Reperes
}

/** Le compte rendu, écrit pour être copié tel quel. Ce qui n'a pas été fait est dit, jamais remplacé par une valeur d'origine. */
export function compteRendu(e: Essai, c: Contexte): string {
  const couleurs = NOTES_BLANCHES.map((n) => `${n} ${PALETTE[c.couleurs[n]].nom}`).join(', ')
  return [
    `Essai en famille — Do Ré Mi Couleurs ${c.version}`,
    `Modèle : ${e.champs.telephone ?? 'pas donné'}`,
    `Navigateur : ${c.appareil}`,
    ...(e.panne ? [`Micro : ${e.panne}`] : []),
    '',
    `Guitare${c.jouet ? ' (notée comme un jouet)' : ''}, telle qu’elle est :`,
    `Longueur de corde : ${e.champs.longueur ? `${e.champs.longueur} cm` : 'pas donnée'}`,
    ...CORDES.map((corde, i) => {
      const m = e.cordes[i]
      const nom = `Corde ${corde.numero} (${corde.repere})`
      if (m === undefined) return `${nom} : pas mesurée`
      return `${nom} : ${m.hz === null ? '' : `${virgule(m.hz, 1)} Hz, `}${direCorde(corde, m)}`
    }),
    '',
    'Piano :',
    ...(c.controle ? [`Contrôle : ${bilan([...c.controle])!.titre}`, ...ficheDeMesures(c.controle).split('\n').slice(1)] : ['Contrôle : pas fait']),
    `Clavier appris tel qu’il est : ${c.clavier ? 'oui' : 'non'}`,
    `Guitare accordée sur le piano : ${Math.abs(c.la - LA_REFERENCE) > 0.05 ? `oui, La à ${virgule(c.la, 1)} Hz` : 'non'}`,
    c.reperes === 'piano'
      ? 'Repères : les ronds et les lapins du piano de la famille'
      : estParDefaut(c.couleurs) ? 'Couleurs : celles de l’application, jamais changées' : `Couleurs du piano : ${couleurs}`,
    '',
    'Questions :',
    ...QUESTIONS_ESSAI.map((q) => `${q.court} : ${e.reponses[q.id] ?? 'pas répondu'}`),
  ].join('\n')
}
