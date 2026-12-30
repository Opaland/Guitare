import type { ReactNode } from 'react'
import { allerA } from '../focus'

/** Une carte pliée : le titre et une ligne qui dit ce qu'on y trouve ; le reste s'ouvre d'un geste. */
export function Repli({ id, titre, resume, children }: { id: string; titre: string; resume: string; children: ReactNode }) {
  return (
    <section className="carte" aria-labelledby={`t-${id}`}>
      <details className="repli">
        <summary>
          <h2 id={`t-${id}`}>{titre}</h2>
          <small>{resume}</small>
        </summary>
        <div className="dedans">{children}</div>
      </details>
    </section>
  )
}

/** Amène un titre à l'écran, en dépliant la carte qui le cache, et y pose le focus sauf à l'ouverture de l'application. */
export function montrer(id: string, focus = true): void {
  // Une guitare-jouet n'a pas de « gommettes-guitare » : l'ancien lien ouvre la carte des gommettes.
  const titre = document.getElementById(`t-${id}`) ?? document.getElementById(`t-${id.split('-')[0]}`)
  const carte = titre?.closest('section')?.querySelector<HTMLDetailsElement>('details.repli')
  if (carte) carte.open = true
  titre?.scrollIntoView()
  if (titre && focus) allerA(titre.closest('summary') ?? titre)
}
