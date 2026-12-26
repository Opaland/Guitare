/**
 * « Quoi de neuf ? » : le journal de l'application est CHANGELOG.md, à la
 * racine du dépôt — une seule source, lue ici et affichée telle quelle aux
 * parents. Format « Keep a Changelog » : un titre `## [version] — AAAA-MM-JJ`
 * par lot, puis des puces.
 */
export interface Version {
  version: string
  date: string
  titre: string
  lignes: string[]
}

const TITRE = /^## \[(.+?)\] — (\d{4}-\d{2}-\d{2})(?: — (.+))?$/

export function lireJournal(markdown: string): Version[] {
  const versions: Version[] = []
  let courante: Version | undefined
  for (const brute of markdown.split('\n')) {
    const ligne = brute.trimEnd()
    const t = TITRE.exec(ligne)
    if (t) {
      courante = { version: t[1]!, date: t[2]!, titre: t[3] ?? '', lignes: [] }
      versions.push(courante)
    } else if (courante && ligne.startsWith('- ')) {
      courante.lignes.push(ligne.slice(2))
    } else if (courante && /^\s+\S/.test(brute) && courante.lignes.length > 0) {
      courante.lignes[courante.lignes.length - 1] += ' ' + ligne.trim()
    }
  }
  return versions
}

export function dateEnFrancais(iso: string): string {
  const [a, m, j] = iso.split('-').map(Number)
  const mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
  return `${j === 1 ? '1er' : j} ${mois[(m ?? 1) - 1]} ${a}`
}
