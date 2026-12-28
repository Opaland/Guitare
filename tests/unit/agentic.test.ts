import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const lire = (f: string) => readFileSync(f, 'utf8')
const agents = readdirSync('.claude/agents').filter((f) => f.endsWith('.md'))
const competences = readdirSync('.claude/skills')
const scripts = Object.keys(JSON.parse(lire('package.json')).scripts)

const entete = (texte: string) => {
  const bloc = /^---\n([\s\S]*?)\n---\n/.exec(texte)?.[1] ?? ''
  return Object.fromEntries(bloc.split('\n').map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]))
}

describe('agents et compétences', () => {
  const fiches = [...agents.map((f) => [f.replace('.md', ''), `.claude/agents/${f}`]), ...competences.map((c) => [c, `.claude/skills/${c}/SKILL.md`])] as [string, string][]

  it.each(fiches)('%s : nom, description, et rien qui n’existe pas', (nom, chemin) => {
    const texte = lire(chemin)
    expect(entete(texte).name).toBe(nom)
    expect(entete(texte).description?.length).toBeGreaterThan(40)
    for (const [, s] of texte.matchAll(/npm run ([a-z0-9:-]+)/g)) expect(scripts, `npm run ${s}`).toContain(s)
    for (const [, f] of texte.matchAll(/`((?:src|docs|tests|scripts|public|\.claude|\.github)\/[\w./-]+)`/g)) expect(existsSync(f!), f).toBe(true)
  })

  it('la compétence de revue nomme chaque persona, et chaque relecteur', () => {
    const revue = lire('.claude/skills/revue-lot/SKILL.md')
    for (const a of agents.map((f) => f.replace('.md', '')).filter((a) => a !== 'revue-personas')) expect(revue, a).toContain(`\`${a}\``)
  })
})

const garde = (command: string, cwd = process.cwd()) =>
  spawnSync('node', [resolve('.claude/hooks/garde.mjs')], { input: JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd }), encoding: 'utf8' })

describe('le garde-fou des commandes git', () => {
  it.each([
    'git push --force origin claude/x',
    'git push -f',
    'git push --force-with-lease origin claude/x',
    'git push origin +claude/x',
    'git push origin main',
    'git push origin HEAD:main',
    'git push -u origin HEAD:refs/heads/main',
    'cd /tmp && git push origin main',
    'git -C /tmp push --force',
    'git commit --no-verify -m x',
    'git commit -n -m x',
  ])('refuse « %s »', (commande) => {
    const r = garde(commande)
    expect(r.status).toBe(2)
    expect(r.stderr).toMatch(/Refusé/)
  })

  it.each(['git push -u origin claude/x', 'git push origin claude/main-menu', 'git log main', 'echo "git push --force"', 'git fetch origin main && git status'])('laisse passer « %s »', (commande) => {
    expect(garde(commande).status).toBe(0)
  })

  const projet = (lint: string) => {
    const d = mkdtempSync(join(tmpdir(), 'garde-'))
    writeFileSync(join(d, 'package.json'), JSON.stringify({ scripts: { lint, typecheck: 'node -e ""' } }))
    return d
  }

  it('refuse un commit quand le lint casse, et le laisse passer quand il est vert', () => {
    expect(garde('git commit -m x', projet('node -e "process.exit(1)"')).status).toBe(2)
    expect(garde('git commit -m x', projet('node -e ""')).status).toBe(0)
  })

  it('est branché dans les réglages du dépôt', () => {
    const reglages = lire('.claude/settings.json')
    expect(reglages).toContain('garde.mjs')
    expect(reglages).toContain('demarrage.mjs')
  })
})
