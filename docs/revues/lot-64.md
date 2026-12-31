# Revue du lot 64 (30/12/2026)

« Rien n'avance ? » : une seule aide, à deux boutons, à la place de
« J'écoute… ». D'après la maquette validée par Cédric. Les neuf personas,
la relecture adverse et la vérification des tests, sous Chromium.

| Qui | Verdict avant correction |
| --- | --- |
| Petit Loup, Claire, Gaspard, Noé, Inès, Samia | rien de bloquant ni de gênant |
| Cédric | oui ; détail : l'aide dit la note entendue, plus sa couleur |
| Tonton Marc | oui ; détail : l'aide ne dit plus qu'un piano-jouet s'apprend |
| Mamie Odile | gênant : à 200 %, le texte d'écoute était ramené à la taille ordinaire |
| Relecture adverse | bloquant : « Écouter » sortait des petits écrans au micro |
| Vérification des tests | haute : un test du lot 16 rouge, que ceux du lot ne remplaçaient pas |

## Corrigé dans ce lot

- La place de l'aide se prend sur les marges, « Écouter » et le bas des
  touches : huit morceaux sur cinq écrans, « Écouter » est au même endroit
  qu'au lot 63, à l'écran quand il y était.
- Seule l'aide se resserre en texte agrandi ; la phrase garde la taille
  choisie (test).
- Le test du lot vérifie qu'« Écouter » est à l'écran, et que la partition et
  l'instrument ne bougent pas non plus.

## Noté

- La couleur de la note entendue, et « jouet : l'application peut
  l'apprendre », ne se lisent plus dans l'aide. Le contrôle du clavier le dit.
- « Il était une bergère » (deux rangées) : « Écouter » est sous l'écran d'un
  téléphone au micro, comme avant ce lot ; en 640 × 360 il dépasse de 17 à
  52 px, au même endroit qu'au lot 63.
- WebKit : joué en CI seulement.

- CI de la PR 196 : avec la police large, texte à 150 %, « Écouter » sortait de 11 px à 360 × 640. Corrigé : clavier et bouton cèdent un peu de hauteur ; le parcours joue désormais avec cette police.
