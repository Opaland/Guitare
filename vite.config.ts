import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/**
 * Service worker écrit à la main (pas de dépendance) : après le build, la
 * liste des fichiers de dist/ est gravée dans sw.js avec une empreinte, pour
 * que l'application marche sans réseau une fois ouverte une première fois.
 * Les sons sont à part : un son manqué se rattrape (#124). Chaque fichier a aussi son empreinte :
 * ce qui se rattrape après l'installation est de cette version-là, ou n'est pas gardé (lot 54).
 */
function serviceWorker(): Plugin {
  return {
    name: 'guitare-service-worker',
    apply: 'build',
    closeBundle() {
      const dist = join(process.cwd(), 'dist')
      const fichiers: string[] = []
      const parcourir = (dossier: string) => {
        for (const nom of readdirSync(dossier)) {
          const chemin = join(dossier, nom)
          if (statSync(chemin).isDirectory()) parcourir(chemin)
          else if (nom !== 'sw.js') fichiers.push(relative(dist, chemin).split('\\').join('/'))
        }
      }
      parcourir(dist)
      fichiers.sort()
      const empreinte = createHash('sha256')
      for (const f of fichiers) empreinte.update(f).update(readFileSync(join(dist, f)))
      const estUnSon = (f: string) => f.startsWith('sons/') && f.endsWith('.mp3')
      const empreinteDe = (f: string) => createHash('sha256').update(readFileSync(join(dist, f))).digest('hex')
      const sons = Object.fromEntries(fichiers.filter(estUnSon).map((f) => [f, empreinteDe(f)]))
      const appli = fichiers.filter((f) => !estUnSon(f))
      const modele = readFileSync(join(process.cwd(), 'src/sw.modele.js'), 'utf8')
      writeFileSync(
        join(dist, 'sw.js'),
        modele
          .replace('__VERSION__', empreinte.digest('hex').slice(0, 16))
          .replace("'__FICHIERS__'", JSON.stringify(['./', ...appli]))
          .replace("'__EMPREINTES__'", JSON.stringify(Object.fromEntries([['./', empreinteDe('index.html')], ...appli.map((f) => [f, empreinteDe(f)])])))
          .replace("'__SONS__'", JSON.stringify(sons)),
      )
    },
  }
}

export default defineConfig({
  // Chemins relatifs : la même build marche sur GitHub Pages (/Guitare/),
  // en local et derrière n'importe quel sous-dossier.
  base: './',
  plugins: [react(), serviceWorker()],
  test: {
    // Le détecteur essaie des centaines de sons : sous instrumentation (tests de mutation), il lui faut plus de 5 s.
    testTimeout: 30_000,
    include: ['tests/unit/**/*.test.ts'],
    // Un fuseau loin de Greenwich : « le jour de l'appareil » doit se voir dans les tests.
    env: { TZ: 'Pacific/Auckland' },
  },
})
