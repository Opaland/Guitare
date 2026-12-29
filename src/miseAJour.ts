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
const CADENCE = 60 * 60_000

interface Conteneur {
  readonly controller: unknown
  addEventListener(type: 'controllerchange', ecouteur: () => void): void
  /** La portée une fois servie : c'est à ce travailleur-là qu'on demande les sons. */
  readonly ready?: Promise<{ active: { postMessage(message: string): void } | null }>
  register(adresse: string): Promise<{ update(): Promise<unknown>; active?: unknown }>
}

export function creerVeille(conteneur: Conteneur | undefined, maintenant: () => number = Date.now) {
  let prete = false
  let dejaServie = !!conteneur?.controller
  let inscription: { update(): Promise<unknown> } | undefined
  let demandee = 0
  const abonnes = new Set<() => void>()

  // Les sons manqués à l'installation (#124) : le travailleur ne redemande que ceux qu'il n'a pas.
  const rattraperLesSons = () => void conteneur?.ready?.then(({ active }) => active?.postMessage('sons'))

  // Branché tout de suite : une prise de main qui précède l'écoute serait perdue.
  conteneur?.addEventListener('controllerchange', () => {
    // La toute première installation prend la main elle aussi : ce n'est pas une nouveauté.
    if (!dejaServie) {
      dejaServie = true
      return
    }
    // Un son a pu changer avec la version : l'ancien travailleur ne pouvait pas le garder, le neuf si.
    // À chaque prise de main, même déjà annoncée ; « sons » n'en provoque aucune, donc pas de boucle.
    rattraperLesSons()
    if (prete) return
    prete = true
    abonnes.forEach((f) => f())
  })

  return {
    lire: () => prete,
    suivre(prevenir: () => void) {
      abonnes.add(prevenir)
      return () => void abonnes.delete(prevenir)
    },
    async inscrire(adresse: string) {
      const faite = await conteneur?.register(adresse)
      inscription = faite
      // Rechargement forcé : personne aux commandes de la page, mais une version était déjà là.
      if (faite?.active) dejaServie = true
      demandee = maintenant()
      rattraperLesSons()
    },
    async chercher() {
      if (!inscription || maintenant() - demandee < ECART_MINIMAL) return
      const avant = demandee
      demandee = maintenant()
      // Sans réseau, l'écart n'est pas consommé : « online » redemandera.
      await inscription.update().then(rattraperLesSons, () => void (demandee = avant))
    },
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
