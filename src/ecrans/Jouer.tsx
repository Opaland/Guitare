import { useMemo, useState } from 'react'
import { useSilenceEnPartant } from '../audio/silence'
import { jouerNote, type Timbre } from '../audio/synthe'
import { Clavier } from '../composants/Clavier'
import { Page } from '../composants/Page'
import { reperesCourants } from '../core/notes'
import { lireLa } from '../core/reglages'
import { useFenetre } from '../fenetre'

/**
 * Le jeu libre : l'écran est un instrument. Rien à réussir, rien à lire —
 * on touche, ça sonne. Pas de micro ici.
 */
export function Jouer() {
  const [timbre, setTimbre] = useState<Timbre>('clavier')
  const [jouees, setJouees] = useState(0)
  // Sur un téléphone étroit, sept touches (du Do au Si) : à huit, chacune ferait moins de 48 px (règle 7).
  const { largeur } = useFenetre()
  // Le piano de la famille a onze blanches : sous 600 px, elles tiennent sur deux rangées.
  const piano = reperesCourants() === 'piano'
  const blanches = piano ? 11 : largeur < 400 ? 7 : 8
  const la = useMemo(lireLa, [])
  useSilenceEnPartant()

  return (
    <Page titre="Jouer librement">
      <div className="clavier-large jeu-libre" data-jouees={jouees}>
        <Clavier
          blanches={blanches}
          deuxRangees={piano && largeur < 600}
          etiquette="Le clavier à l'écran"
          onJouer={(midi) => {
            jouerNote(midi, 1.4, timbre, 0, la)
            setJouees((n) => n + 1)
          }}
        />
      </div>
      <div className="deux-sons" role="group" aria-label="Le son">
        <button className="choix-son" aria-pressed={timbre === 'clavier'} aria-label="Son de piano" onClick={() => setTimbre('clavier')}>
          <svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true">
            <rect x="6" y="14" width="52" height="36" rx="5" fill="none" stroke="currentColor" strokeWidth="3" />
            <path d="M19 14v36M32 14v36M45 14v36" fill="none" stroke="currentColor" strokeWidth="3" />
            <path d="M15 15h8v20h-8zM28 15h8v20h-8zM41 15h8v20h-8z" fill="currentColor" />
          </svg>
        </button>
        <button className="choix-son" aria-pressed={timbre === 'corde'} aria-label="Son de guitare" onClick={() => setTimbre('corde')}>
          <svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M40 24L56 8M52 6l6 6" />
            <path d="M38 22c-6-2-10 2-12 6-2 4-8 2-12 6-6 6-4 16 2 20s14 4 20-2c4-4 2-10 6-12 4-2 8-6 6-12" />
            <circle cx="27" cy="39" r="5" />
          </svg>
        </button>
      </div>
      <section className="carte pour-le-parent">
        <h2>Pour le parent</h2>
        <p>
          Ici, rien à réussir : votre enfant touche, ça sonne. Plusieurs doigts à la fois, c'est permis. Les deux dessins changent le son
          (piano ou guitare).
        </p>
        <p className="discret">
          Idées : « joue-moi la pluie » (à droite, vite), « joue-moi l'éléphant » (à gauche, lentement), ou chantez une note qu'il
          cherche sur l'écran. Pas besoin du vrai instrument, ni du micro.
        </p>
      </section>
    </Page>
  )
}
