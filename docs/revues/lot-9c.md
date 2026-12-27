# Revue du lot 9c — Des écrans plus sûrs d'eux

Faite **avant** la fusion, par les personas et par `relecteur-adverse`. Aucun bloquant.

## Corrigé dans le lot

| Qui | Trouvaille | Correction | Test |
| --- | --- | --- | --- |
| Cédric | « Stop ! » disparaissait au milieu du clignotement (rouge sur rouge) | Le bord clignote, pas le fond | `restes.spec` (animation) |
| Cédric | Notes enchaînées vite : faux écart ou touche manquée | La tenue se compte note par note | `relache.test` |
| Samia | À 360 × 640, le doigt du dessin passait sous l'écran | Dessin réduit sur écran bas | `restes.spec` |
| Mamie Odile, relecteur | À 320 px et texte à 200 %, la ronde et les gommettes débordaient | La ronde passe à la ligne ; gommettes bornées à la touche | `socle.spec` à 320 px |
| Relecteur | « Recommencer », « Oui, c'est bien cette touche » et le changement de corde sans preuve | Tests ajoutés | `restes.spec` |

## Reste, noté dans `docs/LOTS.md`

- Vibration : un micro qui alterne entre la note et son octave peut la répéter ; après un silence, un « Stop ! » toujours vrai ne revibre pas.
- Texte à 200 % : « La m » et « Mi m » coupés en deux ; les choix ne se voient plus à l'ouverture.
- Au clavier, à 360 × 640, la consigne sous les touches passe sous l'écran.

## Non vérifié

Vrai téléphone qui vibre, vrai instrument.
