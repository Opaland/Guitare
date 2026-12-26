# Revue de personas — lot 1 (accordeur), 26/12/2026

Faite par `revue-personas` sur la branche `lot-1-accordeur`. Toutes les
trouvailles bloquantes ou gênantes sont corrigées dans le lot 2, chacune
avec un test.

| # | Persona | Gravité | Trouvaille | Correction (lot 2) | Test |
| --- | --- | --- | --- | --- | --- |
| 1 | Gaspard | bloquant | Corde tendue jusqu'à la note de la voisine : « Une autre corde ? » en orange au lieu de « Stop ! » | Au-dessus du seuil, toujours « Stop ! » ; l'autre corde devient une hypothèse dans le texte | `guitare.test.ts`, balayage +125 à +1400 centièmes sur les six cordes |
| 2 | Cédric | bloquant | Corde très détendue : aucun geste indiqué | Le message garde « tendez-la doucement » et la distance | `guitare.test.ts`, balayage −9 à −1300 |
| 3 | Cédric | bloquant | Aiguille collée au bord : la mauvaise mécanique passe inaperçue | Distance en demi-tons affichée ; « s'il ne bouge pas, arrêtez » | `guitare.test.ts` « loin de la note » |
| 4 | Cédric | gênant | Le ✓ n'est jamais retiré | Corde décochée sur un verdict faux tenu 0,6 s | `accordeur.spec.ts` « décochée » |
| 5 | Mamie Odile | gênant | Aide micro inapplicable une fois l'application installée | Chemin par les Réglages du téléphone ajouté | `accordeur.spec.ts` « application installée » |
| 6 | Mamie Odile | gênant | Boutons de corde < 48 px à 360 px de large | Marges resserrées | `accordeur.spec.ts` « 360 px » |
| 7 | Samia | gênant | L'accueil promet « séances de 5 minutes, conseils » absents | Sous-titre ramené à ce qui existe | — (texte) |
| — | Cédric | détail | L'écran peut se mettre en veille et couper le micro | Verrou d'écran pendant l'écoute | non testé (API absente en test) |

Claire : critère tenu. Petit Loup : non concerné par ce lot.
