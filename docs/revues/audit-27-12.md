# Audit de l'application entière — 27/12/2026 (0.13.0)

Une relecture adverse de tout le code, et non d'un diff : elle cherchait ce que
l'empilement d'une dizaine de lots en deux jours avait cassé. Corrigé au lot 16 ;
chaque point a son test (`tests/e2e/audit.spec.ts`, sauf mention).

| # | Gravité | Trouvaille | Correction |
| --- | --- | --- | --- |
| 1 | bloquant | Page blanche si le navigateur interdit le stockage | `src/core/stockage.ts`, une seule porte vers `localStorage` |
| 2 | gênant | « Écouter » joue encore quand l'application est cachée | `useSilenceEnPartant`, le même pour tous les écrans |
| 3 | gênant | Le contrôle du clavier perdu à la première notification | mesures gardées par l'écran, bilan hors du micro |
| 4 | gênant | Une touche très aiguë apprise mais jamais reconnue | une seule plage d'écoute, `PLAGE_CLAVIER` (test : `hauteur.test.ts`) |
| 5 | gênant | « C'est noté » alors que rien n'est gardé | gardé le temps de la page, et l'écran le dit |
| 6 | gênant | Ancien diapason conservé après un nouveau contrôle | effacé à chaque bilan |
| 7 | gênant | Une consigne « tendez » sans « arrêtez » (règle 4) | ajoutée (test : `guitare.test.ts`, balayage des six cordes) |
| 8 | détail | Cordes à l'écran muettes au clavier d'ordinateur | même geste que les touches |
| 9 | détail | Le synthé jamais mis en pause (règle 5) | `reposer()` |
| 10 | détail | Jeu libre et jeux d'oreille hors du diapason choisi | même La partout |
| 11 | détail | Textes contradictoires avec une guitare-jouet | titre et conseil de rechange |

Non essayé : WebKit pendant l'audit (la CI le joue), un lecteur d'écran, un vrai appareil.
