// Garde-fou avant chaque commande Bash de Claude Code (issue 41) : sortie 2 =
// la commande est refusée et la raison revient à l'agent. Il protège des
// étourderies, pas d'un contournement voulu.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import process from 'node:process'

const appel = JSON.parse(readFileSync(0, 'utf8'))
const commande = String(appel.tool_input?.command ?? '')
// Ce qui est entre guillemets ou dans un document en ligne est du texte, pas une commande.
const nue = commande.replace(/<<-?\s*(['"]?)(\w+)\1[\s\S]*?\n\s*\2\b/g, '').replace(/'[^']*'|"(\\.|[^"\\])*"/g, '""')

function refuser(raison) {
  process.stderr.write(`Refusé par .claude/hooks/garde.mjs : ${raison}\n`)
  process.exit(2)
}

for (const morceau of nue.split(/[;&|\n]+/)) {
  const git = /(?:^|\s)git(?:\s+-[Cc]\s+\S+)*\s+(push|commit)\b(.*)$/.exec(morceau)
  if (!git) continue
  const [, verbe, suite] = git
  const mots = suite.trim().split(/\s+/)
  if (mots.includes('--no-verify') || (verbe === 'commit' && mots.includes('-n'))) refuser('« --no-verify » saute les contrôles.')
  if (verbe === 'push') {
    if (mots.some((m) => m === '-f' || m.startsWith('--force') || m.startsWith('+'))) refuser('jamais de push forcé sur ce dépôt.')
    if (mots.some((m) => /^(?:.*:)?(?:refs\/heads\/)?main$/.test(m))) refuser('on ne pousse pas sur main : une PR, la porte verte, puis la fusion.')
  } else {
    for (const script of ['lint', 'typecheck']) {
      const r = spawnSync('npm', ['run', '--silent', script], { cwd: appel.cwd, encoding: 'utf8' })
      if (r.status !== 0) refuser(`« npm run ${script} » échoue, corrigez avant de commiter.\n${`${r.stdout}${r.stderr}`.slice(-3000)}`)
    }
  }
}
