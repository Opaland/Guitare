/* Service worker de Do Ré Mi Couleurs — généré au build (vite.config.ts). */
/* global self, caches, crypto, fetch, setTimeout, clearTimeout, AbortController, AbortSignal, Request, Response, TextDecoder, URL */
const CACHE = 'doremi-__VERSION__'
/** L'application : gardée d'abord, tout ou rien. */
const FICHIERS = '__FICHIERS__'
/** Leur empreinte : un fichier effacé par le téléphone ne se remplace que par le même, jamais par celui d'une autre version (lot 54). */
const EMPREINTES = '__EMPREINTES__'
/** Les sons et leur empreinte : un son manqué se rattrape, la note simple sonne en attendant (#124). */
const SONS = '__SONS__'
/** Sans eux, l'application ne s'ouvre pas ; leur nom change avec leur contenu. */
const CODE = FICHIERS.filter((f) => /\.(js|css)$/.test(f))

// Toujours le cache de cette version : pendant une mise à jour, l'ancien est encore là.
const lire = (demande) => caches.open(CACHE).then((c) => c.match(demande, { ignoreSearch: true, ignoreVary: true }))

/**
 * Entier et de cette version : ni erreur, ni morceau, ni page de connexion au wifi.
 * Un hébergeur peut retoucher la page (un script de mesure) : elle ne serait jamais acceptée. Il suffit donc
 * qu'elle nomme le code de cette version, que son empreinte distingue de tout autre (#174).
 */
async function conforme(fichier, reponse) {
  if (!reponse || reponse.status !== 200) return false
  const octets = await reponse.clone().arrayBuffer()
  const empreinte = [...new Uint8Array(await crypto.subtle.digest('SHA-256', octets))].map((o) => o.toString(16).padStart(2, '0')).join('')
  if (empreinte === (SONS[fichier] ?? EMPREINTES[fichier])) return true
  if (fichier !== './' && fichier !== 'index.html') return false
  const page = new TextDecoder().decode(octets)
  return CODE.every((f) => page.includes(f))
}

/** Garde un son, ou un fichier de l'application, s'il est de cette version. */
async function garder(fichier, reponse) {
  if (await conforme(fichier, reponse)) await (await caches.open(CACHE)).put(fichier, reponse)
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

/**
 * Tout ou rien, et d'une seule version : lus pendant une publication, les fichiers de deux versions se mêleraient (#174).
 * Un échec laisse l'ancienne version servir ; la page réessaiera à son rythme (src/miseAJour.ts).
 */
async function garderTout() {
  const recus = await Promise.all(
    FICHIERS.map(async (f) => {
      // Sans le cache HTTP : GitHub Pages garde index.html 10 minutes, et l'ancien
      // demanderait des fichiers qui n'existent plus (page blanche après une mise à jour).
      const reponse = await fetch(new Request(f, { cache: 'reload' }))
      if (!(await conforme(f, reponse))) throw new Error(`${f} : pas le fichier de cette version`)
      return [f, reponse]
    }),
  )
  const deja = (await caches.keys()).includes(CACHE)
  const cache = await caches.open(CACHE)
  try {
    for (const [f, reponse] of recus) await cache.put(f, reponse)
  } catch (erreur) {
    // Téléphone plein : la moitié gardée ne servirait à rien. Un cache déjà là sert peut-être : on n'y touche pas.
    if (!deja) await caches.delete(CACHE)
    throw erreur
  }
}

/**
 * Un réseau connecté qui ne répond jamais laisserait l'écran blanc, sans un mot : au-delà, c'est un échec, et la page
 * montre son message. Seul le début de la réponse est compté : un réseau lent garde tout son temps pour la suite.
 */
const SILENCE = 10_000
function sansSilence(demande) {
  const c = new AbortController()
  const minuteur = setTimeout(() => c.abort(), SILENCE)
  return fetch(demande, { signal: c.signal }).finally(() => clearTimeout(minuteur))
}

/**
 * Code effacé (#174) : la page gardée nomme des fichiers que le serveur n'a peut-être plus. Celle du serveur nomme
 * les siens. Rien si le code est là, sans réseau, ou si le serveur ne rend pas une page.
 */
async function pageDuServeur(request) {
  if ((await Promise.all(CODE.map(lire))).every(Boolean)) return undefined
  const reponse = await sansSilence(new Request(request.url, { cache: 'no-cache' })).catch(() => undefined)
  // Une réponse redirigée serait refusée par le navigateur.
  return reponse?.ok && !reponse.redirected ? reponse : undefined
}

self.addEventListener('install', (e) => {
  e.waitUntil(garderTout().then(() => self.skipWaiting()))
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
  // La page ouverte est-elle déjà celle de cette version (#180) ? Alors rien de neuf à lui annoncer.
  if (e.data?.type === 'a-jour') {
    const connus = CODE.map((f) => new URL(f, self.location).href)
    e.ports[0].postMessage(e.data.fichiers.every((f) => connus.includes(f)))
    return
  }
  if (e.data !== 'sons') return
  e.waitUntil(Promise.all([reparer(), ...Object.keys(SONS).map(async (son) => (await lire(son)) || demander(son).catch(() => undefined))]))
})

self.addEventListener('fetch', (e) => {
  const { request } = e
  const adresse = new URL(request.url)
  if (request.method !== 'GET' || adresse.origin !== self.location.origin) return
  const demande = (f) => new URL(f, self.location).pathname === adresse.pathname
  const son = Object.keys(SONS).find(demande)
  e.respondWith(
    lire(request).then(
      async (enCache) =>
        (enCache && request.mode === 'navigate' && (await pageDuServeur(request))) ||
        enCache ||
        (son ? demander(son) : CODE.some(demande) ? sansSilence(request) : fetch(request)).catch(async () => (request.mode === 'navigate' && ((await lire('./')) ?? (await lire('index.html')))) || Response.error()),
    ),
  )
})
