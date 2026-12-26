import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

// Le « jour » des séances est celui de l'appareil : les tests se jouent à l'heure de Paris,
// pour qu'un calcul fait en temps universel se voie (vérification des tests du lot 7).
process.env.TZ = 'Europe/Paris'

/**
 * Service worker écrit à la main (pas de dépendance) : après le build, la
 * liste des fichiers de dist/ est gravée dans sw.js avec une empreinte, pour
 * que l'application marche sans réseau une fois ouverte une première fois.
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
      const modele = readFileSync(join(process.cwd(), 'src/sw.modele.js'), 'utf8')
      writeFileSync(
        join(dist, 'sw.js'),
        modele
          .replace('__VERSION__', empreinte.digest('hex').slice(0, 16))
          .replace("'__FICHIERS__'", JSON.stringify(['./', ...fichiers])),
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
    include: ['tests/unit/**/*.test.ts'],
  },
})
