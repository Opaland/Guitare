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
| 9a | Détails de texte — issues #24, #25, #29, #31, #32, #35, #37, #38, #39 | livré |
| 9b | Détails d'écran — issues #26 à #28, #30, #33, #34, #36, #47 à #52 | à faire |
| 10 | Détails d'outillage et de preuve : promesses sans test, crochets, mutation — issues #40 à #42 | à faire |
| 11 | **Mes instruments** : l'application apprend le clavier et la guitare tels qu'ils sont — couleurs du piano au choix, note réelle de chaque corde, fiche de mesures à copier (issue #45) | à faire |
| 12 | **Jouer sans instrument juste** : jeu libre à l'écran, jeux d'oreille | à faire |
| 13 | Davantage de morceaux, chaque mélodie vérifiée sur une source | à faire |
| 14 | Nouvelles personas et seconde revue de l'application entière | à faire |

Depuis le 26/12/2026, chaque sujet est une issue GitHub (persona, preuve,
critère, test attendu), étiquetée `bloquant` / `gênant` / `détail` et
`lot-N`. Sources : l'étude `docs/ETUDE_26_12.md`, la revue de l'application
entière `docs/revues/revue-globale-26-12.md`, et la section « Reporté »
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

- Lot 7 : le bouton « C'est la corde N que je pince » peut faire valider une
  corde réellement montée jusqu'à la note de sa voisine (relecture adverse) ;
  le titre « Stop ! » et « Vérifiez d'abord » restent devant. À revoir avec
  le profil d'instrument du lot 11.
- Lot 7, revue de personas (`docs/revues/lot-7.md`) : la liste des séances ne dit pas le
  matériel de chacune (S3) ; « C'est la corde N que je pince » juge sur le son déjà en cours,
  sans nouveau pincement (G1).
- Lot 8 : le détecteur durci n'est prouvé que sur des sons de synthèse ; en
  dessous d'un demi pour cent d'énergie dans les harmoniques impairs il rend
  encore l'octave au-dessus (`src/core/hauteur.ts`). 8192 échantillons et un
  filtre passe-haut (étude, G2) ne sont pas essayés : il faut la vraie
  guitare (#43). Le test « bruit fort » est un garde-fou, il n'était pas
  rouge avant.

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
  « rien n'arrive » n'a pas de parcours sur l'écran du piano ; un refus du
  micro arrivé après qu'on a quitté l'écran n'a pas de test ; rien de tout
  cela n'a été vu sur un vrai iPhone → #43.
- PR Dependabot #1 et #2 : fusionnées le 26/12/2026.

Écarté par l'étude, sans issue : `AudioWorklet`, détection par réseau de
neurones, morceaux verrouillés. Changer nos couleurs pour le code
Boomwhackers est une décision de Cédric (`docs/ETUDE_26_12.md`, partie 5).
