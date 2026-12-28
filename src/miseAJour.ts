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
  register(adresse: string): Promise<{ update(): Promise<unknown> }>
}

export function creerVeille(conteneur: Conteneur | undefined, maintenant: () => number = Date.now) {
  let prete = false
  let dejaServie = !!conteneur?.controller
  let inscription: { update(): Promise<unknown> } | undefined
  let demandee = 0
  const abonnes = new Set<() => void>()

  // Branché tout de suite : une prise de main qui précède l'écoute serait perdue.
  conteneur?.addEventListener('controllerchange', () => {
    // La toute première installation prend la main elle aussi : ce n'est pas une nouveauté.
    if (!dejaServie) {
      dejaServie = true
      return
    }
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
      inscription = await conteneur?.register(adresse)
      demandee = maintenant()
    },
    async chercher() {
      if (!inscription || maintenant() - demandee < ECART_MINIMAL) return
      demandee = maintenant()
      await inscription.update().catch(() => undefined) // sans réseau : la prochaine fois
    },
  }
}

export const veille = creerVeille(typeof navigator !== 'undefined' && 'serviceWorker' in navigator ? navigator.serviceWorker : undefined)

export function installer(): void {
  window.addEventListener('load', () => {
    veille.inscrire('./sw.js').catch(() => {
      /* sans service worker, l'application marche ; seulement pas hors ligne */
    })
  })
  const chercher = () => {
    if (document.visibilityState === 'visible') void veille.chercher()
  }
  document.addEventListener('visibilitychange', chercher)
  window.addEventListener('online', chercher)
  window.setInterval(chercher, CADENCE)
}
