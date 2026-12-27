# Revue du lot 26 — même en gros caractères

Personas sur la build du lot, comparée à celle de `main` ; micro simulé, aucun
vrai appareil. #90 et #92 tenues ; aucun bloquant.

| Trouvaille | Gravité | Suite |
| --- | --- | --- |
| T1 — après une ronde, les onglets instrument restaient hors écran (régression du lot) | gênant | corrigé : le dessin ne passe devant que si la place manque |
| T2 — téléphone couché, « Stop » sautait au lancement (régression du lot) | gênant | corrigé : deux colonnes dès l'ouverture |
| T3 — guitare au micro : l'aide vers l'accordeur était sous l'écran | gênant | corrigé : elle vient sous « j'entends », après 8 s sans avancer |
| T4 — « accordez-la » ne vaut pas pour un jouet | détail | corrigé : « Vérifiez la guitare, ou dites que c'est un jouet » |

Noté, non traité : l'aide équivalente du piano (`vers-controle`) est elle aussi
sous l'écran, et l'était avant ce lot.

Relecture adverse et vérification des tests : faites avant la revue, leurs
trouvailles sont corrigées dans les commits du lot.
