# Revue du lot 61 (30/12/2026)

La hauteur des ronds vaut pour le morceau entier, et deux notes voisines se
distinguent en gris (#179). Les personas (neuf), la relecture adverse et la
vérification des tests, sous Chromium, les 18 morceaux sur 14 écrans.

| Qui | Verdict avant correction |
| --- | --- |
| Cédric, Samia, Gaspard, Tonton Marc, Inès | non concernés |
| Petit Loup | en partie : « Je descends l'escalier », ronds passés de 56 à 40 px |
| Claire | oui : l'ordre des hauteurs est juste |
| Mamie Odile | en partie : ronds plus petits sur un téléphone haut que sur un petit |
| Noé | oui ; détail : signes serrés sur les lignes les plus longues |
| Relecture adverse | gênant : une ligne longue rapetissait tout le morceau |
| Vérification des tests | le test de « Frère Jacques » regardait la ligne qui venait de sortir |

## Corrigé dans ce passage

- Seule la hauteur est commune au morceau ; chaque ligne garde sa taille.
- La place d'une rangée se calcule sur l'écran, sans saut brutal.
- Les tailles des 18 morceaux sur 9 écrans sont écrites en clair dans un test.
- « Frère Jacques » vise la ligne jouée, et rougit si elle se replie.

## Reporté

- Très petits écrans couchés, grands écrans, mots près de la rangée suivante : #188.

## Après la fusion (0.40.1)

- La CI rougissait par moments sous WebKit, dès le lot 54 : à 200 %, en
  360 × 640, le moteur recalait la page pendant « Bravo ! » et coupait
  jusqu'à 33 px du dernier bouton dans l'essai. Mesuré avec trois variantes :
  le recalage coupé partout, cinq essais sur cinq sont justes ; sinon, aucun
  sur dix. Vu sous WebKit 27 en CI, pas sur un vrai iPhone.
- Relecture adverse de la correction, deux medium corrigés : le recalage,
  coupé d'abord sur tout l'écran du morceau, faisait sauter le texte du parent
  de 23 à 45 px à chaque son entendu au micro ; il n'est plus coupé que
  pendant la fête, et le test le vérifie. La date du premier échec était
  fausse dans cette note.
