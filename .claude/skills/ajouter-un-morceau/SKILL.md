---
name: ajouter-un-morceau
description: Ajouter ou corriger un morceau de Do Ré Mi Couleurs - mélodie vérifiée sur une source, jouable sur le petit clavier, avec son test. À utiliser pour toute note, mélodie ou parole.
---

# Ajouter un morceau

Règle 1 du dépôt : **jamais de mémoire pour la musique.**

1. Trouver une partition publiée d'un air du domaine public. Sans source
   lisible dans la session, s'arrêter et le dire : ne pas reconstituer l'air.
2. Noter la source et la comparaison dans `docs/MELODIES.md`.
3. Écrire le morceau dans `src/core/morceaux.ts`, entre le Do du milieu et le
   La au-dessus (le clavier de la famille).
4. Tester les intervalles dans `tests/unit/melodies.test.ts`, voir le test
   rouge sur une note fausse, puis vert.
5. Paroles : domaine public seulement, une syllabe par note.
