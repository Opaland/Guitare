# Do Ré Mi Couleurs — guide pour Claude Code

Lire `README.md`, puis `docs/LOTS.md` (où en est-on) avant de reprendre.

## Propre à Claude Code

- Agents (`.claude/agents/`) : neuf personas (`cedric`, `petit-loup`, `samia`,
  `claire`, `gaspard`, `mamie-odile`, `noe`, `tonton-marc`, `ines`), `revue-personas` qui les fait passer
  entre deux lots, `relecteur-adverse` et `verificateur-de-tests` avant de
  fusionner. Aucun n'écrit dans le dépôt.
- Compétences (`.claude/skills/`) : `livrer-un-lot` (l'ordre des opérations),
  `revue-lot` (les relecteurs en parallèle), `ajouter-un-morceau` (jamais de
  mémoire), `verifier-pwa` (la distribution).
- Crochets (`.claude/settings.json`) : au début d'une session dans le nuage,
  dépendances et `CHROME` ; avant une commande git, ni push forcé, ni push
  sur `main`, ni `--no-verify`, et pas de commit si le lint ou les types
  cassent.
- Autorisations (`.claude/settings.json`, choisies par Cédric) : la porte,
  `npm ci`, les commits et le push d'une branche `claude/…` passent sans
  question ; une dépendance (`npm install`) ou un changement des réglages et
  des crochets se demande ; push forcé, push sur `main`, `--no-verify`,
  `npm publish` et suppression du dépôt sont interdits.
- Avant toute PR : `npm run porte`.
- Après une revue de personas : ranger le rapport dans
  `docs/revues/lot-N.md`, corriger le bloquant et le gênant dans le lot
  suivant, noter le reste dans `docs/LOTS.md`.

## Règles communes

@AGENTS.md
