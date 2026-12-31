import { useCallback, useEffect, useRef, useState } from 'react'
import { useSilenceEnPartant } from '../audio/silence'
import { jouerNote } from '../audio/synthe'
import { ajouterEtoileDuJeu, lireEtoilesDuJeu, type JeuDOreille } from '../core/progres'
import { lireLa } from '../core/reglages'
import { suivreLeStockage } from '../core/stockage'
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

/** Les étoiles de ce jeu, gardées dans l'appareil comme celles des morceaux (#178). */
export function useEtoiles(jeu: JeuDOreille) {
  const [nombre, setNombre] = useState(() => lireEtoilesDuJeu(jeu))
  useEffect(() => {
    const relire = () => setNombre(lireEtoilesDuJeu(jeu))
    const quitter = suivreLeStockage(relire)
    // Un autre onglet en gagne, ou remet tout à zéro.
    window.addEventListener('storage', relire)
    return () => {
      quitter()
      window.removeEventListener('storage', relire)
    }
  }, [jeu])
  return { nombre, gagner: () => setNombre(ajouterEtoileDuJeu(jeu)) }
}

/** Le plus que le dessin sache montrer : au-delà il ne recule pas, il reste plein. */
const AU_PLUS = 1099

/** Dix petites en font une grande, dix grandes une cerclée : l'enfant voit son trésor grandir sans lire un nombre, sur une place qui ne change jamais (#178, #187). */
export function Etoiles({ nombre }: { nombre: number }) {
  const dessinees = Math.min(nombre, AU_PLUS)
  const cerclees = Math.floor(dessinees / 100)
  const grandes = Math.floor(dessinees / 10) % 10
  const dizaines = Math.floor(dessinees / 10)
  /** Ce qu'il y avait avant : seule une étoile qui naît sous ses yeux bondit, pas celles qu'il retrouve en arrivant. */
  const [avant, setAvant] = useState({ dizaines, cerclees, grandes })
  // Remises à zéro dans un autre onglet : la prochaine sera de nouveau une naissance.
  if (dizaines < avant.dizaines) setAvant({ dizaines, cerclees, grandes })
  const etoile = (cle: string, nait: boolean, cerclee = false) => (
    <span key={cle} className={[cerclee && 'cerclee', nait && 'nait'].filter(Boolean).join(' ') || undefined}>
      <Etoile />
    </span>
  )
  // Passé une centaine, les grandes repartent de zéro : toutes celles qui viennent sont neuves.
  const grandesDAvant = cerclees > avant.cerclees ? 0 : avant.grandes
  return (
    <p className="rang-etoiles" role="img" aria-label={compter(nombre)} data-testid="etoiles">
      {/* Les cerclées avec les grandes : couché, la place n'a que deux rangées. */}
      <span className="grandes">
        {Array.from({ length: cerclees }, (_, i) => etoile(`c${i}`, i >= avant.cerclees, true))}
        {Array.from({ length: grandes }, (_, i) => etoile(`g${i}`, i >= grandesDAvant))}
      </span>
      <span className="petites">{Array.from({ length: dessinees % 10 }, (_, i) => etoile(`p${i}`, false))}</span>
    </p>
  )
}

const compter = (nombre: number) => `${nombre} étoile${nombre > 1 ? 's' : ''}`

/** Le nombre exact, pour le parent. */
export function EtoilesPourLeParent({ nombre }: { nombre: number }) {
  if (nombre === 0) return null
  return (
    <p className="discret" data-testid="etoiles-en-clair">
      Votre enfant a {compter(nombre)} à ce jeu{nombre < 10 ? '.' : nombre < 100 ? '\u00a0: une grande en vaut dix.' : '\u00a0: une grande en vaut dix, une cerclée en vaut cent.'}
    </p>
  )
}

/** Le temps que l'oreille reste, après une tape. */
const RAPPEL = 1200

/** Il tape pendant le modèle : une oreille le lui rappelle, sans un son ni une erreur (#178). Elle s'éteint quand vient son tour, et ne revient pas s'il réussit aussitôt. */
export function useRappel(aLui: boolean) {
  const [rappel, setRappel] = useState({ fois: 0, visible: false })
  if (aLui && rappel.visible) setRappel({ ...rappel, visible: false })
  const fin = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(fin.current), [])
  const rappeler = () => {
    window.clearTimeout(fin.current)
    setRappel((r) => ({ fois: r.fois + 1, visible: true }))
    fin.current = window.setTimeout(() => setRappel((r) => ({ ...r, visible: false })), RAPPEL)
  }
  return { rappel, rappeler }
}

/** Le doigt : à toi. L'oreille, à la même place : on écoute encore. */
export function AQuiLeTour({ aLui, rappel }: { aLui: boolean; rappel: { fois: number; visible: boolean } }) {
  return (
    <span className="a-qui" aria-hidden="true">
      <span className={`a-toi${aLui ? ' oui' : ''}${rappel.visible ? ' cache' : ''}`}>👇</span>
      {/* La clé : une tape de plus la fait bouger de nouveau. */}
      <span key={rappel.fois} className={`ecoute-encore${rappel.visible ? '' : ' cache'}`} data-testid="ecoute-encore">
        👂
      </span>
    </span>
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
