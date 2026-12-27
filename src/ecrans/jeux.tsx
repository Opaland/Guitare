import { useCallback, useEffect, useRef } from 'react'
import { useSilenceEnPartant } from '../audio/silence'
import { jouerNote } from '../audio/synthe'
import { lireLa } from '../core/reglages'
import { Etoile } from './Morceaux'

/** Ce que les trois jeux d'oreille ont en commun. */

/**
 * Des minuteurs qu'on rend en quittant l'écran, avec le son. Même chose quand l'application passe
 * derrière une autre ; `auRetrait` remet alors le jeu dans un état d'où l'enfant peut repartir.
 */
export function useMinuteurs(auRetrait: () => void) {
  const liste = useRef<number[]>([])
  const vider = useCallback(() => {
    liste.current.forEach((m) => window.clearTimeout(m))
    liste.current = []
  }, [])
  const dans = useCallback((ms: number, quoi: () => void) => {
    liste.current.push(window.setTimeout(quoi, ms))
  }, [])
  useSilenceEnPartant(() => {
    vider()
    auRetrait()
  })
  useEffect(() => vider, [vider])
  return { dans, vider }
}

/** Les jeux sonnent au diapason des autres écrans, même quand la guitare est accordée sur le clavier. */
export function fanfare() {
  const la = lireLa()
  ;[0, 4, 7].forEach((intervalle, i) => jouerNote(72 + intervalle, 0.4, 'clavier', i * 0.1, la))
}

export function Etoiles({ nombre }: { nombre: number }) {
  return (
    <p className="rang-etoiles" role="img" aria-label={`${nombre} étoile${nombre > 1 ? 's' : ''}`} data-testid="etoiles">
      {Array.from({ length: Math.min(nombre, 10) }, (_, i) => (
        <Etoile key={i} taille={30} />
      ))}
      {nombre > 10 && <strong> +{nombre - 10}</strong>}
    </p>
  )
}

/** Un seul bouton du début à la fin, dont le dessin change : au clavier d'ordinateur, on ne le perd pas. */
export function Lecture({ onClick, premier, oreille = false, inactif = false }: { onClick: () => void; premier: boolean; oreille?: boolean; inactif?: boolean }) {
  return (
    <button
      className={`bouton grand rond${premier ? ' appelle' : ''}${oreille ? ' secondaire' : ''}`}
      aria-label={premier ? 'Commencer : écouter' : 'Réécouter'}
      aria-disabled={inactif || undefined}
      onClick={
        inactif
          ? undefined
          : (e) => {
              // Texte agrandi : le jeu glisse juste assez pour que le bouton et la cible soient ensemble à l'écran (#90).
              const jeu = e.currentTarget.closest('.jeu-oreille')
              onClick()
              window.requestAnimationFrame(() => jeu?.scrollIntoView({ block: 'nearest' }))
            }
      }
    >
      {oreille ? (
        <span className="oreille-dessin" aria-hidden="true">
          👂
        </span>
      ) : (
        <svg viewBox="0 0 24 24" width="40" height="40" aria-hidden="true">
          <path d="M7 4.5v15l12.5-7.5z" fill="currentColor" />
        </svg>
      )}
    </button>
  )
}
