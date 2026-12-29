---
name: verifier-pwa
description: Vérifier que Do Ré Mi Couleurs se distribue bien en application installée - page publiée, manifeste, icônes, hors ligne, annonce d'une nouvelle version. À utiliser après un déploiement ou un changement du service worker, du manifeste ou des sons.
---

# Vérifier la PWA

1. Page publiée : `node scripts/verifier-pwa.mjs` (derrière un proxy :
   `NODE_USE_ENV_PROXY=1`). Une version attendue se compare à la sortie de la
   build : `dist/sw.js`.
2. Sur la build : `npm run e2e` joue l'installation, le hors-ligne et le
   bandeau « Il y a du nouveau » (`tests/e2e/nouveaute.spec.ts`).
3. Ce qui ne se vérifie qu'en main : installation sur un vrai iPhone et une
   vraie tablette Android, reprise de l'application après un déploiement.
   Ne jamais l'annoncer comme fait.

Le service worker est `src/sw.modele.js`, la veille des versions
`src/miseAJour.ts`. L'application se précharge tout ou rien : un fichier ajouté
à `public/` pèse sur la première visite. Les sons (`public/sons/`) viennent
ensuite, chacun à part : un son manqué ne bloque rien et se rattrape à la visite
suivante.
