import { ALLURE } from '../core/allure'

/** La guitare de la famille, en petit : dessin original, sans ses décorations. */
export function DessinGuitare({ taille }: { taille: number }) {
  return (
    <svg className="dessin-guitare" viewBox="0 0 64 64" width={taille} height={taille} aria-hidden="true">
      <g transform="rotate(42 32 32)">
        <g stroke={ALLURE.encre} strokeWidth="1.6" strokeLinejoin="round">
          <path fill={ALLURE.bois} d="M32 25c8 0 12 4 11.5 9-.3 3-2.5 4-2.5 6s6 4 6 11c0 8-6 12-15 12s-15-4-15-12c0-7 6-9 6-11s-2.2-3-2.5-6C20 29 24 25 32 25z" />
          <rect fill={ALLURE.manche} x="28" y="13" width="8" height="21" />
          <path fill={ALLURE.tete} d="M27 13l-1-10q6-3 12 0l-1 10z" />
        </g>
        <circle cx="32" cy="41" r="4.5" fill={ALLURE.encre} />
        {/* Six mécaniques, trois de chaque côté. */}
        {[4, 7.5, 11].flatMap((y) => [24.5, 39.5].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.7" fill={ALLURE.corde} stroke={ALLURE.encre} strokeWidth="0.9" />))}
        <path d="M28.5 16h7M28.5 20h7M28.5 24h7M28.5 28h7" stroke={ALLURE.frette} strokeWidth="1" />
        <path d="M30 12v41M32 12v41M34 12v41" stroke={ALLURE.corde} strokeWidth="0.8" />
        <rect x="26" y="52" width="12" height="4" rx="1" fill={ALLURE.chevalet} />
      </g>
    </svg>
  )
}
