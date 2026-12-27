# Revue de personas — lot 8 (v0.9.0)

Lot relu : `4c93ddd..05aa3b1` (PR #59). Vérifié : `npm test` (124 sur 124),
mesures Playwright en Chromium sur la build à 360 × 640 et 320 × 568, à 100 %
et à 200 %, avec un faux micro ; comparaison avec la build du lot 7 ; hors
ligne. Non vérifié : WebKit, un vrai iPhone, un vrai Android, la vraie
guitare, un lecteur d'écran.

## Cédric — non

- **C1, bloquant.** « Stop ! » avec une autre corde entendue : « Vérifiez
  d'abord que vous pincez bien la corde 6 […]. **Sinon**, elle est beaucoup
  trop tendue […] détendez-la ». Lu à la lettre, « sinon » veut dire « si
  vous ne pincez pas la corde 6 ». Introduit par ce lot en raccourcissant la
  phrase (`src/core/guitare.ts`). *Corrigé au lot 11 : « Si c'est bien la
  corde N, elle est… », avec un test.*
- **C2, gênant.** Au verdict d'octave, « Détendez-la tout de suite » est la
  dernière phrase, sous l'écran (geste de 430 à 734 px sur 640). *Corrigé au
  lot 11 : geste raccourci (longueur bornée par un test), « détendez-la » en tête.*
- **C3, gênant.** « Souple sous le doigt / dure comme un fil de fer » n'a pas
  de repère, et rien ne dit quoi faire si l'écran le redit. *Corrigé au lot
  11 : « comparez avec la corde d'à côté », puis « ne tournez plus rien ».*
- Détail : avec le bandeau « Guitare accordée sur votre clavier », le bouton
  « C'est la corde 5 » descend à 586–658 px sur 640. *Noté.*

Lot 7, C1 : corrigé (bouton à 430–502 px sur 640), hors le cas du bandeau.

## Petit Loup — en partie

- **P1, gênant** (hypothèse : un enfant touche ce qui brille). Au micro, le
  clavier dessiné ressemble au clavier tactile mais ne répond plus.
  *Corrigé au lot 11 : au micro, les touches et cordes qui ne sont pas à
  jouer sont estompées — c'est une image, pas un instrument.*
- Détail : au micro, « Écouter » passe sous l'écran (618–694 px sur 640).
  *Noté, rejoint #50.*
- Détail : les boutons de la ronde n'ont pas de signe. *Noté.*

## Samia — en partie

- **S5, gênant.** L'aide « Vous n'entendez pas l'exemple ? » (bouton
  silencieux) n'apparaît qu'une fois le micro ouvert, alors que la séance 1
  commence par « Écouter » à l'écran tactile. *Corrigé au lot 11 : sur
  iPhone, la phrase est chez le parent dès l'ouverture du morceau.*

Lot 7 : S1 corrigé ; S3 toujours reporté.

## Claire — en partie

- **Cl1, gênant.** « Chaque note a aussi son signe […], le même partout dans
  l'application » : faux pour la ronde, les diagrammes, la liste des
  morceaux, l'accueil. *Corrigé au lot 11 : « sur la partition, les touches
  et les cordes ».*

## Gaspard — non (même bloquant que Cédric, C1)

- **G2, gênant.** Le message d'octave (« le micro entend mal les sons
  graves ») sert aussi à la chanterelle, où il est faux et fait douter de
  l'alerte. *Corrigé au lot 11 : réservé aux cordes 6, 5 et 4 ; test sur la
  corde 1.*
- Détail : la branche d'octave passe avant la recherche d'une autre corde
  (corde 6 choisie, Ré à +100 centièmes : plus de bouton « C'est la corde
  4 »). *Corrigé au lot 11 avec G2 : l'autre corde d'abord.*

Lot 7, G1 : non corrigé (noté). Issue #21 : non corrigée à l'écoute.

## Mamie Odile — en partie

- **O4, gênant.** À 200 %, les noms sortent des gommettes du clavier et des
  cordes ; le signe l'aggrave. *Corrigé au lot 11 : taille plafonnée,
  parcours à 200 %.*
- **O5, gênant, antérieur au lot.** À 200 %, l'écran des accords défile de
  côté (20 px à 360, 60 px à 320). *Noté, issue #34.*
- Détails antérieurs : défilements de 4 à 13 px à 200 % sur trois écrans ;
  « Stop ! » au-dessus de l'écran après défilement (#34).

Lot 7 : O1 corrigé (0 px de débordement à l'accueil à 200 %).
