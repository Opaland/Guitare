import { barre, type Doigte } from '../core/accords'
import { ALLURE } from '../core/allure'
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
      {/* La tête verte et ses six mécaniques, le sillet, le manche bleu à frettes moulées. */}
      <rect className="tete" x="0" y="0" width={L} height={haut - 4} rx="10" fill={ALLURE.tete} />
      {[9, 20, 31].flatMap((y) => [6, L - 6].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="4" fill={ALLURE.corde} stroke={ALLURE.encre} strokeWidth="1.5" />))}
      <rect className="touche-manche" x={gauche - 13} y={haut} width={L - 2 * gauche + 26} height={H - haut} fill={ALLURE.manche} />
      <rect x={gauche - 13} y={haut - 6} width={L - 2 * gauche + 26} height="6" fill={ALLURE.sillet} stroke={ALLURE.encre} strokeWidth="1" />
      {[1, 2, 3].map((c) => (
        <line key={c} x1={gauche - 13} x2={L - gauche + 13} y1={haut + c * pasCase} y2={haut + c * pasCase} stroke={ALLURE.frette} strokeWidth="4" />
      ))}
      {couche.length > 0 && (
        <rect
          x={gauche + couche[0]! * pasCorde - 15}
          y={haut + 0.5 * pasCase - 15}
          width={(couche.length - 1) * pasCorde + 30}
          height="30"
          rx="15"
          fill={ALLURE.encre}
          stroke={ALLURE.anneau}
          strokeWidth="2"
        />
      )}
      {doigte.map((c, i) => {
        const x = gauche + i * pasCorde
        const midi = CORDES[i]!.midi + Math.max(0, c)
        const teinte = couleur(midi)
        return (
          <g key={i}>
            <line x1={x} x2={x} y1={haut} y2={H} stroke={ALLURE.corde} strokeWidth={1.2 + (5 - i) * 0.4} opacity={c < 0 ? 0.35 : 1} />
            {c < 0 && (
              <path d={`M${x - 6} 14l12 12M${x + 6} 14l-12 12`} stroke={ALLURE.encre} strokeWidth="3" strokeLinecap="round" />
            )}
            {/* À vide : un petit cercle creux, pour ne pas le prendre pour un doigt (revue globale, C5). */}
            {c === 0 && <circle className="a-vide" cx={x} cy="20" r="7" fill="none" stroke={ALLURE.encre} strokeWidth="3" />}
            {c > 0 && (
              <>
                <circle className="doigt" cx={x} cy={haut + (c - 0.5) * pasCase} r="13" fill={teinte.fond} stroke={ALLURE.anneau} strokeWidth="2.5" />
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
