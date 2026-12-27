# Revue du lot 9a — Des mots plus clairs

Faite **avant** la fusion, sur le commit `e86b3e8`, par les six personas
(`revue-personas`) et par `relecteur-adverse`. Aucun bloquant. Ce qui est
« corrigé » l'a été dans la même branche, avec un test.

## Corrigé dans le lot

| Qui | Trouvaille | Correction | Test |
| --- | --- | --- | --- |
| Cédric, relecteur | La touche « entourée » battait encore en jaune (`appel-doux`), le journal disait le contraire | Le bord bat, le fond ne change plus | `piano.spec` : fond échantillonné pendant l'animation |
| Petit Loup | Le gris sable faisait une touche « éteinte » sur les morceaux | Fond blanc, bord sombre qui bat, sur les touches et les cordes | même test ; `seances.ts` ne dit plus « qui brille » (`seances.test`) |
| Samia, relecteur | Après « Voir où coller », plus rien ne ramenait à la séance ; un second appui ne faisait rien | Bouton « Revenir à la séance » sous les gommettes ; le lien fait défiler à chaque appui | `parents.spec` |
| Relecteur | « Voir où coller » des séances de guitare arrivait sur les couleurs du clavier | Ancre `parents/gommettes-guitare` | `parents.spec`, `seances.test` |
| Relecteur | « Revenir à la séance » restait affiché sur le coin des parents lui-même | `Page` ne l'affiche plus sur cette page | `parents.spec` |
| Relecteur | Le test « le matériel annonce les gommettes » passait grâce aux gommettes du clavier | Ne cumule plus que le matériel des séances de guitare | `seances.test` |
| Cédric | Au contrôle avec doute, le clavier était hors écran à 360 × 640 | Clavier avant la consigne | `piano.spec` |
| Cédric | La carte du La décalé avait grandi (« Pour les curieux ») | Repli retiré de l'accordeur | `piano.spec` |
| Relecteur | « Si elle ne bouge pas » sans aiguille dans les deux « Presque » | « Si l'aiguille ne bouge pas », « pincez à nouveau » | `guitare.test` |
| Mamie Odile | « un cadenas s'affiche » : plus vrai partout | Parenthèse retirée | `aide.test` |
| Claire, relecteur | Fa : deux consignes opposées dans la même phrase | Phrase refaite | `accords.spec` |
| Samia | Séance 5 : « déjà collée », faux si la 3 a été sautée | « se colle à la séance 3 » | — (texte) |

La vérification des tests a ensuite trouvé cinq mutations qui passaient (corde et touche noire en couleur, rappel des cordes neuves non affiché, « plus bas » annoncé « plus haut », « qui brille ») : chacune a maintenant son test.

## Reste, noté pour la suite (issues)

- Trop aigu proche à 360 × 640 avec barre d'adresse, et tout l'accordeur à 200 % : le geste passe sous l'écran.
- Accordeur avec clavier décalé à 360 × 640 : le geste finit sous l'écran.
- Trop aigu « loin » : pas de « s'il ne bouge pas, arrêtez ».
- Séance 3 : la carte fait plus d'un écran à 360 × 640.
- Séances 5, 7, 8 : « accordée juste avant » sans bouton vers l'accordeur.
- « Installez-la avant de commencer » est tout en bas du coin des parents.
- Le bilan du piano écrit encore « centièmes de demi-ton ».
- Promesses sans preuve : effacement des données par l'iPhone après une semaine, étoiles non reprises de Safari.
- Accords à la guitare : débordement de 10 px en largeur à 200 %.

## Non vérifié

Vrai iPhone, vraie tablette Android, lecteur d'écran, réaction d'un enfant de 4 ans.
