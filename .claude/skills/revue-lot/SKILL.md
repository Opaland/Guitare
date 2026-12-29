---
name: revue-lot
description: Revue complète d'un lot de Do Ré Mi Couleurs avant fusion - les neuf personas et les deux relecteurs en parallèle, un rapport rangé dans docs/revues/. À utiliser quand un lot est codé et que la porte est verte.
---

# Revue d'un lot

À mener depuis la session principale : un sous-agent ne peut pas en lancer d'autres.

1. `npm run porte` verte, travail commité sur la branche du lot.
2. Lancer ensemble, en sous-agents, avec le diff `git diff main...HEAD` pour objet :
   - les personas : `cedric`, `petit-loup`, `samia`, `claire`, `gaspard`,
     `mamie-odile`, `noe`, `tonton-marc`, `ines` ;
   - `relecteur-adverse` et `verificateur-de-tests`.
3. Petit lot ou session courte : `revue-personas` seul joue les neuf, à la
   place des neuf agents.
4. Ranger le rapport dans `docs/revues/`, sous le nom `lot-N.md`, sans moyenne : chaque
   persona garde son verdict.
5. Le bloquant se corrige avant de fusionner, avec un test vu rouge. Le gênant
   se corrige dans le lot suivant. Le reste se note dans `docs/LOTS.md`.
