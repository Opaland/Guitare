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
- Revue du lot 4, détails non corrigés : sur un diagramme, un rond prend la
  couleur de la note qu'il fait sonner, pas celle de la gommette de la
  corde ; la séance 3 joue sur la guitare avant la pose de ses gommettes
  (séance 5) — voulu : deux cordes sans gommette suffisent pour l'ours et
  la souris.
- Jamais essayé sur de vrais instruments ni avec un vrai enfant : le
  détecteur est éprouvé sur des sons de synthèse (harmoniques, bruit), les
  parcours sur un micro simulé. À confirmer en famille : la sensibilité du
  micro d'un iPhone à la grosse corde de Mi, et la durée réelle des séances.
- WebKit (Safari d'iPhone) est joué en CI à titre informatif : 46 parcours
  sur 49 y passent. Un échec constant, non élucidé faute de WebKit en
  local : après le contrôle du clavier, « accorder la guitare » puis
  « Écouter la guitare » — le second démarrage du micro simulé dans la même
  page n'aboutit pas (`piano.spec.ts`, « l'accordeur le sait »). Trois
  durcissements ont été faits (contexte audio créé pendant le geste, un seul
  contexte partagé, bouton jamais bloqué) sans faire passer ce test. Deux
  autres parcours d'accordeur y sont lents au premier lancement (verts au
  second essai). **À essayer sur le vrai iPhone** : contrôler le clavier,
  puis ouvrir l'accordeur ; si le micro ne démarre pas, recharger la page.
- Dependabot a ouvert deux PR de mise à jour des actions (#1, #2) : à
  fusionner à la main après ce lot.
