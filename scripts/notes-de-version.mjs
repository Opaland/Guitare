// Les notes d'une release, pour le job « etiquette » de la CI.
//   node scripts/notes-de-version.mjs [tickets.jsonl]
//     1re ligne : la version ; puis la page de la release, en Markdown.
//     tickets.jsonl : un ticket par ligne, {"number", "title", "labels"}.
//   node scripts/notes-de-version.mjs --numeros corps-de-la-pr.md
//     les numéros des tickets que la PR ferme, un par ligne.
// Échoue si le journal et package.json ne disent pas la même version.
import { readFileSync } from 'node:fs'
import process from 'node:process'

const lire = (f) => readFileSync(f, 'utf8')

if (process.argv[2] === '--numeros') {
  const fermes = lire(process.argv[3]).matchAll(/\b(?:close[sd]?|fix(?:es|ed)?|resolve[sd]?|ferme)\s+#(\d+)/gi)
  for (const n of new Set([...fermes].map((m) => m[1]))) process.stdout.write(`${n}\n`)
  process.exit(0)
}

const { version } = JSON.parse(lire('package.json'))
const entree = lire('CHANGELOG.md').split(/^## /m)[1] ?? ''
if (!entree.startsWith(`[${version}]`)) {
  process.stderr.write(`CHANGELOG.md ne commence pas par la version ${version} de package.json.\n`)
  process.exit(1)
}
const points = []
for (const ligne of entree.split('\n').slice(1)) {
  if (ligne.startsWith('- ')) points.push(ligne.trimEnd())
  else if (/^\s+\S/.test(ligne) && points.length > 0) points[points.length - 1] += ` ${ligne.trim()}`
}
if (points.length === 0) {
  process.stderr.write(`Aucun point sous la version ${version}.\n`)
  process.exit(1)
}

// Le moteur (son, micro, détection, tests, publication) passe avant le type :
// il se lit à part de ce que la famille voit à l'écran.
const RUBRIQUES = [
  ['Nouveautés', (l) => !l.includes('moteur') && l.includes('enhancement')],
  ['Corrections', (l) => !l.includes('moteur') && l.includes('bug')],
  ['Autres', (l) => !l.includes('moteur') && !l.includes('enhancement') && !l.includes('bug')],
  ['Moteur (son, micro, tests, publication)', (l) => l.includes('moteur')],
]
const tickets = process.argv[2]
  ? lire(process.argv[2]).split('\n').filter(Boolean).map((l) => JSON.parse(l))
  : []

const page = ["## L'essentiel", '', ...points]
for (const [titre, dedans] of RUBRIQUES) {
  const ceux = tickets.filter((t) => dedans(t.labels))
  if (ceux.length > 0) page.push('', `## ${titre}`, '', ...ceux.map((t) => `- ${t.title} (#${t.number})`))
}
process.stdout.write(`${[version, ...page].join('\n')}\n`)
