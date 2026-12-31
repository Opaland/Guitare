import type { CSSProperties } from 'react'
import { LIGNE_DE_LA_CLE, LIGNES_DE_PORTEE, lignesAjoutees, degre, type Portee } from '../core/portee'

/** La clé de sol, 1000 unités pour quatre interlignes, posée sur la ligne du Sol. Tracé de Bravura (Steinberg, licence SIL OFL 1.1). */
const CLE_DE_SOL =
  'M376 -415C374 -427 376 -428 382 -434C490 -535 572 -662 572 -815C572 -902 548 -988 507 -1048C492 -1070 466 -1098 455 -1098C441 -1098 410 -1072 390 -1050C316 -968 292 -843 292 -739C292 -681 299 -616 306 -575C308 -563 309 -561 297 -551C153 -432 0 -289 0 -87C0 87 119 252 364 252C387 252 413 250 433 246C444 244 446 243 448 255C460 322 475 409 475 456C475 604 375 622 316 622C262 622 236 606 236 593C236 586 245 583 268 576C299 567 335 540 335 482C335 427 300 380 239 380C172 380 132 433 132 495C132 560 171 658 322 658C389 658 519 628 519 458C519 401 501 306 490 244C488 232 489 233 503 227C604 187 671 102 671 -11C671 -139 577 -252 430 -252C404 -252 404 -252 401 -270ZM470 -943C503 -943 530 -916 530 -861C530 -750 435 -660 356 -591C349 -585 345 -586 343 -599C339 -625 337 -659 337 -691C337 -847 409 -943 470 -943ZM361 -262C364 -243 364 -244 346 -238C258 -208 201 -129 201 -44C201 46 248 110 316 133C324 136 336 139 343 139C351 139 355 134 355 128C355 121 347 118 340 115C298 97 268 54 268 8C268 -49 307 -92 368 -109C384 -113 386 -112 388 -101L438 197C440 208 439 208 424 211C408 214 388 216 368 216C193 216 80 119 80 -20C80 -79 90 -158 173 -252C233 -319 279 -356 326 -394C336 -402 338 -401 340 -390ZM430 -103C428 -115 429 -118 441 -117C522 -110 589 -42 589 46C589 109 551 160 495 188C483 194 481 194 479 182Z'

/** Les cinq lignes et la clé, derrière une rangée de notes. */
export function LignesDePortee({ portee: { interligne, hauteur, bas } }: { portee: Portee }) {
  const y = (degre: number) => bas - (degre * interligne) / 2
  return (
    <svg className="portee" width="100%" height={hauteur} aria-hidden="true">
      {LIGNES_DE_PORTEE.map((d) => (
        <line key={d} x1="0" x2="100%" y1={y(d)} y2={y(d)} />
      ))}
      <path d={CLE_DE_SOL} transform={`translate(0 ${y(LIGNE_DE_LA_CLE)}) scale(${interligne / 250})`} />
    </svg>
  )
}

/** Les petites lignes d'une note trop grave ou trop aiguë pour la portée. Celle qui la traverse s'arrête à ses bords : le signe reste net. */
export function LignesAjoutees({ midi, interligne, debord }: { midi: number; interligne: number; debord: number }) {
  return lignesAjoutees(midi).map((l) => (
    <span key={l} className={`ligne-ajoutee${l === degre(midi) ? ' coupee' : ''}`} style={{ top: `calc(50% + ${((degre(midi) - l) * interligne) / 2}px)`, '--debord': `${debord}px` } as CSSProperties} aria-hidden="true" />
  ))
}
