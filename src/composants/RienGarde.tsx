import { useEffect, useState } from 'react'
import { etatDeLAppareil, suivreLeStockage } from '../core/stockage'
import { lien, useIci } from '../route'

/**
 * Données de site interdites, mémoire pleine : le parent l'apprend avant de perdre une étoile, pas après (lot 19).
 * Et si une écriture est refusée plus tard, l'alerte arrive à ce moment-là ; elle part quand l'appareil accepte (#153).
 * `courte` : sur l'écran de l'enfant, elle laisse la place à ses chansons, et mène au texte entier.
 */
export function RienGarde({ courte = false }: { courte?: boolean }) {
  const [etat, setEtat] = useState(etatDeLAppareil)
  const ici = useIci()
  useEffect(() => {
    const regarder = () => setEtat(etatDeLAppareil())
    // Une écriture a pu être refusée entre le premier dessin et l'abonnement.
    regarder()
    return suivreLeStockage(regarder)
  }, [])
  if (etat === 'garde') return null
  const refuse = etat === 'refuse'
  return (
    <section className={`carte alerte${courte ? ' alerte-courte' : ''}`} role="status" id="rien-garde" data-testid="rien-garde">
      {courte ? (
        <p>
          <strong>{refuse ? 'Étoiles pas gardées.' : 'Mémoire presque pleine.'}</strong> <a href={lien('parents', ici)}>Que faire{'\u00a0'}?</a>
        </p>
      ) : (
        <p>
          {refuse ? (
            <>
              <strong>Ce navigateur refuse de garder les étoiles, les séances faites et vos réglages.</strong> Tout marche, mais ce que vous ferez
              aujourd'hui sera oublié en fermant.
            </>
          ) : (
            <>
              <strong>La mémoire de ce navigateur est presque pleine.</strong> Ce qui est déjà noté est gardé, mais la suite risque d'être oubliée en
              fermant.
            </>
          )}{' '}
          Dans les réglages du navigateur, autorisez les cookies et données de site ; ou libérez de la place sur l'appareil.
        </p>
      )}
    </section>
  )
}
