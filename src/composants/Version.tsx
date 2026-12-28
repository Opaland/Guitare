import { insecable } from '../core/typographie'
import { JOURNAL } from './journal'

/** L'étiquette de version, pour le parent : un toucher, et les trois points à retenir. */
export function Version() {
  const v = JOURNAL[0]!
  return (
    <details className="version-appli" onToggle={(e) => e.currentTarget.scrollIntoView({ block: 'nearest' })}>
      <summary>Version {v.version}</summary>
      <ul>
        {v.lignes.slice(0, 3).map((l) => (
          <li key={l}>{insecable(l)}</li>
        ))}
      </ul>
    </details>
  )
}
