# Les routines et la release

Heures de Paris.

| Quand | Quoi |
| --- | --- |
| Chaque jour, à 3 h 17 UTC (4 h 17 à Paris l’hiver, 5 h 17 l’été) | Les lots du jour, **en une seule PR**, et une release s’il y a quelque chose à livrer |
| Le 5 de chaque mois | Maintenance de la CI |
| Le 15 | Maintenance du code |
| Le 25 | Maintenance des tests |
| Le 29 (pas en février, sauf année bissextile) | Refactorisation du code |

## Une release

1. Numéro choisi selon les tâches : `X.0.0` majeure (rupture ou étape
   marquante ; 1.0.0 attend l'essai en famille), `x.X.0` mineure ou petite
   majeure (nouveauté visible), `x.x.X` correctif.
2. Même numéro dans `package.json` et `CHANGELOG.md`. La dernière entrée a
   exactement 3 points (test) : l'application les montre au toucher de
   l'étiquette de version, en bas de l'accueil.
3. Après la mise en ligne, le job `etiquette` de la CI pose le tag et la release
   `vX.Y.Z` avec les trois points ; on vérifie qu’il est vert.
   La page de la release range les tickets que la PR ferme (« Closes #n ») :
   chacun porte `enhancement` (nouveauté) ou `bug` (correction), et `moteur`
   en plus s’il touche le son, le micro, la détection, les tests ou la
   publication.
4. Documentation et issues à jour (description et état).
5. Ménage des worktrees et des branches déjà fusionnées ; une branche non
   fusionnée n'est pas supprimée sans accord.
