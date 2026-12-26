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
| 5 | Finitions : corrections de la revue du lot 4, vérification de la page publiée | à faire |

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

- Revue du lot 2, détails non corrigés : « Hz » et « centièmes » restent
  affichés en petit sous le verdict du piano (le mot « Juste / Trop haut »
  porte le sens) ; au contrôle du clavier, deux touches enchaînées sans
  silence : la seconde attend qu'on relâche.
- Verrou d'écran pendant l'écoute : non testé (API absente en test).
