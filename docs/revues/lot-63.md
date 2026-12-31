# Revue du lot 63 (30/12/2026)

Micro refusé sur un morceau : une phrase, un repli, la partie continue.
D'après la maquette validée par Cédric. Les neuf personas, la relecture
adverse et la vérification des tests, sous Chromium.

| Qui | Verdict avant correction |
| --- | --- |
| Cédric, Claire, Gaspard, Tonton Marc, Inès | rien trouvé |
| Samia, Petit Loup, Noé | gênant : l'alerte poussait la note hors des petits écrans |
| Mamie Odile | gênant : la même chose à 200 %, sur tous les téléphones |
| Relecture adverse | la même, et une assertion vide dans le test |
| Vérification des tests | haute : « la partie reste à l'écran » faux hors des trois écrans testés |

## Corrigé dans ce lot

- La page s'arrête avant de faire sortir la note et sa touche ; si l'alerte
  n'a pas toute la place, elle dépasse en bas, son titre visible. Quatre
  morceaux, six écrans, trois tailles de texte (test).
- L'assertion vide compare maintenant la note jouée ; la phrase d'après
  « Bravo ! », et celle qui ne change pas pendant la fête, ont un test.

## Noté

- WebKit : joué en CI seulement.
