// La version à publier et ses points, pour le job « etiquette » de la CI.
// Première ligne : la version ; puis les puces de la première entrée du journal.
// Échoue si le journal et package.json ne disent pas la même version.
import { readFileSync } from 'node:fs'
import process from 'node:process'

const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const entree = readFileSync('CHANGELOG.md', 'utf8').split(/^## /m)[1] ?? ''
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
process.stdout.write(`${[version, ...points].join('\n')}\n`)
