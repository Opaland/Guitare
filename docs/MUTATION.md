# Tests de mutation du cœur

`npm run mutation`, ou le workflow « Mutation du cœur » lancé à la main.
Informatif : aucun seuil, rien n'est bloqué.

## Première vague — 27/12/2026

14 des 15 fichiers de `src/core/`, 1 260 mutants instrumentés au premier essai ;
sur la vague retenue : 797 détectés, 241 survivants, **75 %**.

| Fichier | Score | Survivants |
| --- | --- | --- |
| aide, ecoute | 100 % | 0 |
| accords | 94 % | 9 |
| notes | 82 % | 14 |
| guitare | 81 % | 23 |
| partition, relache | 78 %, 76 % | 5, 4 |
| piano, morceaux, suivi, seances | 70 à 72 % | 33, 26, 18, 63 |
| progres | 67 % | 11 |
| reglages | 61 % | 11 |
| journal | 48 % | 24 |

**Hors de la vague : `hauteur.ts`.** Instrumenté, le détecteur de hauteur est
trop lent pour ses tests (plus de 60 s) ; il reste couvert par ses tests
ordinaires, sans preuve par mutation.

## Ce que les survivants ont donné

- `reglages.ts` (le diapason qui accorde la guitare) : tests ajoutés
  (`tests/unit/reglages.test.ts`), relevé après la vague.
- `guitare.ts` et `piano.ts` : surtout des comparaisons à la borne exacte
  (`<=` contre `<`), qu'un son réel n'atteint jamais au centième près.
- `suivi.ts` (suivre l'enfant au micro) : des conditions de réarmement restent
  sans preuve — à reprendre si l'essai en famille montre des notes sautées.
- `journal.ts`, `seances.ts` : mise en forme et stockage, sans risque pour un
  instrument.
