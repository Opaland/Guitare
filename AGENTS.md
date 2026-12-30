# Do Ré Mi Couleurs — règles communes (Claude, Copilot, Gemini)

Application web installable (PWA) pour une famille : accorder une guitare
d'enfant, vérifier un petit clavier, jouer ses premiers morceaux en couleurs
à 4 ans, apprendre les accords magiques — avec un parent à côté.
Tout tourne dans le navigateur : pas de serveur, pas de compte, pas de clé.

## Règles

1. **Jamais de mémoire pour la musique.** Une fréquence, une mélodie, un
   doigté d'accord s'écrit dans `src/core/` avec un test qui le vérifie
   (fréquence calculée, intervalles de la mélodie, notes de l'accord).
2. **L'écran de l'enfant ne se lit pas.** Couleur, forme, son. Le texte est
   pour le parent, en dessous ou dans le coin des parents.
3. **Le parent n'a pas l'oreille.** Tout verdict (« juste », « trop grave »)
   est écrit, coloré, et suivi du geste à faire.
4. **Une corde ne casse pas par notre faute.** Toute consigne « tends » est
   bornée ; au-delà, l'écran dit d'arrêter (`src/core/guitare.ts`).
5. **Le micro est rendu.** Quitter un écran coupe le micro et met le
   contexte audio en pause ; rien n'est enregistré ni envoyé.
6. **Une couleur par note**, définie une seule fois (`src/core/notes.ts`),
   contraste AA tenu par un test.
7. **Cibles tactiles ≥ 48 px** partout ; sur les écrans de l'enfant, au
   moins 48 px dans un sens et 64 dans l'autre (tests e2e, jusqu'à 360 px
   de large).
8. **Le journal est écrit pour un parent.** `CHANGELOG.md` est la seule
   source du « Quoi de neuf ? » ; sa première version est celle de
   `package.json` (test).
9. **Une routine, une PR, une revue de personas.** Les lots d’un même passage
   partent ensemble. Plan et état : `docs/LOTS.md` ;
   rapports : `docs/revues/`. Une trouvaille corrigée gagne un test.
10. **Rien ne se promet sans preuve.** Une phrase du README ou du journal
    qu'aucun test ne tient est une dette, à noter dans `docs/LOTS.md`.
11. **Français partout** : code métier, tests, messages, commits.

## Commandes

```bash
npm run dev       # développement
npm test          # tests unitaires (vitest)
npm run e2e       # parcours Playwright sur la build (faux micro)
npm run porte     # tout ce que la porte de la CI exige, dans l'ordre
```

La CI joue les mêmes parcours en parts, sur plusieurs machines, et une seconde
fois sous WebKit ; `porte` et `webkit` disent si toutes les parts ont réussi
(`tests/unit/ci.test.ts`).

Sur un poste sans accès au CDN de Playwright :
`CHROME=/usr/bin/google-chrome npm run e2e`.

## Carte du code

- `src/core/` — la musique, sans navigateur : notes et couleurs, détecteur
  de hauteur, guitare, piano, instruments appris, morceaux, accords, jeux
  d'oreille, séances, journal. Tout y est testé.
- `src/audio/` — micro et synthé (Web Audio).
- `src/ecrans/`, `src/composants/` — React.
- `tests/unit/`, `tests/e2e/` — vitest ; Playwright avec un micro simulé
  qui joue des notes de synthèse (`tests/e2e/faux-micro.ts`).
