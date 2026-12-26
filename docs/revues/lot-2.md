# Revue de personas — lot 2 (piano), 26/12/2026

Faite par `revue-personas` sur la branche `lot-2-piano`. Aucun bloquant.
Les quatre points gênants sont corrigés dans le lot 3.

| # | Persona | Gravité | Trouvaille | Correction (lot 3) | Test |
| --- | --- | --- | --- | --- | --- |
| 1 | Cédric | gênant | Pincer la corde voisine sans la choisir affiche « Stop ! » et décoche la corde juste | On ne conclut rien sur la corde choisie dès qu'une autre corde est peut-être entendue | `accordeur.spec.ts` « corde voisine » |
| 2 | Gaspard | gênant | La tenue de 0,6 s survit à un silence : deux lectures brèves cochent une corde | Compteurs remis à zéro au silence | `accordeur.spec.ts` « très brèves » |
| 3 | Cédric | gênant | Le La du clavier reste après un contrôle « juste » | Tout bilan autre que « décalé » remet 440 Hz | `piano.spec.ts` « efface l'ancien réglage » |
| 4 | Claire | gênant | Bilan « juste » alors que chaque touche est dite « un peu trop haute/basse » | « Assez juste » dès qu'une touche dépasse 10 centièmes | `piano.test.ts` « ± 24 centièmes » |
| — | Cédric | détail | Deux Do surlignés pour « la touche en jaune » | Clavier du contrôle réduit à sept touches | — |
| — | Mamie Odile | détail | « Hz », « centièmes » : jargon | reporté (`docs/LOTS.md`) | — |

Les corrections du lot 1 tiennent (vérifié par la revue). Mamie Odile :
critère tenu. Petit Loup, Samia : non concernés par ce lot.
