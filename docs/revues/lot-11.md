# Revue du lot 11 — Votre piano tel qu'il est

Faite avant la fusion : relecture adverse, vérification des tests par mutation (86 mutations,
34 restées vertes), puis les six personas. Aucun bloquant restant à la fusion.

## Corrigé dans le lot

| Qui | Trouvaille | Correction |
| --- | --- | --- |
| Relecteur (**bloquant**) | Refaire le contrôle d'un clavier appris n'apprenait rien | L'écran propose de remplacer l'ancien |
| Vérificateur | Une couleur dite au parent pouvait être celle d'une autre note | Les textes sont comparés aux notes des morceaux |
| Vérificateur | Deux touches identiques : « recommencez » au-dessus du refus | Le refus seul |
| Vérificateur | Reprise d'une note, mesures décalées, cordes estompées : sans preuve | Tests ajoutés |

## Corrigé au lot 12

| Qui | Trouvaille | Test |
| --- | --- | --- |
| Cédric | « Aucune touche de votre clavier » en vert, sans geste | `piano.spec` |
| Cédric | Des Hz en clair sur un clavier appris | `piano.spec` |
| Petit Loup | Changer les couleurs du piano change celles de la guitare sans le dire | `parents.spec` |
| Claire | Le refus promettait des jeux d'oreille qui n'existaient pas encore | Ils arrivent au lot 12 |
| Claire | « une gommette bleu » | « de couleur … » (sans test) |

Samia, Gaspard et Mamie Odile : rien.

## Non vérifié

Vrais instruments, vrai téléphone. Le reste est noté dans `docs/LOTS.md`.
