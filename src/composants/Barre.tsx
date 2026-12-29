import { lien } from '../route'

export type Ici = 'jouer' | 'instruments' | 'parents'

const LIEUX: readonly [Ici, string, string][] = [
  ['jouer', '', 'Jouer'],
  ['instruments', 'instruments', 'Instruments'],
  ['parents', 'parents', 'Parents'],
]

/** La barre du bas des trois grands lieux (lot 39). Les écrans où l'on joue ou accorde n'en ont pas : la place est à l'instrument. */
export function Barre({ ici }: { ici: Ici }) {
  return (
    <nav className="barre" aria-label="Se repérer">
      {LIEUX.map(([id, route, nom]) => (
        <a key={id} href={lien(route)} aria-current={id === ici ? 'page' : undefined}>
          {nom}
        </a>
      ))}
    </nav>
  )
}
