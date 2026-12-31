# Revue du lot 69 (0.47.0) — 31/12/2026

Les neuf personas et la relecture adverse, avant corrections.

| Persona | Verdict |
| --- | --- |
| Cédric | oui |
| Petit Loup | oui ; le petit navire est long |
| Samia | oui ; rien ne signale les airs de Noël dans la liste |
| Claire | en partie : un conseil faux, et les notes sous le Do mal expliquées |
| Gaspard | non concerné |
| Mamie Odile | oui |
| Noé | oui |
| Tonton Marc | en partie : rien n'était dit aux petits claviers pour les notes aiguës |
| Inès | oui |

La relecture adverse a comparé les neuf mélodies au texte brut des partitions : notes, durées et liaisons conformes.

## Corrigé dans ce lot

- « Mon beau sapin » : le couplet finit par « Tu gardes ta parure ».
- « Il était un petit navire » : « Ohé, ohé, » a deux touches, « matelot » non.
- Notes sous le Do : le parent lit quelle touche du piano de la famille les joue, et que c'est à lui de le faire.
- Notes aiguës : sur un petit clavier, la même note plus à gauche marche aussi, et c'est écrit.
- Au micro, sur un petit téléphone, deux rangées de touches poussaient « j'entends… » hors de l'écran : elles sont plus basses.
- Le parcours « du début à la fin » lit maintenant la liste de l'application : les neuf airs y passent.
- Dagobert n'est plus « le plus long à chanter », et le journal ne dit plus que plusieurs airs montent au Fa aigu.

La vérification des tests (35 mutations) a ajouté :

- Un test par conseil au parent : les touches, les lignes pareilles et les notes sous le Do qu'il cite sont recalculées sur la mélodie.
- La vitesse des neuf airs est tenue par un test.
- Tolérance de taille écrite air par air, au lieu de 13 px pour six airs.
- Tests à l'écran : les dix-sept étoiles du petit navire à 320 px, et les deux rangées dès la première ligne du pont.
- Le test du rond joué sur la portée (lot 68) lisait son opacité au milieu du fondu : il attend la fin.

La suite complète a trouvé un défaut que la revue n'avait pas vu : sur un téléphone droit, avec deux rangées de touches, « Écouter » passait jusqu'à 18 px sous l'écran. Les deux rangées tiennent maintenant dans la place d'un seul clavier.

## Reporté

- Au micro, sur un petit téléphone tenu droit, « Écouter » peut passer sous l'écran quand il y a deux rangées de touches (déjà vrai pour « Il était une bergère »).
- Les airs de Noël ne sont pas signalés dans la liste.
- Le Si et le Sol graves s'annoncent comme les aigus au lecteur d'écran.
- L'ordre de difficulté reste un calcul ; « Une souris verte » arrive tard pour un air aussi connu.
- Aucun de ces airs n'a été joué sur le vrai piano.
