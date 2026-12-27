import { barre, type Doigte } from '../core/accords'
import { CORDES } from '../core/guitare'
import { couleur, nom } from '../core/notes'

/**
 * Le manche vu de face, comme on le dessine dans les méthodes : la grosse
 * corde à gauche, la tête de la guitare en haut. Un rond plein = un doigt, de la
 * couleur de la note qu'il fait sonner ; un petit cercle creux = corde à vide.
 */
export function Diagramme({ doigte, titre }: { doigte: Doigte; titre: string }) {
  const L = 200
  const H = 190
  const gauche = 25
  const haut = 40
  const pasCorde = (L - 2 * gauche) / 5
  const pasCase = (H - haut - 14) / 3
  const description = doigte
    .map((c, i) => `corde ${CORDES[i]!.numero} : ${c < 0 ? 'ne pas gratter' : c === 0 ? 'à vide' : `case ${c}`}`)
    .join(', ')
  const couche = barre(doigte)
  return (
    <svg className="diagramme" viewBox={`0 0 ${L} ${H}`} role="img" aria-label={`${titre} — ${description}${couche.length ? ' ; un seul doigt couché sur les deux cordes de la case 1' : ''}`}>
      <rect x={gauche - 3} y={haut - 6} width={L - 2 * gauche + 6} height="6" rx="2" fill="#2b2140" />
      {[1, 2, 3].map((c) => (
        <line key={c} x1={gauche} x2={L - gauche} y1={haut + c * pasCase} y2={haut + c * pasCase} stroke="#b9a98f" strokeWidth="3" />
      ))}
      {couche.length > 0 && (
        <rect
          x={gauche + couche[0]! * pasCorde - 15}
          y={haut + 0.5 * pasCase - 15}
          width={(couche.length - 1) * pasCorde + 30}
          height="30"
          rx="15"
          fill="#2b2140"
        />
      )}
      {doigte.map((c, i) => {
        const x = gauche + i * pasCorde
        const midi = CORDES[i]!.midi + Math.max(0, c)
        const teinte = couleur(midi)
        return (
          <g key={i} opacity={c < 0 ? 0.35 : 1}>
            <line x1={x} x2={x} y1={haut} y2={H - 14} stroke="#8c7a5e" strokeWidth={1.5 + (5 - i) * 0.5} />
            {c < 0 && (
              <path d={`M${x - 6} 14l12 12M${x + 6} 14l-12 12`} stroke="#2b2140" strokeWidth="3" strokeLinecap="round" />
            )}
            {/* À vide : un petit cercle creux, pour ne pas le prendre pour un doigt (revue globale, C5). */}
            {c === 0 && <circle className="a-vide" cx={x} cy="20" r="7" fill="none" stroke="#2b2140" strokeWidth="3" />}
            {c > 0 && (
              <>
                <circle className="doigt" cx={x} cy={haut + (c - 0.5) * pasCase} r="13" fill={teinte.fond} stroke="#2b2140" strokeWidth="2" />
                <text x={x} y={haut + (c - 0.5) * pasCase + 4} textAnchor="middle" fontSize="10" fontWeight="800" fill={teinte.texte}>
                  {nom(midi)}
                </text>
              </>
            )}
          </g>
        )
      })}
    </svg>
  )
}
