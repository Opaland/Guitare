# Revue du lot 48 : la note se voit en gris, une écriture refusée se dit (29/12/2026)

Issues #147, #153 et #155. Les huit personas (jouées par `revue-personas`), la
relecture adverse et la vérification des tests. Aucun bloquant.

| Qui | Verdict avant correction |
| --- | --- |
| Cédric | oui ; détail : l'alerte fait 232 px en haut de la liste des morceaux |
| Petit Loup | oui |
| Samia | oui |
| Claire | oui |
| Gaspard | oui ; détail : fausse alerte quand la mémoire est presque pleine |
| Mamie Odile | en partie : en police agrandie, l'alerte cache toutes les chansons de la liste |
| Noé | en partie : l'aperçu de cinq notes passe sur deux rangées et la hauteur s'y inverse ; détail : la hauteur repart de zéro à chaque ligne |
| Tonton Marc | oui |
| Relecture adverse | trois gênants : deux onglets s'écrasent les étoiles ; une case refusée se dit « ✓ faite », l'alerte hors de l'écran ; l'aperçu sur deux rangées. Des détails |
| Vérification des tests | les six ruptures de #155 rougissent toutes, environ 50 mutations, aucun test aveugle ; cinq tests à renforcer |

## Corrigé dans ce lot

- Deux onglets : une valeur refusée ne s'écrit plus tard que si l'appareil
  contient encore ce qu'il contenait au moment du refus. Sinon elle est
  abandonnée, et l'écran montre ce que l'appareil contient.
- Une case refusée dans « Les huit séances » dit « pas gardé », avec une phrase
  dessous, et reste à l'écran.
- L'aperçu d'un morceau tient sur une rangée, ours compris, à 320, 360 et 412 px.
- Sur la liste des morceaux, l'alerte tient en quelques mots, avec « Que faire ? »
  vers le texte entier.
- « Écouter » garde au moins 12 px sous lui à 360 × 640, en police large aussi.
- Presque plein n'est plus « refuse » : ce qui attend s'écrit d'abord, puis
  l'écran dit que la suite « risque d'être oubliée ».
- Séance refusée : l'écran dit laquelle il proposera en rouvrant.
- README : la hauteur des ronds ne promet plus de séparer deux notes voisines.
- Tests : envoi différé, signal à la fermeture et lecture qui emporte le compte
  rendu dans son chemin ; ronds grossis sur tablette ; « Écouter la note juste »
  avec un La réglé ; plus de dépendance à l'ordre des scripts ; exemple sonore
  rejoué si la machine se fige.

## Reporté

- L'écran « Bravo ! » ne dit pas que l'étoile est refusée : l'alerte vient au retour à la liste (revue du lot 48).
- Le repère de hauteur vaut par ligne : il repart de zéro à chaque ligne (revue du lot 48, Noé).
- Entre deux notes voisines, le rond ne monte que de 2 px : en gris, l'écart se voit peu (revue du lot 48).
- À la guitare, « haut » veut dire aigu alors que la corde aiguë est en bas du manche dessiné (revue du lot 48).
- Deux onglets : si l'appareil ne contenait encore aucune étoile, que l'autre onglet en gagne puis remet tout à zéro, l'étoile refusée ici peut revenir ; rien ne distingue cet appareil de celui d'avant (lot 48).
