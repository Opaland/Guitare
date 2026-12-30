import { useState } from 'react'
import { CORDES } from '../core/guitare'
import { couleur, nom } from '../core/notes'
import { estOurs } from '../core/partition'
import { Signe } from './Signe'

/** Les six cordes à toucher, la plus grosse en haut, comme quand on regarde sa guitare. */
export function Cordes({ utiles, enAvant, onJouer, onAilleurs }: { utiles: ReadonlySet<number>; enAvant: number | null; onJouer?: (midi: number) => void; onAilleurs?: () => void }) {
  // Un doigt posé sur une corde que le morceau n'utilise pas : la corde à jouer fait signe,
  // plutôt que de laisser l'enfant sans réponse (revue du lot 6).
  const [rappel, setRappel] = useState(0)
  return (
    <div
      className="manche"
      role="group"
      aria-label={onJouer ? 'Les cordes de la guitare' : 'La corde à pincer, sur la vraie guitare'}
      onPointerDown={(e) => {
        if (onJouer && !(e.target as Element).closest('button')) {
          onAilleurs?.()
          setRappel((r) => r + 1)
        }
      }}
    >
      {CORDES.map((c) => {
        const teinte = couleur(c.midi)
        const utile = utiles.has(c.midi)
        // Une corde que le morceau n'utilise pas reste dessinée, fine, pour reconnaître
        // sa guitare — mais elle ne se touche pas et ne prend pas la place des autres.
        if (!utile) {
          return (
            <span key={c.numero} className="fil muet" aria-hidden="true">
              <span className="fil-trait" style={{ height: 1.5 + c.numero * 0.9 }} />
            </span>
          )
        }
        const dessin = (
          <>
            <span className={`gommette${estOurs(c.midi) ? ' ours' : ''}`} style={{ background: teinte.fond, color: teinte.texte }}>
              <Signe midi={c.midi} taille={16} />
              {nom(c.midi)}
            </span>
            <span className="fil-trait" style={{ height: 1.5 + c.numero * 0.9 }} />
          </>
        )
        const dite = `Corde ${c.numero}, ${nom(c.midi)}${estOurs(c.midi) ? ' grave' : ''}, ${teinte.nom}`
        const classe = `fil${enAvant === c.midi ? ' en-avant' : ''}`
        // Au micro, le manche ne se touche plus : il montre seulement où pincer sur la vraie guitare,
        // et le dit au lecteur d'écran (#156).
        if (!onJouer) {
          return (
            <span key={c.numero} className={classe} {...(enAvant === c.midi ? { role: 'img', 'aria-label': dite, 'aria-current': true } : { 'aria-hidden': true })}>
              {dessin}
            </span>
          )
        }
        return (
          <button key={enAvant === c.midi ? `${c.numero}-${rappel}` : c.numero} data-rappel={enAvant === c.midi && rappel > 0 ? rappel : undefined} className={classe} aria-label={dite} aria-current={enAvant === c.midi || undefined} onPointerDown={() => {
            setRappel(0)
            onJouer(c.midi)
          }} onClick={(e) => {
            // Clavier d'ordinateur et lecteur d'écran : un clic sans doigt (comme les touches du clavier).
            if (e.detail === 0) onJouer(c.midi)
          }}>
            {dessin}
          </button>
        )
      })}
    </div>
  )
}
