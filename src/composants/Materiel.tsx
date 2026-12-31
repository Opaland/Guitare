import { Fragment } from 'react'
import { ALLURE } from '../core/allure'
import { couleur, nom } from '../core/notes'
import { estOurs } from '../core/partition'
import { direMateriel, type Chose, type Objet } from '../core/seances'
import { insecable } from '../core/typographie'
import { DessinGuitare } from './DessinGuitare'
import { Signe } from './Signe'

const TRAIT = { stroke: ALLURE.encre, strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const NOTE = { stroke: ALLURE.manche, fill: ALLURE.manche }

function DessinObjet({ quoi, taille }: { quoi: Objet; taille: number }) {
  if (quoi === 'guitare') return <DessinGuitare taille={taille} />
  return (
    <svg viewBox="0 0 64 64" width={taille} height={taille} data-objet={quoi} aria-hidden="true">
      {quoi === 'telephone' && (
        <>
          <rect {...TRAIT} x="18" y="5" width="28" height="54" rx="6" fill="#fff" />
          <path {...TRAIT} d="M28 53h8" />
          <path {...TRAIT} stroke={NOTE.stroke} d="M28 36V21l11-3v15" fill="none" />
          <circle cx="25" cy="36" r="4" fill={NOTE.fill} />
          <circle cx="36" cy="33" r="4" fill={NOTE.fill} />
        </>
      )}
      {quoi === 'clavier' && (
        <>
          <rect {...TRAIT} x="4" y="15" width="56" height="34" rx="5" fill="#fff" />
          <path {...TRAIT} strokeWidth="2" d="M18 34v15M32 34v15M46 34v15" />
          <path d="M14 16h8v19h-8zM28 16h8v19h-8zM42 16h8v19h-8z" fill={ALLURE.encre} />
        </>
      )}
      {/* Le doudou, premier du public. */}
      {quoi === 'public' && (
        <>
          <circle {...TRAIT} cx="15" cy="17" r="8" fill={ALLURE.bois} />
          <circle {...TRAIT} cx="49" cy="17" r="8" fill={ALLURE.bois} />
          <circle {...TRAIT} cx="32" cy="35" r="23" fill={ALLURE.bois} />
          <circle cx="23" cy="30" r="3" fill={ALLURE.encre} />
          <circle cx="41" cy="30" r="3" fill={ALLURE.encre} />
          <path {...TRAIT} d="M25 43q7 7 14 0" fill="none" />
        </>
      )}
    </svg>
  )
}

/** Une gommette telle qu'on la prépare : sa couleur, son signe, et ses oreilles si c'est l'ours. */
function GommetteAPreparer({ midi, taille, nommee }: { midi: number; taille: number; nommee: boolean }) {
  const c = couleur(midi)
  return (
    <span className={`gommette${estOurs(midi) ? ' ours' : ''}`} style={{ background: c.fond, color: c.texte, width: taille }}>
      <Signe midi={midi} taille={taille * (nommee ? 0.35 : 0.5)} />
      {nommee && nom(midi)}
    </span>
  )
}

/** Trop nombreuses pour une rangée de grandes : elles se serrent, sur deux lignes. */
const tailleDes = (notes: readonly number[], grande: number, petite: number) => (notes.length > 3 ? petite : grande)

const direGommettes = (notes: readonly number[]) => `Gommettes : ${notes.map((m) => `${couleur(m).nom}${estOurs(m) ? ', à oreilles' : ''}`).join(' ; ')}`

function DessinsDe({ chose, enPetit = false }: { chose: Chose; enPetit?: boolean }) {
  return (
    <>
      {chose.dessins?.map((d, i) => (
        <Fragment key={d}>
          {i > 0 && <span className="ou">ou</span>}
          <DessinObjet quoi={d} taille={enPetit ? 40 : chose.dessins!.length > 1 ? 44 : 52} />
        </Fragment>
      ))}
      {chose.notes?.map((m) => <GommetteAPreparer key={m} midi={m} taille={enPetit ? tailleDes(chose.notes!, 30, 18) : tailleDes(chose.notes!, 46, 26)} nommee={!enPetit && chose.notes!.length <= 3} />)}
    </>
  )
}

/** « Il vous faut » : un dessin par chose à aller chercher, et son mot dessous (lot 65). */
export function Materiel({ choses }: { choses: readonly Chose[] }) {
  return (
    <ul className="materiel" aria-labelledby="t-materiel">
      {choses.map((c) => (
        <li key={c.texte}>
          {/* Les couleurs à préparer ne sont que dans le dessin : il les dit. */}
          <span className="dessin" {...(c.notes ? { role: 'img', 'aria-label': direGommettes(c.notes) } : { 'aria-hidden': true })}>
            <DessinsDe chose={c} />
          </span>
          {insecable(c.texte)}
        </li>
      ))}
    </ul>
  )
}

/** Les mêmes, en petit, sur la carte de l'accueil : quoi aller chercher avant d'appeler l'enfant. */
export function MaterielEnPetit({ choses }: { choses: readonly Chose[] }) {
  const necessaires = choses.filter((c) => !c.auChoix)
  return (
    <span className="dessins" role="img" aria-label={`Il vous faut : ${direMateriel(necessaires)}`}>
      {necessaires.map((c) => (
        <DessinsDe key={c.texte} chose={c} enPetit />
      ))}
    </span>
  )
}
