# Lots

Un lot = une PR = une revue de personas (`docs/revues/lot-N.md`). Les
trouvailles bloquantes ou gênantes d'une revue sont corrigées dans le lot
suivant ; le reste est noté ici.

| Lot | Contenu | État |
| --- | --- | --- |
| 0 | Socle : PWA installable et hors ligne, CI, déploiement, personas, journal | livré |
| 1 | Accordeur de guitare, corde par corde | livré |
| 2 | Vérification du piano : quelle note je joue, contrôle touche par touche ; corrections de la revue du lot 1 | livré |
| 3 | Partitions en couleurs pour 4 ans (piano et guitare) ; corrections de la revue du lot 2 | livré |
| 4 | Accords magiques, séances de 5 minutes, coin des parents ; corrections de la revue du lot 3 | livré |
| 5 | Finitions : corrections de la revue du lot 4, vérification de la page publiée | livré |
| 6 | Bloquants : le micro redémarre sur iPhone (WebKit), la note à jouer et l'instrument tiennent à l'écran, le micro est toujours rendu — issues #9, #11 à #14 | livré |
| 6 bis | Régression du lot 6 trouvée par sa revue : l'alerte de micro faisait sauter la page sur un morceau — issue #46 ; revue : `docs/revues/lot-6.md` | livré |
| 7 | Gênants de la revue globale : corde non choisie, touches noires, séances — issues #15 à #19 | livré |
| 8 | Gênants de l'étude : aide iPhone, octave de la grosse corde, accorder par en dessous, second repère que la couleur — issues #20 à #23 ; revue : `docs/revues/lot-7.md` | livré |
| 9a | Détails de texte — issues #24, #25, #29, #31, #32, #35, #37, #38, #39 ; revue : `docs/revues/lot-9a.md` | livré |
| 9b | Écrans des morceaux — issues #27, #28, #47 à #52, #58 ; revue : `docs/revues/lot-9b.md` | livré |
| 9c | Détails d'écran restants — issues #26, #30, #33, #34, #36 ; revue : `docs/revues/lot-9c.md`. Couleur des ronds d'accord : tranchée, le rond plein prend la couleur de la note qu'il fait sonner (pas celle de la gommette de la corde) | livré |
| 10 | Détails d'outillage et de preuve : promesses sans test, crochets, mutation — issues #40 à #42 ; première vague de mutation : `docs/MUTATION.md`. Crochets au lot 33, permissions de `.claude/settings.json` choisies par Cédric le 30/12/2026 (issue #41) | livré |
| 15 | Restes des revues et audit de main (issues #69 à #73 : mise à jour, ronde, clavier, contexte du synthé) ; salves de vibration répétées (à 200 %, les noms d’accords, mesurés le 27/12, ne sont plus coupés) | livré |
| 11 | **Mon piano tel qu'il est** : couleurs du piano au choix, clavier appris touche par touche, fiche de mesures à copier (issue #45) ; revue : `docs/revues/lot-8.md` | livré |
| 11 bis | **Et si la guitare est un jouet ?** : l'accordeur propose d'arrêter après trois cordes très loin de leur note, séances, morceaux et accords suivent ; premières trouvailles de Noé et de Tonton Marc : `docs/revues/nouvelles-personas-27-12.md` | livré |
| 12 | **Jouer sans instrument juste** : jeu libre à l'écran, jeux d'oreille (l'ours et l'oiseau, l'écho), accueil enfant / parent | livré |
| 13 | Davantage de morceaux, chaque mélodie vérifiée sur une source : `docs/MELODIES.md` | livré |
| 14 | Nouvelles personas (Noé, Tonton Marc) et leur première relecture de l'application entière | livré |
| 16 | **Plus solide** : audit de l'application entière (onze défauts nés de l'empilement des lots) et restes d'écran du lot 9b ; `docs/revues/audit-27-12.md`, revue : `docs/revues/lot-16.md` | livré |
| 17 | **Le tambour** : le rythme, qui manquait (étude, E11 et E12) ; revue : `docs/revues/lot-17.md` | livré |
| 18 | **L'essai en famille** : mesurer les vrais instruments sans rien tendre et rendre un compte rendu à copier (prépare #21, #43 et #45, qui attendent toujours les vrais instruments) ; revue : `docs/revues/lot-18.md` | livré |
| 19 | **Rien ne se perd, rien ne casse** : une corde trop tendue ne passe plus pour sa voisine ; un navigateur qui ne garde rien est annoncé ; revue : `docs/revues/lot-19.md` | livré |
| 20 | **Un coin des parents plus court** : l'historique du journal replié (16 620 px → 4 500 px sur un téléphone), guillemets insécables ; revue : `docs/revues/lot-20.md` | livré |
| 21 | **Et après les huit séances ?** : une séance du jour sans fin, faite d'un air connu, d'une ligne nouvelle et d'un jeu ; revue : `docs/revues/lot-21.md` | livré |
| 22 | **Les paroles, pour chanter avec lui** : cinq chansons du domaine public, la syllabe suit la note ; revue : `docs/revues/lot-22.md` | livré |
| 23 | **L'essentiel d'abord** : coin des parents plié, aide du micro en gestes numérotés ; revue : `docs/revues/lot-23.md` | livré |
| 24 | **Choisir sa séance** : le matériel dans la liste, et le concert enchaîne les morceaux ; revue : `docs/revues/lot-24.md` | livré |
| 25 | **La première semaine, sans accroc** : audit de bout en bout, un blocage et sept phrases corrigés ; revue : `docs/revues/lot-25.md` | livré |
| 26 | **Même en gros caractères** : les quatre trouvailles de la revue de clôture — issues #89 à #92 (tailles XS, M, S, XS) ; revue : `docs/revues/lot-26.md` | livré |
| 27 | **De vrais instruments** : piano et guitare enregistrés à la place des sons de synthèse (demande de Cédric) — issue #94 (taille L) ; revue : `docs/revues/lot-27.md` | livré |
| 28 | **Version 0.26.0** : l'aide se voit au piano (#97), étiquette de version avec 3 points (#98), tailles S et S ; revue : `docs/revues/lot-28.md` | livré |
| 29 | **Le piano de la famille** à l'écran : ronds et lapins (#99) ; revue : `docs/revues/lot-29-a-32.md` | livré |
| 30 | **La guitare de la famille** : jouet par défaut, dessins à son allure (#100) ; même revue | livré |
| 31 | **Six chansons de plus** (#101) ; même revue | livré |
| 32 | **Défauts des audits** : #102 à #107, et six des dix promesses sans test (#108) ; même revue | livré |
| 33 | **Les nouveautés s'annoncent, et les agents outillés** : bandeau « Recharger », vérification de la PWA, quatre compétences, garde-fous git ; audit : `docs/AUDIT_AGENTIC.md`, revue : `docs/revues/lot-33.md` (demande de Cédric, version 0.28.0) | livré |
| 34 | **Détails du piano** (#109) et les quatre dernières promesses sans test (#108) ; revue : `docs/revues/lot-34.md` | livré |
| 35 | Contrôle du piano : revenir d'une touche, ou recommencer au Do, sans changer d'onglet (dette du lot 16) ; revue : `docs/revues/lot-35.md` | livré |
| 36 | README : douze chansons avec paroles, et non onze ; les nombres de morceaux et de chansons du README, et la longueur du « Quoi de neuf ? » sont tenus par un test ; revue : `docs/revues/lot-35.md` | livré |
| 37 | Refonte graphique, première étape : audit et deux maquettes (`docs/design/`), étude d’une clé d’API (`docs/ETUDE_CLE_API.md`) ; rien de visible ne change ; revue : `docs/revues/lot-37.md`. Direction A choisie par Cédric | livré |
| 38 | Refonte, le style de la direction A : couleurs du jouet, bandeau des pages, titres des morceaux entiers en gros texte ; revue : `docs/revues/lot-38.md` | livré |
| 39 | Refonte : barre du bas, page « Instruments » (#118) et restes de la revue du lot 38 (#119) ; revue : `docs/revues/lot-39.md` | livré |
| 40 | « Retour » ramène d’où l’on vient, « Revenir à la séance » seulement pendant une séance, l’annonce aussi dans « Instruments » (#120) ; revue : `docs/revues/lot-40.md` | livré |
| 41 | Le coin des parents de la direction A : 388 mots visibles ramenés à 215, le détail se déplie (#123) ; revue : `docs/revues/lot-41.md` | livré |
| 42 | Dettes notées : un son manqué ne bloque plus le hors ligne (#124), la consigne des accords à l’écran (#125), la barre du bas d’un bord à l’autre et au-dessus du trait de l’iPhone (#126) ; revue : `docs/revues/lot-42.md` | livré |
| 43 | L’accordeur d’une vraie guitare : quand une autre corde sonne, « tendez » sans condition passe de 1 285 à 3 cas sur 7 560 sons de synthèse (#131), le progrès dit en mots (#132), ce que le micro entend (#133), six cordes pareilles sont celles d’un jouet (#134) ; revue : `docs/revues/lot-43.md` | livré |
| 44 | Le micro, l’écran allumé et le hors-ligne : l’état « prête sans réseau » et la reprise d’une installation coupée (#148), l’écran allumé pendant la ronde et « Écouter » (#149), le micro muet annoncé (#150), les gestes du micro par navigateur (#151), le son en pause dès qu’on part (#152) ; revue : `docs/revues/lot-44.md` | livré |
| 45 | Séances, morceaux et jeux d’oreille : l’écho se tait et s’adoucit (#142), « C’est fait » visible au retour de la dernière activité (#143), « le rond vert » (#144), l’ordre des morceaux calculé (#145), la tuile des accords (#146) ; revue : `docs/revues/lot-45.md` | livré |
| 46 | Le piano et le clavier appris : le doute du contrôle à l’écran et des ronds en mots (#136), une aide quand un clavier appris n’avance plus (#137), apprendre un piano un peu décalé partout (#138) ; revue : `docs/revues/lot-46.md` | livré |
| 47 | Les accords et les petits écrans : la corde à pincer et la dernière mesure restent à l’écran pendant l’essai (#135), un clavier appris décalé est annoncé (#139), des touches de 48 px téléphone couché (#140), la bonne touche se fête (#141), onglets entiers à 200 % (#154) ; revue : `docs/revues/lot-47.md` | livré |
| 48 | Promesses et repères : en gris, Do et Sol n’ont plus la même hauteur sur une ligne (#147), une écriture refusée se dit (#153), six promesses tenues par un test qui rougit (#155) ; revue : `docs/revues/lot-48.md` | livré |
| 49 | Au lecteur d’écran, la note à jouer se dit (#156) et les jeux d’oreille ne soufflent plus la réponse (#157) ; revue : `docs/revues/lot-49-a-54.md` | livré |
| 50 | Un titre de page par écran, le focus au titre puis au résultat (#158) ; revue : `docs/revues/lot-49-a-54.md` | livré |
| 51 | CI en parts (cinq Chromium, quatre WebKit), faux micro piloté par le test, promesses anciennes tenues par un test ; revue : `docs/revues/lot-49-a-54.md` | livré |
| 52 | Accordeur : la question du jouet après trois doutes, prudence après un grand saut, « Si vous êtes perdu » replié ; revue : `docs/revues/lot-49-a-54.md` | livré |
| 53 | Accords, essai et contrôle en gros texte ou couché ; grande étoile de la ronde, qui s’arrête après cinq minutes sans geste ; revue : `docs/revues/lot-49-a-54.md` | livré |
| 54 | Étoile refusée dite sur « Bravo ! », fichier effacé réparé, navigateur qui ne garde rien, synthé qui abandonne un contexte figé ; revue : `docs/revues/lot-49-a-54.md` | livré |
| 55 | Restes des lots 50, 52 et 53 : focus sur la séance ouverte (#168), étoiles dites avec « Bravo ! » (#169), jeux d’oreille distingués (#170), « Pincez la corde » à l’écran dès l’écoute (#171), signes du contrôle à 568 × 320 (#172) ; revue : `docs/revues/lot-55.md` | livré |
| 56 | Code de l’application effacé et pas de réseau : un message au lieu d’un écran blanc, même si le réseau reste muet ; une version ne s’installe que complète (#174) ; revue : `docs/revues/lot-56.md` | livré |
| 57 | Un son manquant ne prive que de lui, il se redemande seul, et plusieurs notes ensemble ne saturent plus (#176) ; revue : `docs/revues/lot-57.md` | livré |
| 58 | Les accords en deux colonnes sur tablette couchée, même en gros texte ; à la guitare, la consigne à côté du dessin sur téléphone couché (#177) ; revue : `docs/revues/lot-58.md` | livré |
| 59 | En gros texte, l’essai, le contrôle, « Rien n’avance ? » et l’accordeur gardent à l’écran ce qu’il faut faire, sur petits et grands téléphones (#173) ; revue : `docs/revues/lot-59.md` | livré |
| 60 | Les étoiles des jeux d’oreille se gardent d’une visite à l’autre ; dix petites en font une grande ; une oreille répond à la tape venue trop tôt (#178) ; revue : `docs/revues/lot-60.md` | livré |
| 61 | Dans un morceau, la même note est à la même hauteur sur toutes les lignes, et deux voisines se distinguent sans les couleurs (#179) ; revue : `docs/revues/lot-61.md` | livré |
| 62 | Maquettes des cinq écrans qui manquaient à la refonte (`docs/design/audit.md`), et le premier : « Vrai clavier » ou « Vraie guitare » à côté d’« Écouter » ; revue : `docs/revues/lot-62.md` | livré |
| 63 | Micro refusé sur un morceau : une phrase rassure, les gestes se déplient, la partie reste à l’écran ; revue : `docs/revues/lot-63.md` | livré |
| 64 | « Rien n’avance ? » : une seule aide partout, deux boutons à la place de « J’écoute… » ; revue : `docs/revues/lot-64.md` | livré |
| 65 | « Il vous faut » en dessins : ce qu’il faut aller chercher se voit dans la séance, et en petit sur la carte de l’accueil ; revue : `docs/revues/lot-65.md` | livré |
| 66 | Une carte par instrument, qui dit quoi en faire ; la page de la guitare-jouet commence par le jeu avec l’enfant ; revue : `docs/revues/lot-66.md` | livré |
| 67 | Restes des lots 56, 57, 60 et 61 : message hors ligne plus juste et pas de « Il y a du nouveau » à tort (#180), sons de secours (#182), étoile cerclée pour cent (#187), signes des petits ronds (#188) ; revue : `docs/revues/lot-67.md` | livré |
| 68 | La vraie portée, en option dans les morceaux au piano : ronds et lapins sur les cinq lignes, en clé de sol (demande de Cédric du 31/12) ; revue : `docs/revues/lot-68.md` | livré |
| 69 | Neuf airs de plus au piano, recopiés de partitions du domaine public, jusqu’au Fa aigu (demande de Cédric du 31/12) ; revue : `docs/revues/lot-69.md` | livré |
| 70 | Sur la portée, les petites lignes du Si et du Sol graves restent alignées quand c’est leur tour ; revue : `docs/revues/lot-70.md` | livré |
| 71 | Petits repères : sapin sur les airs de Noël, « grave » sur la partition au lecteur d’écran (#205), « Stop » entier à 533 × 320 (#184), délai de la CI face à un miroir lent (#201) ; revue : `docs/revues/lot-71.md` | livré |
| 72 | Accords sur téléphone couché : à 640 × 360 au clavier, la consigne reste entière après l’arrêt seul de la ronde (#184) ; revue : `docs/revues/lot-72.md` | livré |

Depuis le 26/12/2026, chaque sujet est une issue GitHub (persona, preuve,
critère, test attendu), étiquetée `bloquant` / `gênant` / `détail` et
`lot-N`. Sources : l'étude `docs/ETUDE_26_12.md`, la revue de l'application
entière `docs/revues/revue-globale-26-12.md`, l'étude à neuf personas
`docs/revues/etude-29-12.md` (issues #131 à #158), et la section « Reporté »
ci-dessous. Les essais sur les vrais instruments sont l'issue #43, qui
attend Cédric.

## Le cap du 27/12/2026

Cédric a laissé la main pour la nuit et la journée du 27/12 (« fais ce que tu
penses être le mieux », fusions comprises). Constat : les vrais instruments
sont des jouets (issue #45) — six cordes identiques, un piano qui porte ses
propres pastilles de couleur. L'application supposait une guitare classique
accordable et un clavier juste. Plutôt que d'attendre des mesures, elle prend
ce virage :

1. **Elle s'adapte aux instruments tels qu'ils sont** (lot 11). Le parent
   montre à l'application ce que font le piano et la guitare ; les morceaux
   suivent ces notes-là, et rien n'oblige à tendre une corde qu'on ne connaît
   pas (règle 4).
2. **Elle amuse sans instrument juste** (lot 12) : l'écran est un instrument,
   et l'oreille se joue avant les doigts (étude, E10 à E12).
3. Les lots 9 et 10 (détails, outillage) passent après : plusieurs de leurs
   écrans changent avec le virage.

L'ordre joué : 7, 8, 11, 12, puis 9, 10, 13, 14 selon le temps.

Dettes notées au fil des lots :

- Lot 7 : une corde montée jusqu'à la note de sa voisine peut encore être
  cochée sous le nom de celle-ci ; depuis le lot 19, il faut la repincer, et
  l'écran fait vérifier l'autre aussitôt.
- Lot 8 : l'issue #21 (grosse corde entendue une octave trop haut) n'est pas
  corrigée dans le détecteur. Un contrôle de l'octave y a été essayé puis
  retiré : la relecture adverse a montré qu'il rendait une corde juste une
  octave trop bas dès que la voisine vibrait encore — « Tendez » sur une corde
  juste (règle 4) —, que le repli tirait la fin des notes vers l'aigu et que
  les notes aiguës d'un clavier descendaient d'une octave. Le détecteur est
  donc celui du lot 7, et l'octave est traitée au verdict : « Stop ! » reste,
  le geste fait d'abord vérifier que ce n'est pas le micro. Corriger
  l'écoute elle-même demande la vraie guitare (#43) : 8192 échantillons,
  filtre passe-haut (étude, G2). Revue du lot 8 (`docs/revues/lot-8.md`) :
  bloquant et gênants corrigés au lot 11 ; restent notés le bouton « C'est la
  corde N » sous l'écran quand le bandeau « accordée sur votre clavier » est
  affiché, « Écouter » sous l'écran au micro (#50), la ronde sans signes. Les
  accords qui défilaient de côté à 200 % sont corrigés (#34, lot 9c).
- Lot 11 : une seule couleur par note, à toutes les octaves — si le Do aigu
  du piano porte une autre pastille que le Do grave, l'écran le montre de la
  couleur du premier (dit dans le coin des parents). Un clavier appris n'est
  reconnu qu'au micro : « Écouter » et les touches à l'écran jouent les notes
  justes, pas les sons du jouet. La tolérance (40 centièmes autour de chaque
  touche apprise) n'est prouvée que sur des sons de synthèse (#43). Relecture adverse : deux
  touches à moins d'un quart de ton l'une de l'autre ne s'apprennent pas
  (dit à l'écran) ; un clavier parti du Ré, ou sept touches chromatiques,
  s'apprennent si le parent confirme sept fois la mauvaise touche ; un
  clavier électronique appris en « Transpose » puis remis à zéro sans
  recontrôle est reconnu de travers (seule la ligne « j'entends la touche… »
  le montre) ; « Tout remettre à zéro » garde couleurs et clavier appris (ce
  sont des réglages de l'instrument, pas des progrès) ; les accords de
  genre (« une gommette gris ») ne sont pas faits.
- Lot 12 : les jeux d'oreille tirent au hasard dans l'écran (`Math.random`) ;
  les parcours lisent la réponse dans la ligne « Pour le parent ». Les notes
  graves de l'ours (à partir de 110 Hz) ne sont pas essayées sur la petite
  enceinte d'un vrai téléphone (#43). Les animaux sont des émojis : leur dessin
  change d'un appareil à l'autre.
  À 320 px,
  les touches du jeu libre font 44 px.
- Lot 11 bis : « note réelle de chaque corde » n'est pas fait — apprendre une
  guitare corde par corde attend les mesures de la vraie (#45). Les seuils de
  l'alerte « jouet » (trois cordes, 250 centièmes, 600 ms) sont choisis, pas
  mesurés ; une vraie guitare aux cordes neuves la déclenche aussi, d'où une
  proposition et jamais une décision. Une séance cochée en version « jouet »
  le reste si l'on revient à une vraie guitare. « Tout remettre à zéro »
  garde ce réglage, comme le clavier appris.

## Décisions prises au lancement (26/12/2026, réponses de Cédric)

- Guitare : vraie petite guitare classique, 6 cordes nylon → accordage
  standard Mi La Ré Sol Si Mi.
- Piano : petit clavier d'enfant (moins de 49 touches) → les morceaux
  tiennent entre le Do du milieu et le La au-dessus.
- L'enfant joue des deux : mélodies au clavier, cordes à vide et accords à
  un doigt à la guitare.
- Gommettes de couleur sur les touches et le manche : oui.
- iPhone, Android et tablette ; publication sur GitHub Pages.
- Pas de clé Anthropic : rien dans l'application n'appelle un serveur.

## Reporté

- Lot 72 : consigne coupée après l’arrêt seul à 568 × 320, et à 130 % ; #199 cherché sans le reproduire (60 essais, puis 40 au processeur ralenti) ; « Écouter » de #205 non reproduit de 320 à 375 px.
- Lot 71 : consigne coupée à 533 × 320 et 130 % ; #199 (test de la marge iPhone) et #204 (portée) non traités.
- Lot 69, airs : « Écouter » sous l'écran au micro avec deux rangées sur petit téléphone (#205), jamais joués sur le vrai piano.
- Lot 68, portée : une seule à la fois sur téléphone, durées sans hampes ni mesures, noms absents sous 21 px, jamais essayée avec un enfant.
- Lot 55 : rien n’a été entendu avec VoiceOver ou TalkBack (titre des jeux et étoiles passent par une description).
- Hors ligne (lot 56) : #180.
- Lots 49 et 50 : rien n'a été entendu avec VoiceOver ou TalkBack ; au micro, la voix du lecteur peut être prise pour une note, et une annonce peut recouvrir le début du son qui suit dans les jeux.
- Lot 51 : `accordeur.spec.ts`, « Écouter la note juste » dans le doute, a échoué puis réussi trois fois sur WebKit en CI ; cause non trouvée. « Recommencer pendant que la dernière touche sonne encore » (`restes.spec.ts`) reste vert sans l'attente du silence.
- Lot 52, accordeur : trois pincements douteux et 400 ms sont choisis, pas mesurés ; une vraie guitare dans un fort ronflement peut voir la question du jouet (#43).
- Lot 59, gros texte : certains textes ne grandissent presque plus pour tenir à l'écran, à arbitrer avec Mamie Odile (#186).
- Lot 58, accords : très petits téléphones couchés et fenêtres étroites (#184).
- Lot 53 : les cinq minutes de la ronde et le son de l'étoile n'ont été essayés avec aucun enfant.
- Lot 54 : deux onglets, si le téléphone fige l'un d'eux, une étoile refusée peut encore revenir.
- Lot 54 : le refus de garder l'application n'est vérifié que sur Chromium, et le son figé jamais sur un vrai iPhone (#43).
- Lot 61, morceaux : très petits écrans couchés, ronds encore serrés (#188).
- Lot 48 : À la guitare, « haut » veut dire aigu alors que la corde aiguë est en bas du manche dessiné (revue du lot 48).
- Lot 47 : Pas de fête à la guitare pendant la ronde : le diagramme ne se touche pas.
- Lot 46 : Sous les ronds du contrôle, un nom de note (« Sol♯ ») ne grossit pas au-delà de la largeur de sa colonne : environ 16 px à 360 px de large.
- Lot 46 : La dérive de 6 centièmes, qui fixe le seuil d'apprentissage, vient d'un seul exemple.
- Lot 45 : La règle d'effort des morceaux (#145) est un calcul, pas l'avis d'un
  professeur de musique.
- Lot 60, jeux d'oreille : l'oreille qui répond à une tape pendant le modèle et la
  grande étoile sont à observer avec un enfant (#187).
- Lot 45 : L'air connu de la séance du jour peut se répéter une fois au passage à la
  nouvelle version, l'ordre des morceaux ayant changé.
- Lot 44 : les libellés de Chrome sur Android, ouverts depuis l'icône de la barre d'adresse, sont à confirmer sur la tablette.
- Lot 44 : la mise en veille et la piste muette n'ont jamais été vues sur un vrai téléphone (#43).
- Lot 43, accordeur : le doute, l'extinction et le saut de 150 centièmes ne sont réglés que sur des sons de synthèse ; jamais essayés sur une vraie guitare, ni ce que change un quart de tour (#43).
- Lot 43, accordeur : une deuxième corde pincée très doucement (0,15 à 0,3 fois le volume de la première au départ) peut rester cachée par le verdict établi : 13 cas sur 120 en synthèse.
- Lot 43, accordeur : un fort ronflement (0,006) fait encore dire « Deux sons ? » à la place d'un bon verdict, 6 cordes sur 40 en synthèse.
- Lot 41 : « Ce choix n’a pas pu être gardé » reste dans la carte des repères ; il se cache si on la replie à la main.
- Du lot 29 : clavier appris et contrôle sur sept touches seulement ; Do et Sol ont la même forme (rond).
- De #109, écarté : Do et Sol gardent le même rond, ce sont les dessins du piano de la famille ; le coin des parents le dit.

- Revue du lot 13 : à 640 × 360, les petits ronds de « J'ai du bon tabac » font 27 px.

- Lot 9a, promesses sans preuve : « l’iPhone peut effacer les étoiles après une semaine » et « l’application installée ne reprend pas celles de Safari » (README, coin des parents) ne se vérifient pas sur ce banc.

- Restes du lot 9b : corrigés au lot 16, sauf « Écouter » au micro sur un téléphone couché, sous l'écran (la note entendue passe avant).
- Revue du lot 20 : ce qui reste à replier ou à raccourcir est listé dans `docs/revues/lot-20.md`.
- Revue du lot 19 : la navigation privée accepte d'écrire puis efface ; l'alerte « refuse de garder » ne la reconnaît pas.
- Revue du lot 18 : l'essai ne mesure chaque corde qu'une fois ; un son de moins de 0,2 s environ n'est pas reconnu, il est noté « un son, mais aucune note ». La huitième pastille du piano (dernier Do) n'est pas demandée.
- Revue du lot 17 : les seuils du tambour (fin après 0,9 s, long = 1,4 fois le court) n'ont jamais été essayés avec un enfant.

- Lot 27, les sons enregistrés : environ 730 Ko, gardés après l'application
  depuis le lot 42. Les deux liens de crédit demandent le réseau.
  Les aigus de guitare restent un peu plus faibles. Rien écouté sur un iPhone.
- Lot 26, limite de #92 : à 320 px, sept touches ne peuvent pas faire 48 px de
  large (il en faudrait 336) ; elles en font 45, bord à bord. La règle 7 vaut à
  partir de 360 px.

- Lot 67 : rien écouté sur un téléphone (son de secours grave) ; le bandeau de nouveauté à tort ne disparaît qu'après la mise à jour qui suit 0.45.1 ; parcours instable de la marge iPhone → issue « Parcours instable ».

Tout ce qui était noté ici est devenu une issue :

- « Hz » et « centièmes » au piano → #35 ; deux touches sans silence → #36.
- Verrou d'écran non testé → #40.
- Couleur des ronds d'un diagramme → #26 ; séance 3 avant ses gommettes → #32.
- Jamais essayé sur de vrais instruments → #43 (attend Cédric).
- Échec constant du job WebKit → #9, élucidé au lot 6 : le faux micro des
  tests était posé sur `navigator.mediaDevices`, que WebKit recrée en cours de
  page ; le vrai micro répondait « refusé ». L'application n'y était pour
  rien. Le job WebKit n'est plus « informatif » : son échec rend le run rouge,
  et la consigne de fusion l'exige vert (aucune protection de branche ne
  l'impose).
- Dettes du lot 6 (vérification des tests, 26/12/2026) : la pose du faux micro
  sur le prototype n'est prouvée que par le job WebKit de la CI ; l'alerte
  « rien n'arrive » sur l'écran du piano et le refus du micro arrivé après
  qu'on a quitté l'écran ont leur parcours depuis le 27/12 ; rien de tout
  cela n'a été vu sur un vrai iPhone → #43.
- PR Dependabot #1 et #2 : fusionnées le 26/12/2026.

Écarté par l'étude, sans issue : `AudioWorklet`, détection par réseau de
neurones, morceaux verrouillés. Changer nos couleurs pour le code
Boomwhackers est une décision de Cédric (`docs/ETUDE_26_12.md`, partie 5).

## Tailles et quota (demande de Cédric du 27/12/2026)

Chaque issue porte `taille-XS` (un fichier, quelques lignes), `taille-S` (un
écran), `taille-M` (plusieurs écrans ou plusieurs tailles à mesurer) ou
`taille-L` (détecteur, audio, fonction nouvelle, données). Un passage quotidien
prend au plus 1 L, 2 M, 4 S et 8 XS.
