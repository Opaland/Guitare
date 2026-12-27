# Revue des lots 12 et 11 bis — Jouer sans instrument, et la guitare-jouet

Faite par les **huit** personas (les six, plus Noé et Tonton Marc), après deux relectures
adverses. Aucun bloquant restant.

## Relectures adverses, corrigé dans chaque lot

| Lot | Trouvaille | Correction |
| --- | --- | --- |
| 11 bis (**bloquant**) | Une guitare juste prise pour un jouet (octave entendue par le micro, cordes à l'envers) | Décision dans `src/core/jouet.ts`, testée |
| 11 bis | Le choix « jouet » effaçait un « Stop ! » | L'écran redit de détendre |
| 12 | Les jeux jouaient encore, application cachée | Silence, et on repart d'un bouton |
| 12 | Zoom à plusieurs doigts, notes superposées, touches trop étroites | Corrigés ; les parcours comptent les notes qui partent |

## Personas, corrigé au lot 11 bis

| Qui | Trouvaille | Test |
| --- | --- | --- |
| Tonton Marc | La proposition « jouet » apparaissait sous l'écran | `jouet.spec` |
| Tonton Marc, Mamie Odile | Sans micro, impossible de dire que c'est un jouet | `jouet.spec` |
| Tonton Marc | Morceau de guitare qui se contredit, bilan du piano et accueil qui parlent encore d'accorder | `jouet.spec`, `piano.test` |
| Petit Loup, Noé | Téléphone couché : gommettes de l'écho hors de l'écran | `jeux.spec` |
| Petit Loup | Le doigt de l'écho montrait le vide | (sans test) |
| Claire | L'enfant qui cale dans l'écho rejouait la même suite sans fin | `jeux.spec`, `oreille.test` |
| Mamie Odile | Un lien écartait les lignes de sa phrase | (sans test) |

Cédric, Samia et Gaspard : rien.

## Non vérifié

Vrai téléphone, vrai jouet, son à l'oreille (#43, #45).
