# Revue de personas — lot 4 (accords magiques, séances), 26/12/2026

Faite par `revue-personas` sur la branche `lot-4-accords`, lot et parcours
complet. Aucun bloquant. Les cinq accords sont justes corde par corde et au
clavier ; les corrections du lot 3 tiennent. Les sept points gênants sont
corrigés dans le lot 5.

| # | Persona | Trouvaille | Correction (lot 5) | Test |
| --- | --- | --- | --- | --- |
| G3 | Samia | La séance 5 ouvre Do au clavier au lieu du Mi mineur à la guitare | Route `accords/mim/guitare` | `seances.test.ts`, `parents.spec.ts` « séance 5 » |
| G5 | Claire | Séance 7 : parent et enfant sur la même touche | Le parent accompagne à la guitare | `seances.test.ts` « séance 7 » |
| G4 | Samia | Pas de retour vers la séance depuis un morceau | Lien « Revenir à la séance du jour » sur chaque écran ouvert depuis une étape | `parents.spec.ts` « revenir à la séance » |
| G1 | Cédric | Fa : trois ronds pour « deux doigts » | Barré dessiné, légende et description | `accords.test.ts` « barré », `accords.spec.ts` « Fa » |
| G6 | Claire | « Vers 5 ou 6 ans » contredit les accords à un doigt | Textes alignés : essayer sans insister, poser le doigt pour lui | — (texte) |
| G7 | Claire | La ronde ignore le diapason du clavier | Le La réglé est transmis aux accords et aux touches | `accords.spec.ts` « diapason » |
| G2 | Petit Loup | Clavier des accords sous le bas de l'écran | Clavier remonté sous la ronde, touches élargies à 48 px | `accords.spec.ts` « 360 × 640 » |

Détails corrigés aussi : « sans l'autre main », conseil du Mi mineur en
version parent, « un, deux… jusqu'à quatre », guitare accordée rappelée en
séance 8, « Tout remettre à zéro » efface aussi les séances, « C'est fait »
n'affiche plus aussitôt la séance suivante. Détails laissés : `docs/LOTS.md`.

Gaspard, Mamie Odile : critère tenu.
