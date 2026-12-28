import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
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

  it.each(fiches)('%s : les scripts appelés par « node » existent', (_, chemin) => {
    for (const [, f] of lire(chemin).matchAll(/node ((?:scripts|\.claude)\/[\w./-]+)/g)) expect(existsSync(f!), f).toBe(true)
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
    'git push origin "main"',
    "git push origin 'HEAD:main'",
    'git push "--force" origin claude/x',
    "# l'essai\ngit push -f\n# l'autre",
    'git push -uf origin claude/x',
    'git push -fu',
    'git commit -anm x',
    'git commit -nam x',
    'git commit --no-verif -m x',
    '(git push origin main)',
    'echo $(git push origin main)',
    'git push origin main>log',
    'git push origin \\\nmain',
    'git --no-pager push origin main',
    'git --git-dir=.git push -f',
    '/usr/bin/git push -f',
    'git push --all',
    'git push --mirror',
  ])('refuse « %s »', (commande) => {
    const r = garde(commande)
    expect(r.status).toBe(2)
    expect(r.stderr).toMatch(/Refusé/)
  })

  it.each(['git push -u origin claude/x', 'git push origin claude/main-menu', 'git log main', 'echo "git push --force"', 'git fetch origin main && git status', 'git push origin claude/x # pas main', 'git commit-graph write', 'git commit -m "-n"', 'git commit -m -n'])('laisse passer « %s »', (commande) => {
    expect(garde(commande).status).toBe(0)
  })

  const projet = (lint: string, typecheck = 'node -e ""') => {
    const d = mkdtempSync(join(tmpdir(), 'garde-'))
    writeFileSync(join(d, 'package.json'), JSON.stringify({ scripts: { lint, typecheck } }))
    return d
  }

  it('refuse un commit quand le lint casse, et le laisse passer quand il est vert', () => {
    expect(garde('git commit -m x', projet('node -e "process.exit(1)"')).status).toBe(2)
    expect(garde('git commit -m x', projet('node -e ""')).status).toBe(0)
  })

  it('refuse un commit quand les types cassent', () => {
    expect(garde('git commit -m x', projet('node -e ""', 'node -e "process.exit(1)"')).status).toBe(2)
  })

  it('ne lit pas le texte d’un document en ligne comme une commande', () => {
    expect(garde('cat <<FIN > notes.txt\ngit push --force\nFIN').status).toBe(0)
    expect(garde('cat <<FIN > notes.txt\ntexte\nFIN\ngit push --force').status).toBe(2)
  })

  const depot = (branche: string) => {
    const d = projet('node -e ""')
    spawnSync('git', ['init', '-q', '-b', branche, d])
    return d
  }

  it.each(['git push', 'git push origin', 'git push -u origin HEAD'])('refuse « %s » depuis main, pas depuis une branche', (commande) => {
    expect(garde(commande, depot('main')).status).toBe(2)
    expect(garde(commande, depot('claude/x')).status).toBe(0)
  })

  it('juge l’arbre commité, pas le dossier courant', () => {
    const casse = projet('node -e "process.exit(1)"')
    const vert = projet('node -e ""')
    expect(garde(`git -C ${casse} commit -m x`, vert).status).toBe(2)
    expect(garde(`cd ${casse} && git commit -m x`, vert).status).toBe(2)
    expect(garde(`git -C ${vert} commit -m x`, casse).status).toBe(0)
  })

  it('ne lance rien dans un dépôt sans contrôles', () => {
    expect(garde('git commit -m x', mkdtempSync(join(tmpdir(), 'nu-'))).status).toBe(0)
  })

  it('est branché dans les réglages du dépôt, avant chaque commande et au début de session', () => {
    const { hooks } = JSON.parse(lire('.claude/settings.json'))
    expect(hooks.PreToolUse[0].matcher).toBe('Bash')
    expect(hooks.PreToolUse[0].hooks[0].command).toContain('.claude/hooks/garde.mjs')
    expect(hooks.SessionStart[0].hooks[0].command).toContain('.claude/hooks/demarrage.mjs')
  })
})

describe('le démarrage d’une session dans le nuage', () => {
  const demarrer = (distant: string) => {
    const d = mkdtempSync(join(tmpdir(), 'demarrage-'))
    mkdirSync(join(d, 'node_modules'))
    writeFileSync(join(d, 'chromium'), '')
    const env = { ...process.env, CLAUDE_CODE_REMOTE: distant, CLAUDE_PROJECT_DIR: d, CLAUDE_ENV_FILE: join(d, 'env'), PLAYWRIGHT_BROWSERS_PATH: d }
    const r = spawnSync('node', [resolve('.claude/hooks/demarrage.mjs')], { env, encoding: 'utf8' })
    expect(r.status, r.stderr).toBe(0)
    return existsSync(join(d, 'env')) ? lire(join(d, 'env')) : ''
  }

  it('désigne le Chromium du conteneur, et ne touche à rien sur un poste', () => {
    expect(demarrer('true')).toMatch(/^export CHROME=.*chromium\n$/)
    expect(demarrer('false')).toBe('')
  })
})

describe('la sonde hebdomadaire', () => {
  it('joue la vérification complète de la page publiée', () => {
    expect(lire('.github/workflows/sonde.yml')).toContain('node scripts/verifier-pwa.mjs https://opaland.github.io/Guitare/')
    expect(lire('.github/workflows/sonde.yml')).toContain('actions/checkout@')
  })
})
