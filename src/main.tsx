import { chargerLesSons, preparer } from './audio/synthe'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { attribuer, utiliserReperes } from './core/notes'
import { lireCouleurs, lireReperes } from './core/reglages'
import './styles.css'

// Les couleurs du piano de la famille, avant le premier écran.
utiliserReperes(lireReperes())
attribuer(lireCouleurs())

createRoot(document.getElementById('racine')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* sans service worker, l'application marche ; seulement pas hors ligne */
    })
  })
}

// Les sons se lisent dès l'ouverture ; les instruments se branchent au premier toucher.
void chargerLesSons().catch(() => undefined)
window.addEventListener('pointerdown', () => void preparer().catch(() => undefined), { once: true, capture: true })
