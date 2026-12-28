# Revue du lot 27 — de vrais instruments

Relecture adverse, vérification des tests, puis les huit personas sur la build
(Chromium, micro simulé). Personne n'a écouté ; aucun vrai téléphone.

| Trouvaille | Gravité | Suite |
| --- | --- | --- |
| Réseau lent : les notes partaient en retard et en bloc, l'accordeur pouvait valider son propre son | bloquant | corrigé : note simple de secours, à l'heure |
| « Écouter la note juste » dépassait la sourdine du micro | gênant | corrigé : 2,9 s |
| On pouvait couper tout le son sans rougir les parcours | gênant | corrigé : `enceinte.spec.ts` écoute la sortie |
| Un son introuvable rendait l'application muette | gênant | corrigé : note de secours |
| Le crédit à l'écran attribuait les enregistrements à qui les a réunis | gênant | corrigé |
| Volumes inégaux en guitare | détail | rapprochés |
| Justesse des cordes à vide tolérée à 10 centièmes | détail | 5 centièmes |
| Préchargement tout ou rien, sons demandés deux fois, liens qui demandent le réseau | détail | noté dans `docs/LOTS.md` |

Les six premières personas et Noé, Tonton Marc : rien d'autre à signaler.
