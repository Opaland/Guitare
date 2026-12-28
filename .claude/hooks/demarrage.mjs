// Au début d'une session dans le nuage : dépendances installées et Chromium du
// conteneur désigné, pour que « npm run porte » marche du premier coup.
import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync } from 'node:fs'
import process from 'node:process'

if (process.env.CLAUDE_CODE_REMOTE !== 'true') process.exit(0)

const racine = process.env.CLAUDE_PROJECT_DIR ?? process.cwd()
if (!existsSync(`${racine}/node_modules`)) spawnSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: racine, stdio: 'ignore' })

const chromium = `${process.env.PLAYWRIGHT_BROWSERS_PATH ?? '/opt/pw-browsers'}/chromium`
if (process.env.CLAUDE_ENV_FILE && existsSync(chromium)) appendFileSync(process.env.CLAUDE_ENV_FILE, `export CHROME=${chromium}\n`)
