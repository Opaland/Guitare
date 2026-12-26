# Revue de personas — application entière, 26/12/2026

Faite par `revue-personas` sur `main` (`91d87ce`, version 0.6.0) : tous les
écrans, les données, les textes, le service worker, le README et le journal.
`npm test` : 99 sur 99 ; parcours Chromium : 98 sur 98 ; WebKit non joué.
Les tailles sont mesurées avec Playwright en 360 × 640, hors suite.

Verdicts : Cédric en partie, **Petit Loup non**, Samia en partie, Claire
oui, Gaspard oui, Mamie Odile en partie. Chaque trouvaille bloquante ou
gênante a son issue ; les détails aussi, regroupés par sujet.

## Bloquant et gênant

| # | Persona | Gravité | Trouvaille | Preuve |
| --- | --- | --- | --- | --- |
| P2 | Petit Loup | bloquant | Après « Jouer sur la vraie guitare / le vrai clavier », la note à jouer est 289 à 365 px au-dessus de l'écran : le bouton est tout en bas, et la page ne remonte pas. | `src/ecrans/Morceau.tsx:264-271` ; mesuré sur `coucou`, `petit-train`, `frere-jacques` |
| P1 | Petit Loup | bloquant | Sur six morceaux sur huit, la note et l'instrument ne tiennent pas ensemble : bas du clavier à 694-696 px pour 640 (gommettes hors écran), bas du manche à 856-858 px (les trois cordes jouées invisibles). La correction du lot 3 ne vaut que pour Frère Jacques. | `src/ecrans/Morceau.tsx:44-45,159` |
| C2 | Cédric | gênant | Le journal 0.6.0 dit « le micro démarre plus sûrement » sur iPhone, alors que le parcours WebKit qui le prouverait échoue. | `CHANGELOG.md`, `docs/LOTS.md` « Reporté » |
| X1 | (règle 5) | gênant | Le micro reste allumé si on quitte l'écran pendant son démarrage : `arreter()` sort tant que les ressources sont vides, puis `demarrer` continue sur l'écran démonté. Reproduit avec un `getUserMedia` retardé de 800 ms : piste encore `live` deux secondes après « Retour ». | `src/audio/micro.ts:73-75` et `:107-160` |
| C1 | Cédric | gênant | Pincer la corde suivante sans la toucher à l'écran affiche « Stop ! Détendez-la tout de suite » ; « ou bien vous pincez la corde 5 » ne vient qu'ensuite. Rien ne dit de toucher la corde à l'écran. | `src/core/guitare.ts:89-97`, `src/ecrans/Accordeur.tsx:137-141` |
| P3 | Petit Loup | gênant | Les touches noires sont des boutons de 33 × 110 px (30 px sur les accords) qui couvrent le haut des blanches : un doigt à côté ne fait rien avancer. Le test de la règle 7 ne vise que les blanches. | `src/composants/Clavier.tsx:43-46`, `tests/e2e/morceaux.spec.ts:85` |
| S1 | Samia | gênant | La séance du jour commence à 714 px sur un écran de 640, sous quatre tuiles. Le test passe parce que Playwright fait défiler. | `src/ecrans/Accueil.tsx:74-77` |
| S2 | Samia | gênant | Sans gommettes le deuxième jour, elle est bloquée : la liste des huit séances n'en ouvre aucune, ses boutons ne font que cocher. | `src/core/seances.ts:36`, `src/ecrans/Parents.tsx:64-74` |
| S3 | Samia | gênant | « La séance suivante attend demain » est faux : aucune date n'est enregistrée, l'accueil annonce aussitôt la séance 2. | `CHANGELOG.md` 0.6.0, `src/App.tsx:36-40`, `tests/e2e/parents.spec.ts:28-29` |

## Détails

| # | Persona | Trouvaille | Preuve |
| --- | --- | --- | --- |
| C3 | Cédric, Gaspard | Près de la note, « Si l'aiguille recule… » ne dit pas quoi faire si elle ne bouge pas. | `src/core/guitare.ts:119,130` |
| C4 | Cédric | « La touche montrée en jaune », alors que jaune veut dire Mi. | `src/ecrans/Piano.tsx:144` |
| C5 | Cédric | « Un rond de couleur = un doigt », mais les cordes à vide sont aussi des ronds : trois ronds pour zéro doigt en Mi mineur. | `src/ecrans/Accords.tsx:135`, `src/composants/Diagramme.tsx:45` |
| P4 | Petit Loup | « Encore ! » est sous l'écran après « Bravo » (bas à 704 px sur `coucou`). | mesure |
| P5 | Petit Loup | Pendant « Écouter », touches et cordes ne réagissent pas du tout. | `src/ecrans/Morceau.tsx:127` |
| S4 | Samia | Au coin des parents, « Revenir à la séance du jour » reste affiché en bas de la page même où elle se trouve. | `src/composants/Page.tsx:49-54`, `src/ecrans/Parents.tsx:194` |
| S5 | Samia | Accords à la guitare : la carte du « chef » et les onglets sont hors écran (798-942 px). | mesure |
| Cl1 | Claire | Fa et La mineur portent « Version enfant… avec deux doigts » alors que leurs conseils disent « gardez-le pour plus tard ». | `src/ecrans/Accords.tsx:154`, `src/core/accords.ts:61,70` |
| Cl2 | Claire | La gommette « à deux oreilles » n'est dans le matériel d'aucune séance. | `src/ecrans/Parents.tsx:31` |
| G1 | Gaspard | « Stop ! » n'est que visuel, alors qu'on regarde la mécanique ; seule la réussite vibre. | `src/ecrans/Accordeur.tsx:75` |
| M1 | Mamie Odile | Texte à 200 % : l'écran défile de côté (accords au clavier 380 px pour 360, diagramme du Fa 370 px), « Sol » déborde de sa gommette. Aucun test n'agrandit le texte. | `src/styles.css` (`.clavier-large`, `.liste-morceaux`) |
| M2 | Mamie Odile | « Depuis son adresse en https » est du jargon. | `src/audio/micro.ts:31` |

## Promesses qu'aucun test ne tient (règle 10)

| Promesse | État |
| --- | --- |
| « la séance suivante attend demain » | fausse (S3) |
| micro plus sûr sur iPhone | contredite par l'échec WebKit (C2) |
| « l'écran reste allumé pendant l'accordage » | non testée ; `navigator.wakeLock` peut être simulé |
| « un bouton fait entendre la note juste » | aucun test ne clique « Écouter la note juste » |
| « rien n'est enregistré ni envoyé » | aucun test |
| contexte audio en pause, micro coupé quand l'application est cachée | seul l'arrêt de piste au changement d'écran est testé |
| « le micro suit l'enfant », à la guitare | aucun parcours ne finit un morceau de guitare au micro |
| « marche sans réseau » | testé sur l'accueil et le coin des parents seulement |

## Section « Reporté » de `docs/LOTS.md`

- « Hz » et « centièmes » au piano : gêne peu Mamie Odile — détail.
- Deux touches sans silence au contrôle : rien ne dit de relâcher — détail.
- Verrou d'écran : à tester, c'est une promesse du journal.
- Couleur des ronds d'un diagramme : à traiter avec C5.
- Séance 3 avant les gommettes : très peu gênant, voir Cl2.
- Jamais essayé en vrai : inchangé, attend les essais en famille.
- Échec WebKit : à traiter en premier ; bloquant s'il se reproduit sur l'iPhone.

## Les corrections passées tiennent-elles ?

Lots 1, 2 et 4 : oui, pour ce que leurs tests couvrent. Lot 3 : la
correction « note et clavier visibles ensemble » ne tient que pour Frère
Jacques (P1). Lot 5 (jamais relu jusqu'ici) : « attend demain » est faux
(S3), le lien de séance traîne au coin des parents (S4) ; le barré du Fa,
la route du Mi mineur et le diapason de la ronde tiennent.

Claire : mélodies des huit morceaux et cinq accords relus, rien de faux.
Gaspard : fréquences tenues à 2 centièmes, « Stop ! » balayé sur les six
cordes.
