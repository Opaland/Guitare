import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import config from '../../playwright.config'

/** La CI partage les parcours entre plusieurs machines (lot 51) : rien ne doit s'y perdre en silence. */

// Lu comme du texte : aucune bibliothèque YAML dans le dépôt, et l'indentation du fichier suffit.
const ci = readFileSync('.github/workflows/ci.yml', 'utf8')
const [entete, corps] = ci.split(/^jobs:\n/m) as [string, string]
const jobs = Object.fromEntries(
  corps
    .replace(/^ *#.*\n/gm, '')
    .split(/^(?= {2}[\w-]+:$)/m)
    .filter((b) => b.trim())
    .map((b) => [b.match(/^ {2}([\w-]+):/)![1]!, b]),
)
const reglage = (job: string, cle: string) => jobs[job]!.match(new RegExp(`^ {4}${cle}: (.*)$`, 'm'))?.[1]
const dependances = (job: string) => (reglage(job, 'needs') ?? '').replace(/[[\]]/g, '').split(', ').filter(Boolean)
const scripts = JSON.parse(readFileSync('package.json', 'utf8')).scripts as Record<string, string>
const SUR_MAIN = "github.ref == 'refs/heads/main' && github.event_name != 'pull_request'"

/** Le script du job récapitulatif, joué pour de vrai avec ces résultats. */
function recapituler(job: string, resultats: string): number | null {
  const script = jobs[job]!.split(/^ {8}run: \|\n/m)[1]!.replace(/^ {10}/gm, '')
  return spawnSync('bash', ['-e', '-c', script], { env: { PATH: process.env.PATH, RESULTATS: resultats } }).status
}

describe('les contrôles « porte » et « webkit »', () => {
  it('attendent les vérifications et toutes les parts', () => {
    expect(dependances('porte')).toEqual(['verifications', 'parcours'])
    expect(dependances('webkit')).toEqual(['parcours-webkit'])
  })

  it.each(['porte', 'webkit'])('%s : se juge toujours, et rouge si une part échoue, est annulée ou sautée', (job) => {
    // Sans « always() », le job serait sauté, et GitHub compte un contrôle sauté comme réussi.
    expect(reglage(job, 'if')).toBe('always()')
    // Ni un autre nom affiché, ni un échec pardonné : c'est sous ce nom que la fusion le lit.
    expect(jobs[job]).not.toMatch(/^ {4}name:|continue-on-error/m)
    expect(jobs[job]).toContain("RESULTATS: ${{ join(needs.*.result, ' ') }}")
    const n = dependances(job).length
    const tous = (r: string) => Array<string>(n).fill(r)
    expect(recapituler(job, tous('success').join(' '))).toBe(0)
    for (const rouge of ['failure', 'cancelled', 'skipped']) for (let i = 0; i < n; i++) expect(recapituler(job, tous('success').map((r, j) => (j === i ? rouge : r)).join(' ')), `${rouge}, ${i}`).toBe(1)
    expect(recapituler(job, '')).toBe(1)
  })

  it('rien n’est pardonné dans les parts', () => {
    for (const job of ['verifications', 'parcours', 'parcours-webkit']) {
      expect(jobs[job]).not.toContain('continue-on-error')
      expect(reglage(job, 'if')).toBeUndefined()
    }
  })
})

describe('les parts', () => {
  it.each(['parcours', 'parcours-webkit'])('%s : ensemble, elles couvrent toute la suite', (job) => {
    const matrice = jobs[job]!.match(/^ {6}matrix:\n((?: {8}.*\n)+)/m)![1]!
    // Une seule dimension : le total des machines est le nombre de parts.
    const parts = matrice.match(/^ {8}part: \[(.*)\]\n$/)![1]!.split(', ').map(Number)
    expect(parts.length).toBeGreaterThan(1)
    expect(parts).toEqual(parts.map((_, i) => i + 1))
    expect(jobs[job]!.match(/npm run e2e.*/g)).toEqual(['npm run e2e -- --shard=${{ matrix.part }}/${{ strategy.job-total }}'])
    expect(jobs[job]).toContain('fail-fast: false')
    // Coupées test par test, pas fichier par fichier : un gros fichier ferait une part interminable.
    expect(config.fullyParallel).toBe(true)
    expect(config.shard).toBeUndefined()
  })

  it('chacune a son rapport d’échec : deux parts rouges ne se marchent pas dessus', () => {
    const noms = ['parcours', 'parcours-webkit'].map((job) => jobs[job]!.match(/^ {10}name: (playwright-report.*)$/m)![1]!)
    for (const nom of noms) expect(nom).toMatch(/-\$\{\{ matrix\.part \}\}$/)
    expect(new Set(noms).size).toBe(2)
  })

  it('la build jouée est comparée à celle que Pages publie', () => {
    const empreinte = /(cd dist && .*)\)$/m
    expect(jobs.verifications).toContain('npm run build')
    expect(jobs.verifications!.indexOf('npm run build')).toBeLessThan(jobs.verifications!.indexOf('upload-pages-artifact@'))
    expect(ci.match(/upload-pages-artifact@/g)).toHaveLength(1)
    expect(jobs.verifications).toContain('empreinte: ${{ steps.build.outputs.empreinte }}')
    expect(jobs.parcours).toContain('PUBLIEE: ${{ needs.verifications.outputs.empreinte }}')
    expect(jobs.parcours!.match(empreinte)![1]).toBe(jobs.verifications!.match(empreinte)![1])
    expect(jobs.parcours!.indexOf('npm run e2e')).toBeLessThan(jobs.parcours!.indexOf('PUBLIEE'))
  })
})

describe('la suite de la chaîne', () => {
  it('le déploiement attend la porte, l’étiquette attend la page publiée et Safari', () => {
    expect(dependances('deploiement')).toEqual(['porte'])
    expect(dependances('page-publiee')).toEqual(['deploiement'])
    expect(dependances('etiquette')).toEqual(['page-publiee', 'webkit'])
    // Une condition avec always() passerait outre une porte rouge.
    for (const job of ['deploiement', 'etiquette']) expect(reglage(job, 'if')).toBe(SUR_MAIN)
    expect(reglage('page-publiee', 'if')).toBeUndefined()
  })

  it('les droits restent au plus juste, et chaque action est épinglée', () => {
    expect(entete).toMatch(/^permissions:\n {2}contents: read\n\n/m)
    expect(Object.keys(jobs).filter((j) => /^ {4}permissions:/m.test(jobs[j]!))).toEqual(['deploiement', 'etiquette'])
    for (const f of readdirSync('.github/workflows')) for (const [, action] of readFileSync(`.github/workflows/${f}`, 'utf8').matchAll(/uses: (.*)/g)) expect(action, f).toMatch(/^[\w-]+\/[\w-]+@[0-9a-f]{40} # v\d/)
  })

  it('« npm run porte » joue en local tout ce que la porte exige, la suite entière d’un coup', () => {
    expect(scripts.porte).toBe('npm run lint && npm run typecheck && npm test && npm run build && npm run e2e')
    expect(scripts.e2e).toBe('playwright test')
    const joue = `${jobs.verifications}${jobs.parcours}`
    for (const commande of scripts.porte!.split(' && ')) expect(joue, commande).toContain(commande)
  })
})
