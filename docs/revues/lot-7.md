# Revue de personas — lot 7 (version 0.8.0, « Une séance par jour, et la bonne corde »)

Faite dans la nuit du 26 au 27/12/2026 sur la branche du lot (`b27f026`,
comparée à `2d191bf`). Tests unitaires : 112 sur 112. Mesures Playwright sur
la build, en Chromium ; le texte agrandi est simulé par `font-size` sur
`html`, le micro par des notes de synthèse. Rien n'a été vu sur un vrai
appareil.

## Ce que le lot a réglé

- La séance du jour est visible sans défiler : bas de l'annonce à 248 px à
  360 × 640 et à 320 × 568.
- Après « C'est fait pour aujourd'hui », la carte « à demain » reste à l'écran.
- Accordeur : le geste commence par la vérification de la corde, et le bouton
  choisit la corde entendue.
- Morceaux et accords : les touches noires ne sont plus des cibles ; rien ne
  devient injouable (morceaux et accords n'emploient que des blanches).

## Verdicts

| Persona | Verdict |
| --- | --- |
| Cédric | en partie |
| Petit Loup | oui (sur ce que le lot change) |
| Samia | en partie |
| Claire | oui |
| Gaspard | oui |
| Mamie Odile | en partie |

## Trouvailles

### Cédric

- **Gênant — C1.** Le bouton « C'est la corde 5 que je pince » est hors écran
  à 360 × 640 (659-731 px) : le geste fait 221 px de haut. → **Corrigé au
  lot 8** : bouton avant le geste, geste raccourci, parcours à 360 × 640.

### Petit Loup

- Aucune trouvaille.

### Samia

- **Gênant — S1.** Le lendemain, l'accueil annonce une séance et le coin des
  parents en ouvre une autre : la séance ouverte à la demande était gardée
  sans date. → **Corrigé au lot 8** : gardée pour la journée seulement.
- Détail — S2. « si le matériel d'une autre vous manque » se comprenait mal.
  → Corrigé au lot 8.
- Détail — S3. La liste ne dit pas le matériel de chaque séance. → Reporté
  (`docs/LOTS.md`).
- Détail — S4. Depuis une séance à la demande, le retour disait « Revenir à
  la séance du jour ». → Corrigé au lot 8 (« Revenir à la séance »).

### Claire

- Aucune trouvaille.

### Gaspard

- Détail — G1. Le bouton coche la corde entendue sur le son déjà en cours,
  sans nouveau pincement ; si c'était la corde 6 montée jusqu'au La, « Stop ! »
  disparaît. → Reporté (`docs/LOTS.md`, dettes).

### Mamie Odile

- **Gênant — O1.** Régression : à 200 %, l'accueil défilait de côté (28 px à
  360, 48 px à 320) et les titres débordaient des tuiles. → **Corrigé au
  lot 8**, avec un parcours à 200 %.
- Détail — O2. Accordeur à 200 % : après « Écouter la guitare », « Stop ! »
  est au-dessus de l'écran. → Rejoint l'issue 34 (lot 9).
- Détail — O3. À 200 %, le « ! » de « Coucou ! » passait seul à la ligne.
  → Corrigé au lot 8 (espace insécable).

## Relectures avant fusion

`relecteur-adverse` et `verificateur-de-tests` ont relu le lot avant sa
fusion ; leurs trouvailles (séance à la demande perdue au retour d'une étape,
lendemain sans recharger, jour pris au moment du geste, tests au fuseau non
UTC, décoche prouvée au niveau du stockage) ont été corrigées dans le lot 7
lui-même (second commit de la PR 55).
