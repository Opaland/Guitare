// Garde-fou avant chaque commande Bash de Claude Code (issue 41) : sortie 2 =
// la commande est refusée et la raison revient à l'agent. Il protège des
// étourderies, pas d'un contournement voulu (alias, « bash -c », script).
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import process from 'node:process'

const appel = JSON.parse(readFileSync(0, 'utf8'))

/** La ligne de commande en commandes simples, chacune en mots : guillemets ôtés, commentaires et documents en ligne écartés. */
function decouper(ligne) {
  const texte = ligne.replace(/\\\n/g, ' ').replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\n|$)/g, '$3')
  const commandes = [[]]
  let mot = null
  const finMot = () => {
    if (mot !== null) commandes.at(-1).push(mot)
    mot = null
  }
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i]
    if (c === "'" || c === '"') {
      let j = i + 1
      while (j < texte.length && texte[j] !== c) j += c === '"' && texte[j] === '\\' ? 2 : 1
      mot = (mot ?? '') + texte.slice(i + 1, j)
      i = j
    } else if (c === '\\') mot = (mot ?? '') + (texte[++i] ?? '')
    else if (c === '#' && mot === null) while (i + 1 < texte.length && texte[i + 1] !== '\n') i++
    else if (';&|()`\n'.includes(c)) {
      finMot()
      commandes.push([])
    } else if (' \t<>'.includes(c)) finMot()
    else mot = (mot ?? '') + c
  }
  finMot()
  return commandes
}

function refuser(raison) {
  process.stderr.write(`Refusé par .claude/hooks/garde.mjs : ${raison}\n`)
  process.exit(2)
}

const surMain = (dossier) => spawnSync('git', ['symbolic-ref', '--short', 'HEAD'], { cwd: dossier, encoding: 'utf8' }).stdout?.trim() === 'main'

function pousser(args, dossier) {
  if (args.some((m) => m.startsWith('--no-veri'))) refuser('« --no-verify » saute les contrôles.')
  if (args.some((m) => /^-[a-zA-Z]*f/.test(m) || m.startsWith('--force') || m.startsWith('+'))) refuser('jamais de push forcé sur ce dépôt.')
  // Après le dépôt distant viennent les branches ; sans branche (ou « HEAD »), c'est la branche courante.
  const branches = args.filter((m) => !m.startsWith('-')).slice(1)
  const courante = (branches.length === 0 || branches.includes('HEAD')) && surMain(dossier)
  if (courante || args.includes('--all') || args.includes('--mirror') || branches.some((m) => /^(?:.*:)?(?:refs\/heads\/)?main$/.test(m)))
    refuser('on ne pousse pas sur main : une PR, la porte verte, puis la fusion.')
}

function commiter(args, dossier) {
  for (let i = 0; i < args.length; i++) {
    const m = args[i]
    if (m.startsWith('--no-veri')) refuser('« --no-verify » saute les contrôles.')
    if (m === '--message') i++
    if (!/^-[a-zA-Z]/.test(m)) continue
    // « -anm x » : les lettres avant celle qui prend une valeur sont des options.
    const valeur = m.search(/[mFCct]/)
    if (m.slice(1, valeur < 0 ? undefined : valeur).includes('n')) refuser('« -n » (--no-verify) saute les contrôles.')
    if (valeur === m.length - 1) i++
  }
  const fiche = resolve(dossier, 'package.json')
  if (!existsSync(fiche)) return
  const scripts = JSON.parse(readFileSync(fiche, 'utf8')).scripts ?? {}
  for (const script of ['lint', 'typecheck'].filter((s) => s in scripts)) {
    const r = spawnSync('npm', ['run', '--silent', script], { cwd: dossier, encoding: 'utf8' })
    if (r.status !== 0) refuser(`« npm run ${script} » échoue, corrigez avant de commiter. Le contrôle se joue avant toute la commande : corrigez dans une commande, commitez dans la suivante.\n${`${r.stdout}${r.stderr}`.slice(-3000)}`)
  }
}

let dossier = appel.cwd ?? process.cwd()
for (const mots of decouper(String(appel.tool_input?.command ?? ''))) {
  if (mots[0] === 'cd' && mots[1]) dossier = resolve(dossier, mots[1])
  const debut = mots.findIndex((m) => basename(m) === 'git')
  if (debut < 0) continue
  let ici = dossier
  let i = debut + 1
  for (; mots[i]?.startsWith('-'); i++) {
    if (mots[i] === '-C') ici = resolve(ici, mots[++i] ?? '.')
    else if (mots[i] === '-c') i++
  }
  if (mots[i] === 'push') pousser(mots.slice(i + 1), ici)
  if (mots[i] === 'commit') commiter(mots.slice(i + 1), ici)
}
