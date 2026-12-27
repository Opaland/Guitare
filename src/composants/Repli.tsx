import type { ReactNode } from 'react'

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

/** Amène un titre à l'écran, en dépliant la carte qui le cache. */
export function montrer(id: string): void {
  const titre = document.getElementById(`t-${id}`)
  const carte = titre?.closest('section')?.querySelector<HTMLDetailsElement>('details.repli')
  if (carte) carte.open = true
  titre?.scrollIntoView()
}
