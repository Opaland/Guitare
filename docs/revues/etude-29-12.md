# Étude du 29/12/2026 : l'application entière, à neuf personas

Demande de Cédric : compléter les issues et la liste des personas. Dix
relectures menées en parallèle sur la version 0.31.0 (les huit personas, la
relecture adverse, la vérification des tests), puis une onzième avec une
nouvelle persona, Inès. Chromium et sons de synthèse seulement : ni vrai
téléphone, ni vrai instrument, ni lecteur d'écran, ni WebKit.

| Qui | Verdict | Issues |
| --- | --- | --- |
| Cédric | en partie | #132, #133, #135, #136 |
| Petit Loup | en partie : les accords et l'écho | #140, #141, #142 |
| Samia | oui à la première ouverture ; trois accrocs ensuite | #143, #144 |
| Claire | en partie : aucune fausse note ni faux accord | #142, #144, #145, #146 |
| Gaspard | en partie : **un bloquant** | #131, #132, #134 |
| Mamie Odile | presque : les 14 écrans rouverts sans réseau s'affichent | #148, #151, #154 |
| Noé | en partie : la touche entourée le sauve | #147 |
| Tonton Marc | en partie : la guitare oui, le piano-jouet non | #137, #138, #139 |
| Inès | non : la note à jouer ne se dit pas | #132, #156, #157, #158 |
| Relecture adverse | rien de bloquant | #148, #149, #150, #152, #153 |
| Vérification des tests | six ruptures passent au vert | #155 |

## Le bloquant

Accordeur d'une vraie guitare : si une autre corde sonne encore, l'écran peut
dire « Tendez » sur une corde déjà trop tendue (règle 4). Rejoué deux fois. La
guitare de la famille, réglée « jouet », n'est jamais accordée : elle n'est pas
concernée.

## Revérifié après les relectures

Le bloquant ; les touches des accords couchés (37, 42 et 44 px) ; l'absence de
verrou d'écran pendant la ronde ; l'ordre des morceaux ; les textes de la
séance 2 ; « C'est fait » sous la barre ; la consigne de l'essai (484 à
832 px) ; la réponse de l'ours dans la zone annoncée. Le reste vient d'une seule
relecture, avec sa preuve dans l'issue.

## Les personas

Les huit fiches gardent leur critère. Six relectures sur dix ont signalé le même
manque, d'où la fiche d'Inès. Proposées et non retenues :

- un enfant gaucher : hypothèse sans preuve à l'écran ;
- qui garde l'enfant avec un autre appareil : l'absence de compte est un choix,
  et Mamie Odile couvre déjà l'autre tablette ;
- qui publie les mises à jour : ce n'est pas la famille ; le manque de preuve
  est dans #155.

Son verdict est classé « gênant » et non « bloquant » dans les issues, tant que
Cédric n'a pas dit quelle place donner à cette persona.

## Issues mises à jour

#21, #41, #43 et #45 : état au 29/12, ce qui reste, et les sujets qui en sont
sortis.

## Noté, sans issue

- Sans les règles `:has` (Chrome avant la version 105), l'écran reste
  utilisable. En dessous de la version 85, l'écran serait sans doute blanc :
  déduit, non essayé.
- Le synthé, contrairement au micro, n'abandonne pas un contexte audio figé : à
  regarder sur l'iPhone (#43).
- Le README dit que la nouveauté s'annonce à l'accueil et au coin des parents ;
  elle s'annonce aussi dans « Instruments ».
