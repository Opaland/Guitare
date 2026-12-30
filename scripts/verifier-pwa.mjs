// La page publiée, telle qu'un téléphone la reçoit : page, manifeste, icônes à
// la bonne taille, service worker, et chaque fichier qu'il met en cache (un seul
// manquant et l'application ne marche plus hors ligne : le préchargement est
// tout ou rien, sauf les sons, qui se rattrapent un par un).
//
//   node scripts/verifier-pwa.mjs [adresse]
/* global fetch */
import { Buffer } from 'node:buffer'
import console from 'node:console'
import { createHash } from 'node:crypto'
import process from 'node:process'
import { URL } from 'node:url'

// Sans « / » final, les fichiers seraient cherchés un dossier trop haut.
const base = new URL((process.argv[2] ?? 'https://opaland.github.io/Guitare/').replace(/\/?$/, '/'))
const fautes = []

async function lire(chemin) {
  try {
    const r = await fetch(new URL(chemin, base))
    if (r.ok) return Buffer.from(await r.arrayBuffer())
    fautes.push(`${chemin || 'la page'} : ${r.status}`)
  } catch (e) {
    fautes.push(`${chemin || 'la page'} : ${e.cause?.message ?? e.message}`)
  }
}

const page = (await lire('./'))?.toString() ?? ''
if (page && !page.includes('Do Ré Mi Couleurs')) fautes.push('la page ne sert pas l’application')
if (page && !page.includes('manifest.webmanifest')) fautes.push('la page ne déclare pas de manifeste')

const texteManifeste = await lire('manifest.webmanifest')
if (texteManifeste) {
  const m = JSON.parse(texteManifeste)
  if (m.display !== 'standalone') fautes.push(`manifeste : display « ${m.display} »`)
  for (const cle of ['id', 'name', 'short_name', 'start_url', 'scope']) if (!m[cle]) fautes.push(`manifeste : « ${cle} » manque`)
  for (const taille of ['192x192', '512x512']) if (!m.icons?.some((i) => i.sizes === taille)) fautes.push(`manifeste : pas d’icône ${taille}`)
  for (const icone of m.icons ?? []) {
    const image = await lire(icone.src)
    // Un PNG dit sa largeur et sa hauteur aux octets 16 à 23.
    if (image && `${image.readUInt32BE(16)}x${image.readUInt32BE(20)}` !== icone.sizes) fautes.push(`${icone.src} : ne fait pas ${icone.sizes}`)
  }
}

const sw = (await lire('sw.js'))?.toString()
if (sw) {
  const version = /'doremi-([0-9a-f]+)'/.exec(sw)?.[1]
  const liste = /const FICHIERS = (\[.*\])/.exec(sw)?.[1]
  const empreintes = /const SONS = (\{.*\})/.exec(sw)?.[1]
  const deLAppli = JSON.parse(/const EMPREINTES = (\{.*\})/.exec(sw)?.[1] ?? '{}')
  if (!version || !liste || !empreintes) fautes.push('sw.js : ni version ni liste de fichiers')
  else {
    const fichiers = JSON.parse(liste)
    const sons = Object.entries(JSON.parse(empreintes))
    const code = fichiers.filter((f) => /\.(js|css)$/.test(f))
    await Promise.all(
      fichiers.map(async (f) => {
        const octets = await lire(f)
        if (!octets || createHash('sha256').update(octets).digest('hex') === deLAppli[f]) return
        // La même règle que le travailleur (#174) : la page peut être retouchée, si elle nomme le code de cette version.
        const page = f === './' || f === 'index.html'
        if (!page || !code.every((c) => octets.includes(c))) fautes.push(`${f} : pas le fichier de cette version`)
      }),
    )
    await Promise.all(
      sons.map(async ([son, empreinte]) => {
        const octets = await lire(son)
        // Un autre contenu ne serait jamais gardé : hors ligne, plus d'instruments.
        if (octets && createHash('sha256').update(octets).digest('hex') !== empreinte) fautes.push(`${son} : pas le son de cette version`)
      }),
    )
    console.log(`Version ${version}, ${fichiers.length} fichiers et ${sons.length} sons à garder hors ligne.`)
  }
}

if (fautes.length) {
  console.error(`Page publiée en défaut (${base}) :\n- ${fautes.join('\n- ')}`)
  process.exitCode = 1
} else console.log(`Page publiée en ordre : ${base}`)
