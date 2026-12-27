import { useState } from 'react'
import { appareilGarde } from '../core/stockage'

/** Données de site interdites, mémoire pleine : le parent l'apprend avant de perdre une étoile, pas après (lot 19). */
export function RienGarde() {
  const [garde] = useState(appareilGarde)
  if (garde) return null
  return (
    <section className="carte alerte" data-testid="rien-garde">
      <p>
        <strong>Ce navigateur refuse de garder les étoiles, les séances faites et vos réglages.</strong> Tout marche, mais ce que vous ferez
        aujourd'hui sera oublié en fermant. Dans les réglages du navigateur, autorisez les cookies et données de site ; ou libérez de la place sur
        l'appareil.
      </p>
    </section>
  )
}
