import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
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

/** Les étapes d'un job, chacune en texte. */
const etapes = (job: string) => jobs[job]!.split(/^ {4}steps:\n/m)[1]!.split(/^(?= {6}- )/m)
const etape = (job: string, contenu: string) => {
  const trouvees = etapes(job).filter((e) => e.includes(contenu))
  expect(trouvees, `${job} : ${contenu}`).toHaveLength(1)
  return trouvees[0]!
}
const script = (e: string) => e.split(/^ {8}run: \|\n/m)[1]!.replace(/^ {10}/gm, '')

/** Le script du job récapitulatif, joué pour de vrai avec ces résultats. */
function recapituler(job: string, resultats: string): number | null {
  return spawnSync('bash', ['-e', '-c', script(jobs[job]!)], { env: { PATH: process.env.PATH, RESULTATS: resultats } }).status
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
      // Une étape sautée compte comme réussie : seuls le rapport d'échec et la publication ont une condition.
      const conditions = etapes(job).flatMap((e) => [...e.matchAll(/^ {6}(?:- | {2})if: (.*)$/gm)].map((c) => `${e.match(/name: (.*)/)?.[1]} : ${c[1]}`))
      expect(conditions).toEqual([job === 'verifications' ? `Publier dist/ pour Pages : ${SUR_MAIN}` : "Rapport Playwright en cas d'échec : failure()"])
    }
  })
})

describe('les parts', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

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

  it('Safari est joué sur WebKit, et la porte sur Chromium', async () => {
    expect(etape('parcours-webkit', 'npm run e2e')).toMatch(/^ {8}env:\n {10}NAVIGATEUR: webkit$/m)
    expect(etape('parcours-webkit', 'playwright install')).toMatch(/ webkit$/m)
    expect(jobs.parcours).not.toContain('NAVIGATEUR')
    // Sans ce réglage, la suite se jouerait une seconde fois sur Chromium, toute verte.
    vi.stubEnv('NAVIGATEUR', 'webkit')
    vi.resetModules()
    const surWebkit = (await import('../../playwright.config')).default
    expect(surWebkit.projects!.map((p) => p.use!.defaultBrowserType)).toEqual(['webkit'])
    expect(config.projects!.map((p) => p.use!.defaultBrowserType)).toEqual(['chromium', 'chromium'])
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

describe('la comparaison des deux builds, jouée pour de vrai', () => {
  let dossier = ''
  afterEach(() => rmSync(dossier, { recursive: true, force: true }))

  it('la même build passe ; un octet de différence rend la part rouge', () => {
    dossier = mkdtempSync(join(tmpdir(), 'doremi-'))
    mkdirSync(join(dossier, 'dist'))
    const jouer = (commande: string, env: Record<string, string>) => spawnSync('bash', ['-e', '-c', commande], { cwd: dossier, env: { PATH: process.env.PATH, ...env } }).status
    const publier = script(etape('verifications', 'npm run build')).replace('npm run build\n', '')
    const comparer = script(etape('parcours', 'PUBLIEE'))
    writeFileSync(join(dossier, 'dist/index.html'), 'la build')
    expect(jouer(publier, { GITHUB_OUTPUT: join(dossier, 'sortie') })).toBe(0)
    const PUBLIEE = readFileSync(join(dossier, 'sortie'), 'utf8').match(/^empreinte=([0-9a-f]{64})$/m)![1]!
    expect(jouer(comparer, { PUBLIEE })).toBe(0)
    expect(jouer(comparer, { PUBLIEE: '' })).toBe(1)
    writeFileSync(join(dossier, 'dist/index.html'), 'la build.')
    expect(jouer(comparer, { PUBLIEE })).toBe(1)
  })
})

describe('la suite de la chaîne', () => {
  it('tout relancer ne laisse pas deux artefacts de Pages du même nom, et le déploiement prend celui de cette build', () => {
    expect(etape('verifications', 'id: artefact')).toContain('run: echo "nom=github-pages-$GITHUB_RUN_ATTEMPT" >> "$GITHUB_OUTPUT"')
    expect(etape('verifications', 'upload-pages-artifact@')).toContain('name: ${{ steps.artefact.outputs.nom }}')
    expect(jobs.verifications).toContain('artefact: ${{ steps.artefact.outputs.nom }}')
    expect(etape('deploiement', 'deploy-pages@')).toContain('artifact_name: ${{ needs.verifications.outputs.artefact }}')
  })

  it('le déploiement attend la porte, l’étiquette attend la page publiée et Safari', () => {
    expect(dependances('deploiement')).toEqual(['verifications', 'porte'])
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

describe('un miroir lent ne fait pas annuler une part (#201)', () => {
  it.each(['parcours', 'parcours-webkit'])('%s : l’installation a de la marge, et les tests gardent leur propre délai', (job) => {
    // L'installation de WebKit a pris 24 minutes le 31/12.
    expect(Number(reglage(job, 'timeout-minutes'))).toBeGreaterThanOrEqual(50)
    expect(etape(job, 'npm run e2e')).toMatch(/^ {8}timeout-minutes: 25$/m)
  })
})
