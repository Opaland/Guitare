/* Service worker de Do Ré Mi Couleurs — généré au build (vite.config.ts). */
/* global self, caches, crypto, fetch, setTimeout, AbortController, AbortSignal, Request, Response, URL */
const CACHE = 'doremi-__VERSION__'
/** L'application : gardée d'abord, tout ou rien. */
const FICHIERS = '__FICHIERS__'
/** Leur empreinte : un fichier effacé par le téléphone ne se remplace que par le même, jamais par celui d'une autre version (lot 54). */
const EMPREINTES = '__EMPREINTES__'
/** Les sons et leur empreinte : un son manqué se rattrape, la note simple sonne en attendant (#124). */
const SONS = '__SONS__'

// Toujours le cache de cette version : pendant une mise à jour, l'ancien est encore là.
const lire = (demande) => caches.open(CACHE).then((c) => c.match(demande, { ignoreSearch: true, ignoreVary: true }))

/** Garde un son, ou un fichier de l'application, s'il est entier et de cette version : ni erreur, ni morceau, ni page de connexion au wifi. */
async function garder(fichier, reponse) {
  if (!reponse || reponse.status !== 200) return
  const octets = await crypto.subtle.digest('SHA-256', await reponse.clone().arrayBuffer())
  const empreinte = [...new Uint8Array(octets)].map((o) => o.toString(16).padStart(2, '0')).join('')
  if (empreinte === (SONS[fichier] ?? EMPREINTES[fichier])) await (await caches.open(CACHE)).put(fichier, reponse)
}

/** Un son qui pend retiendrait la version suivante : le navigateur attend qu'on ait fini pour lui passer la main. */
const DELAI = 60_000
function abandon() {
  if (AbortSignal.timeout) return AbortSignal.timeout(DELAI)
  const c = new AbortController()
  setTimeout(() => c.abort(), DELAI)
  return c.signal
}

/** Les fichiers en chemin : la page et le rattrapage ne demandent pas deux fois le même. */
const enChemin = new Map()

function demander(fichier) {
  if (!enChemin.has(fichier)) {
    const demande = fetch(new Request(fichier, { cache: 'no-cache' }), { signal: abandon() })
      .then(async (reponse) => {
        // Téléphone plein : le son se joue, il n'est seulement pas gardé.
        await garder(fichier, reponse.clone()).catch(() => undefined)
        return reponse
      })
      .finally(() => enChemin.delete(fichier))
    enChemin.set(fichier, demande)
  }
  return enChemin.get(fichier).then((reponse) => reponse.clone())
}

/**
 * Le téléphone a effacé un fichier de l'application : on le reprend, une demande par manquant et par passage (lot 54).
 * « a-reparer » : pas de réseau, la page redemandera à son retour. Un autre contenu (nouvelle version, page de connexion
 * au wifi) ou un téléphone plein ne se disent pas : redemander aussitôt téléchargerait sans fin.
 */
async function reparer() {
  const manquants = async (liste) => (await Promise.all(liste.map(async (f) => !(await lire(f)) && f))).filter(Boolean)
  const perdus = await manquants(FICHIERS)
  if (!perdus.length) return
  let sansReseau = false
  await Promise.all(perdus.map((f) => demander(f).catch(() => (sansReseau = true))))
  const entiere = !(await manquants(perdus)).length
  if (!entiere && !sansReseau) return
  for (const page of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) page.postMessage(entiere ? 'reparee' : 'a-reparer')
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      // Sans le cache HTTP : GitHub Pages garde index.html 10 minutes, et l'ancien
      // demanderait des fichiers qui n'existent plus (page blanche après une mise à jour).
      .then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then(async (cles) => {
        const anciens = cles.filter((c) => c.startsWith('doremi-') && c !== CACHE)
        // Les sons qui n'ont pas changé passent d'une version à l'autre sans réseau.
        for (const nom of anciens) {
          const ancien = await caches.open(nom)
          // Un par un, l'ancien effacé à mesure : un téléphone presque plein n'a jamais à les garder tous en double.
          for (const son of Object.keys(SONS)) {
            await garder(son, await ancien.match(son)).catch(() => undefined)
            await ancien.delete(son)
          }
        }
        await Promise.all(anciens.map((c) => caches.delete(c)))
      })
      .then(() => self.clients.claim()),
  )
})

// La page le demande à l'ouverture et à son retour (src/miseAJour.ts) : un seul essai par son manquant.
self.addEventListener('message', (e) => {
  // Le coin des parents ne dit « prête sans réseau » que si tout est là (#148). Sans les sons : la note simple les remplace.
  if (e.data === 'prete') {
    e.waitUntil(Promise.all(FICHIERS.map(lire)).then((gardes) => e.ports[0].postMessage(gardes.every(Boolean))))
    return
  }
  if (e.data !== 'sons') return
  e.waitUntil(Promise.all([reparer(), ...Object.keys(SONS).map(async (son) => (await lire(son)) || demander(son).catch(() => undefined))]))
})

self.addEventListener('fetch', (e) => {
  const { request } = e
  const adresse = new URL(request.url)
  if (request.method !== 'GET' || adresse.origin !== self.location.origin) return
  const son = Object.keys(SONS).find((s) => new URL(s, self.location).pathname === adresse.pathname)
  e.respondWith(
    lire(request).then(
      (enCache) =>
        enCache ||
        (son ? demander(son) : fetch(request)).catch(() => (request.mode === 'navigate' ? lire('./') : Response.error())),
    ),
  )
})
