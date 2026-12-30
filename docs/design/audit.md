# Audit graphique et deux directions (lot 37, 28/12/2026)

Gênes dites par Cédric : l'allure générale, se repérer, trop de texte.
Rien de l'application ne change dans ce lot.

## Mesures sur la version 0.28.0

Mots affichés et hauteur en écrans, sur un téléphone de 390 × 844.
« Texte à 200 % » : taille de base doublée.

| Écran | Mots | Écrans | Écrans, 360 × 640 | Écrans, texte à 200 % |
| --- | --- | --- | --- | --- |
| Accueil | 73 | 1,1 | 1,5 | 2,1 |
| Guitare-jouet | 118 | 1,2 | 1,6 | 3,0 |
| Morceaux | 100 | 2,6 | 3,5 | 4,3 |
| Un morceau | 88 | 1,4 | 1,7 | 2,2 |
| Accords | 117 | 1,4 | 1,9 | 3,1 |
| Coin des parents | 405 | 3,7 | 5,1 | 9,9 |

## Ce qui gêne

- **L'allure.** Fond crème, cartes blanches arrondies : rien ne dit « nos
  jouets ». Six teintes pastel à l'accueil concurrencent les couleurs des
  notes, qui sont les seules à porter un sens.
- **Se repérer.** Le chemin habituel est la flèche « Retour » : sauf en cas
  de blocage (micro, guitare-jouet), aller d'un morceau à l'accordeur repasse
  par l'accueil. Le coin des parents s'ouvre
  par deux liens différents, et mêle la séance, les réglages et le journal.
- **Trop de texte.** Le coin des parents porte 405 mots ; la page de la
  guitare-jouet 118 pour dire « ne l'accordez pas ».

## Trouvaille à corriger

En texte à 200 %, les cartes de la liste des morceaux coupent les mots en
plein milieu (« descen / ds », « l'escalie / r »). À corriger au lot 38,
avec un test.

## Les deux directions

Maquettes : `docs/design/maquettes/refonte.html` (s'ouvre dans un
navigateur, sans réseau). Elles montrent quatre écrans ; leurs pictogrammes
et leurs textes sont provisoires.

| | A · Coffre à jouets | B · Deux portes |
| --- | --- | --- |
| Idée | les deux instruments de la maison à l'accueil, couleurs du jouet | un écran pour l'enfant, un pour le parent |
| Se repérer | barre : Jouer, Instruments, Parents | bascule Enfant / Parent, puis Retour |
| Texte | le détail se déplie | listes d'une ligne, quelques mots chez l'enfant |
| Pour | on sait toujours où l'on est ; proche de l'existant | quatre grosses cibles pour l'enfant |
| Contre | la barre prend environ 70 px et un petit doigt la touche ; en gros texte elle passe sur deux lignes | l'enfant peut toucher « Parent » ; la séance est moins en vue ; plus de réécriture |
| Coût, à la louche | 3 lots après le style | 4 à 5 lots après le style |

Recommandation : **A**, sans la barre sur les écrans où l'enfant joue (la
maquette du morceau le montre déjà).

La revue des huit personas (`docs/revues/lot-37.md`) préfère A à cinq contre
trois.

## Reste à dessiner avant de construire

Revu le 30/12/2026 sur la version 0.40.1, écran par écran. Maquettes :
`docs/design/maquettes/ecrans-manquants.html` (sans réseau ; « aujourd'hui »
à côté de « proposé », grand ou petit téléphone, piano ou gommettes).

Déjà réglé dans l'application, rien à dessiner :

- L'état « Stop ! ».
- Sur les cordes : le rang, l'épaisseur, le signe, la coche, « C'est la corde N
  que je pince ».
- « C'est fait pour aujourd'hui ».
- Les sept signes des gommettes : sur la partition, les touches et les cordes.

Dessiné, validé par Cédric le 30/12/2026, construit aux lots 62 à 66 :

| Sujet | Proposition |
| --- | --- |
| Jouer sur le vrai instrument (lot 62) | « Vrai clavier » / « Vraie guitare » à côté d'« Écouter », jusqu'à la première note ; ensuite le bouton redescend chez le parent ; pas de bouton pour une guitare-jouet |
| Micro refusé, sur un morceau | une carte repliée, le morceau reste jouable ; les gestes se déplient. L'accordeur ne change pas |
| « Rien n'avance ? » | partout l'aide à deux boutons du clavier appris, à la place de « J'écoute… » |
| « Il vous faut » | le matériel en dessins, dans la séance et sur la carte de l'accueil |
| Guitare-jouet | une carte par instrument, qui dit quoi en faire ; la page commence par le jeu, la mise en garde reste visible |

À savoir en construisant :

- En texte à 200 %, « Vrai clavier » passe sous « Écouter » : une rangée de
  plus.
- Avec la vraie guitare, les dessins du matériel prennent un peu plus de
  hauteur que la phrase, sur la séance 3.
- Mesuré sur Chromium seulement, à 390 × 844 et 360 × 640 : cibles d'au moins
  48 px, rien ne déborde, même à 200 %. Pas de revue des personas.

## Choix

Cédric a choisi la direction **A** le 28/12/2026.

## Ensuite

1. Lot 38 : le style seul (`src/styles.css`), et la coupure des mots.
2. Lots 39 et suivants : accueil et repérage, coin des parents, puis le reste.

Ne bouge pas : une couleur par note, aucun mot à lire pour l'enfant, cibles
de 48 px jusqu'à 360 px, verdicts écrits pour le parent, tout hors ligne.
