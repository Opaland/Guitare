# Revue de personas — lot 7 (version 0.8.0, « La séance, quand vous voulez »)

Faite le 26/12/2026 sur la branche du lot (`b24ab5e`, PR 54), **avant** sa
fusion. Tests unitaires : 111 sur 111 ; parcours Chromium : 136 sur 136.
WebKit : en CI seulement. Mesures Playwright en Chrome, 360 × 640 sauf
mention, comparées à `main`. Le texte agrandi est simulé par la taille de
police racine. Rien n'a été vu sur un vrai appareil.

La relecture adverse et la vérification des tests, faites en même temps, sont
résumées à la fin.

## Verdicts (avant corrections)

| Persona | Verdict |
| --- | --- |
| Cédric | en partie (le geste « détendez » passait sous l'écran) |
| Petit Loup | oui sur les écrans de l'enfant ; accueil un peu moins bon |
| Samia | en partie (mauvaise séance au-dessus des gommettes, « à demain » qui restait le lendemain) |
| Claire | oui |
| Gaspard | oui |
| Mamie Odile | en partie (texte à 200 % : plus aucune tuile à l'ouverture) |

Aucun bloquant. Quatre gênants, tous introduits par le lot, **tous corrigés
dans la PR du lot avant la fusion**, chacun avec son parcours.

## Cédric

- Réglé (#15) : la consigne d'entrée dit de toucher la corde à l'écran ; la
  vérification de la corde vient avant « détendez » ; le titre « Stop ! » reste.
- **Gênant, régression — C1, corrigé.** Le geste « Stop ! » avec une autre
  corde entendue allait de y = 430 à 734 pour un écran de 640 : « détendez-la »
  était invisible. Geste raccourci (205 caractères au plus, test), parcours
  « tout le geste tient à l'écran ».
- Détail — C2, corrigé. « Si vous êtes perdu » disait encore « détendez-la
  avant tout ».

## Petit Loup

- Réglé (#16) : au centre d'une noire, l'élément touché est la blanche du
  dessous ; blanches de 55 × 190 px (morceaux) et 50 × 190 px (accords).
- Détail — P1. À 360 × 640, l'accueil montre deux tuiles entières au lieu de
  trois ; toutes restent à un petit défilement.
- Détail — P2. En paysage, la première rangée de tuiles est presque sous
  l'écran (rejoint #47).

## Samia

- Réglé : séance du jour visible sans défiler (#17), séances ouvrables depuis
  la liste (#18), « à demain » le soir même (#19).
- **Gênant — S1, corrigé.** « Voir où coller » depuis une séance à la demande
  affichait la séance du jour au-dessus des gommettes. L'adresse porte
  maintenant la séance (`parents/gommettes/5`).
- **Gênant — S2, corrigé.** Application restée ouverte : le lendemain,
  l'accueil disait encore « à demain ». L'application se redessine au retour
  au premier plan ; le parcours avance l'horloge sans recharger.
- Détail — S3, corrigé. La séance du jour ouverte depuis la liste reste
  « du jour ».
- Détail — S4, corrigé. Une séance déjà faite, rejouée à la demande, clôt la
  journée.
- Détail — S5. Décocher une vieille séance efface aussi le « à demain » du
  jour ; recocher par la liste ne note pas le jour.
- Détail — S6, corrigé. La carte du jour dit qu'on peut choisir une autre
  séance dans la liste.

## Claire, Gaspard

Aucune trouvaille : ni note, ni fréquence, ni seuil n'est touché.

## Mamie Odile

- Aucun défilement de côté à 100, 150 et 200 %.
- **Gênant, régression — O1, corrigé.** Texte à 200 % : plus aucune tuile à
  l'ouverture (première tuile à y = 649). La bannière ne grossit plus avec le
  texte, la devise passe sous les tuiles, l'annonce « à demain » est
  raccourcie. Parcours à 200 %, avant et après « C'est fait ».

## Relecture adverse (résumé)

Trois défauts reproduits, corrigés avant la fusion : « Revenir à la séance »
ramenait sur « à demain » (la séance regardée était un état perdu au
remontage : c'est maintenant une adresse) ; les deux déjà cités (S1, S2).
Corrigé aussi : numéros de séance fantaisistes dans l'adresse (`1e0`, `0x2`),
bouton « Voir la prochaine séance » quand les huit sont faites, vérification
de la corde étendue à une guitare jamais accordée (+399 centièmes, octave),
nom accessible des liens de la liste.

## Vérification des tests (résumé)

Tests renforcés avant la fusion : le jour « local » (tests joués à l'heure de
Paris, minuit et demie), les huit séances ouvertes une à une, la consigne
d'entrée de l'accordeur, la noire muette sur les accords, le stockage qui
refuse.

## Reporté

- S5 (décocher / recocher et « à demain »), P1 (deux tuiles au lieu de trois
  à l'ouverture) : détails, en issues pour le lot 9.
- Le toucher sur une noire n'est joué qu'à la souris simulée, sous Chrome.
