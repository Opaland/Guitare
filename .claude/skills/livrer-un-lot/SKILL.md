---
name: livrer-un-lot
description: Ordre des opérations pour livrer un lot de Do Ré Mi Couleurs, de la réservation du numéro à la page publiée vérifiée. À utiliser au début d'un lot et de nouveau avant d'ouvrir ou de fusionner sa PR.
---

# Livrer un lot

`AGENTS.md` fait foi ; ceci n'en est que l'ordre.

1. Repartir de `main` à jour. Lire `docs/LOTS.md` et l'issue 80 (tableau des
   sessions) : un lot inscrit « en cours » appartient à une autre session.
2. Coder test d'abord : chaque correction a un test vu rouge.
3. `npm run porte` (WebKit se joue en CI).
4. La version se choisit maintenant, pas avant : la même dans `package.json`
   et en tête de `CHANGELOG.md`, dont les puces sont écrites pour un parent.
5. Compétence `revue-lot`.
6. PR avec le gabarit `.github/pull_request_template.md`, seulement si le
   propriétaire ou la routine le demande.
7. Fusion quand porte et webkit sont verts (rouges, l'échec se lit dans leurs
   parts : `parcours (n)`, `parcours-webkit (n)`), puis attendre le déploiement
   et la page publiée. Compétence `verifier-pwa`.
