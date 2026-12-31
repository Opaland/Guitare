/**
 * Les nouvelles versions de l'application installée.
 *
 * Le service worker (`src/sw.modele.js`) prend la main dès qu'il est prêt, mais
 * la page déjà ouverte garde l'ancien code jusqu'à ce qu'on la recharge. Et une
 * application installée, qu'on reprend sans la relancer, ne demande d'elle-même
 * rien de neuf : la veille le fait au retour au premier plan.
 */

/** Pas plus d'une demande par dix minutes : le réseau de Mamie Odile est capricieux. */
export const ECART_MINIMAL = 10 * 60_000
/** Installation coupée (#148) : pas deux essais plus rapprochés que cela, même si le réseau va et vient. */
export const ECART_REPRISE = 5_000
/** Sans signe du réseau, on réessaie seul, deux fois moins souvent à chaque échec, jusqu'à cet écart. */
export const ECART_MAXIMAL_REPRISE = 5 * 60_000
/** Un travailleur d'une version d'avant ne sait pas répondre à « prete ». */
const REPONSE_MAXIMALE = 3_000
const CADENCE = 60 * 60_000

interface Travailleur {
  postMessage(message: unknown, ports?: Transferable[]): void
}

interface Inscription {
  update(): Promise<unknown>
  active?: unknown
  installing?: unknown
}

/** Une question au travailleur, lui seul connaissant sa liste de fichiers ; rien s'il ne répond pas. */
function questionner(travailleur: Travailleur, question: unknown): Promise<boolean | undefined> {
  return new Promise((repondre) => {
    const { port1, port2 } = new MessageChannel()
    const finir = (reponse: boolean | undefined) => {
      clearTimeout(delai)
      port1.close()
      repondre(reponse)
    }
    const delai = setTimeout(() => finir(undefined), REPONSE_MAXIMALE)
    port1.onmessage = (e) => finir(e.data === true)
    travailleur.postMessage(question, [port2])
  })
}

interface Conteneur {
  readonly controller: unknown
  addEventListener(type: 'controllerchange' | 'message', ecouteur: (e: { data?: unknown }) => void): void
  /** La portée une fois servie : c'est à ce travailleur-là qu'on demande les sons. */
  readonly ready?: Promise<{ active: Travailleur | null }>
  register(adresse: string): Promise<Inscription>
}

/** Prête sans réseau, pas encore, ou jamais : ce navigateur refuse de garder l'application (lot 54). */
export type SansReseau = boolean | 'refuse'

/** Le code et les styles de la page ouverte : leurs noms changent avec eux. */
const fichiersDeLaPage = (): string[] =>
  typeof document === 'undefined'
    ? []
    : [...document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>('script[type="module"][src], link[rel="stylesheet"][href]')].map((e) => ('src' in e ? e.src : e.href))

/** La réserve de fichiers du navigateur. Cookies bloqués, elle ne s'ouvre pas ; derrière une page de connexion au wifi, si. */
const ouvrirLaReserve = async (): Promise<unknown> => globalThis.caches?.keys()

export function creerVeille(conteneur: Conteneur | undefined, maintenant: () => number = Date.now, reserve: () => Promise<unknown> = ouvrirLaReserve, fichiers: () => string[] = fichiersDeLaPage) {
  let prete = false
  let dejaServie = !!conteneur?.controller
  let inscription: Inscription | undefined
  /** L'adresse du travailleur, connue une fois la page chargée. */
  let ou: string | undefined
  let essayee = 0
  let attente = ECART_REPRISE
  let enCours = false
  let plusTard: ReturnType<typeof setTimeout> | undefined
  let demandee = 0
  /** Le navigateur ne garde rien (cookies bloqués) : attendre n'y changera rien. */
  let refusee = false
  /** Un fichier manque et le réseau aussi : à son retour, on n'attend pas dix minutes (lot 54). */
  let aReparer = false
  const abonnes = new Set<() => void>()
  const curieux = new Set<() => void>()

  /** Ce travailleur connaît-il tout le code et les styles de la page ouverte ? */
  const connait = async (travailleur: unknown) => {
    const ouverts = fichiers()
    return travailleur && ouverts.length ? questionner(travailleur as Travailleur, { type: 'a-jour', fichiers: ouverts }) : undefined
  }
  /** La page est plus neuve que le travailleur qui la sert : cela ne se demande qu'à son ouverture. */
  const devance = connait(conteneur?.controller).then((connue) => connue === false)

  // Les sons manqués à l'installation (#124), et ce que le téléphone a effacé (lot 54) : le travailleur ne redemande que ce qu'il n'a pas.
  // Une seule attente à la fois : après plusieurs essais d'installation, ils ne se demandent qu'une fois.
  let sonsAttendus = false
  const rattraperLesSons = () => {
    if (sonsAttendus || !conteneur?.ready) return
    sonsAttendus = true
    void conteneur.ready.then(({ active }) => {
      sonsAttendus = false
      active?.postMessage('sons')
    })
  }

  const horsLigneActif = () => !!(conteneur?.controller || inscription?.active)

  /** Regardera plus tard s'il faut réessayer ; un seul rendez-vous à la fois. */
  const regarderDans = (delai: number) => {
    clearTimeout(plusTard)
    plusTard = setTimeout(() => {
      plusTard = undefined
      void chercher()
    }, delai)
  }

  const inscrire = async (adresse: string) => {
    ou = adresse
    essayee = maintenant()
    enCours = true
    try {
      inscription = await conteneur?.register(adresse)
      refusee = false
    } catch (erreur) {
      // L'erreur est la même qu'avec une page de connexion au wifi : c'est la réserve qui les distingue.
      refusee = await reserve().then(() => false, () => true)
      if (refusee) curieux.forEach((f) => f())
      throw erreur
    } finally {
      enCours = false
      // Inscrite ne veut pas dire installée : tant que rien ne l'est, un nouvel essai est prévu (#148).
      // Un rendez-vous déjà pris (le réseau est revenu entre-temps) est plus proche : on le garde.
      if (conteneur && !horsLigneActif() && plusTard === undefined) {
        regarderDans(attente)
        attente = Math.min(attente * 2, ECART_MAXIMAL_REPRISE)
      }
    }
    // Rechargement forcé : personne aux commandes de la page, mais une version était déjà là.
    if (inscription?.active) dejaServie = true
    demandee = maintenant()
    rattraperLesSons()
  }

  /** Une première installation ratée efface l'inscription : on la refait, au lieu d'attendre un rechargement (#148). */
  const reprendre = async () => {
    if (!conteneur || ou === undefined || horsLigneActif()) return
    const occupee = enCours || !!inscription?.installing
    const reste = occupee ? ECART_REPRISE : essayee + ECART_REPRISE - maintenant()
    if (reste > 0) {
      // Trop tôt, ou un essai en cours qui peut encore échouer : on regardera après, sans perdre ce retour du réseau.
      regarderDans(reste)
      return
    }
    clearTimeout(plusTard)
    plusTard = undefined
    await inscrire(ou).catch(() => undefined)
  }

  const chercher = async () => {
    if (!horsLigneActif()) return reprendre()
    if (!inscription) return
    const reste = demandee + (aReparer ? ECART_REPRISE : ECART_MINIMAL) - maintenant()
    if (reste > 0) {
      // Trop tôt pour réparer : ce retour du réseau n'est pas perdu.
      if (aReparer) regarderDans(reste)
      return
    }
    const avant = demandee
    const reparation = aReparer
    // Le travailleur le redira s'il manque encore quelque chose.
    aReparer = false
    demandee = maintenant()
    // Sans réseau, l'écart n'est pas consommé : « online » redemandera.
    await inscription.update().then(rattraperLesSons, () => {
      if (reparation) rattraperLesSons()
      else demandee = avant
    })
  }

  conteneur?.addEventListener('message', ({ data }) => {
    if (data === 'a-reparer') aReparer = true
    if (data !== 'reparee') return
    aReparer = false
    curieux.forEach((f) => f())
  })
  // Branché tout de suite : une prise de main qui précède l'écoute serait perdue.
  conteneur?.addEventListener('controllerchange', () => {
    curieux.forEach((f) => f())
    // La toute première installation prend la main elle aussi : ce n'est pas une nouveauté.
    if (!dejaServie) {
      dejaServie = true
      return
    }
    // Un son a pu changer avec la version : l'ancien travailleur ne pouvait pas le garder, le neuf si.
    // À chaque prise de main, même déjà annoncée ; « sons » n'en provoque aucune, donc pas de boucle.
    rattraperLesSons()
    const annoncer = () => {
      if (prete) return
      prete = true
      abonnes.forEach((f) => f())
    }
    // Code effacé puis version publiée (#180) : la page venue du serveur devançait l'ancien travailleur, et le neuf la connaît.
    const nouveau = conteneur.controller
    if (!fichiers().length) return annoncer()
    void devance.then(async (enAvance) => {
      if (!enAvance || (await connait(nouveau)) !== true) annoncer()
    })
  })

  return {
    /** Faux là où le navigateur ne garde rien (navigation privée) : attendre n'y changera rien. */
    possible: !!conteneur,
    lire: () => prete,
    suivre(prevenir: () => void) {
      abonnes.add(prevenir)
      return () => void abonnes.delete(prevenir)
    },
    /** Dit si l'application s'ouvrirait sans réseau, puis de nouveau si cela change (#148). */
    suivreSansReseau(dire: (prete: SansReseau) => void) {
      // Seule la dernière question compte : l'ancien travailleur se tait, et son délai finit après la réponse du neuf.
      let derniere = 0
      const demander = () => {
        const moi = ++derniere
        if (!horsLigneActif()) dire(refusee && 'refuse')
        // `ready` attend qu'une version soit installée, même après plusieurs essais.
        void conteneur?.ready
          ?.then(async ({ active }) => !!active && (await questionner(active, 'prete')) === true)
          .catch(() => false)
          .then((prete) => {
            if (curieux.has(demander) && moi === derniere) dire(prete || (refusee && 'refuse'))
          })
      }
      curieux.add(demander)
      demander()
      return () => void curieux.delete(demander)
    },
    inscrire,
    chercher,
  }
}

export const veille = creerVeille(typeof navigator !== 'undefined' && 'serviceWorker' in navigator ? navigator.serviceWorker : undefined)

export function installer(v: Pick<ReturnType<typeof creerVeille>, 'inscrire' | 'chercher'> = veille): void {
  window.addEventListener('load', () => {
    v.inscrire('./sw.js').catch(() => {
      /* sans service worker, l'application marche ; seulement pas hors ligne */
    })
  })
  const chercher = () => {
    if (document.visibilityState === 'visible') void v.chercher()
  }
  document.addEventListener('visibilitychange', chercher)
  window.addEventListener('online', chercher)
  window.setInterval(chercher, CADENCE)
}
