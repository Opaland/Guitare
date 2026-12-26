# Revue de personas — lot 3 (morceaux en couleurs), 26/12/2026

Faite par `revue-personas` sur la branche `lot-3-morceaux`. Mélodies
vérifiées note par note : Au clair de la lune, Ah ! vous dirai-je maman et
Je descends l'escalier sont justes. Tout est corrigé dans le lot 4.

| # | Persona | Gravité | Trouvaille | Correction (lot 4) | Test |
| --- | --- | --- | --- | --- | --- |
| P1 | Petit Loup | bloquant | « Stop » n'arrête pas le son ; il continue après « Retour » | Toutes les notes programmées sont coupées (`couperLeSon`) | `morceaux.spec.ts` « Stop coupe vraiment le son » |
| P2 | Petit Loup | bloquant | Frère Jacques : note à jouer et clavier ne tiennent pas ensemble sur un petit écran | Au-delà de quatre lignes, seules la ligne en cours et la suivante sont montrées ; une ligne ne passe plus à la ligne | `morceaux.spec.ts` « petit téléphone » (360 × 640) |
| M2 | Cédric | gênant | Après « Stop », l'écoute reste coupée | Sourdine levée à l'arrêt | `morceaux.spec.ts` « réentend tout de suite » |
| C1 | Claire | gênant | Au micro, grosse et petite corde de Mi confondues | Octave exacte à la guitare | `suivi.test.ts`, `morceaux.spec.ts` « petite corde de Mi » |
| C3 | Claire | gênant | Deux « Mi » jaunes identiques à l'écran | La grosse corde est « l'ours », avec deux oreilles (ronds, cordes, gommette) | `morceaux.spec.ts` (nom « Mi grave ») |
| C2 | Claire | gênant | « ding, dang, dong » sur le Sol aigu | Sol grave ; l'autre Sol reste accepté au clavier | `morceaux.test.ts` « Sol grave » |
| M1 | Cédric | gênant | Au micro, rien ne dit au parent ce qui est entendu | Ligne « Pour le parent : j'entends Fa (vert) » | `morceaux.spec.ts` « le parent lit la note entendue » |
| C4 | Claire | gênant | Une seule réussite au bout de 32 notes | Une petite étoile par ligne terminée | `morceaux.spec.ts` « chaque ligne terminée » |
| — | Petit Loup | détail | « Encore ! » et « Le suivant » sans icône | Icônes ajoutées | — |
| — | Claire | détail | « Chaque ligne se joue deux fois » prête à confusion | « est écrite deux fois » | — |

Samia, Mamie Odile : critère tenu. Gaspard : non concerné.
