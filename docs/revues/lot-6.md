# Revue de personas — lot 6 (version 0.7.0, « Tout tient à l'écran »)

Faite le 26/12/2026 sur la branche du lot (`20a6f1f`), juste avant sa fusion.
Tests unitaires : 106 sur 106. Parcours Chromium : 126 sur 126. WebKit n'a pu
être joué qu'en CI (vert). Mesures Playwright en Chrome. Rien n'a été vu sur
un vrai iPhone.

## Ce que le lot a réglé (revue globale du 26/12)

- **P1** : à 360 × 640, sur les huit morceaux, la note et sa cible sont
  visibles ensemble (cible la plus basse à 524 px au clavier, 452 px à la
  guitare).
- **P2** : la page remonte quand le micro écoute.
- **P4** : « Encore ! » est à 542-618 px sur `coucou` et `petit-train`
  (issue #27 : reste à tenir par un test).
- **X1** : le micro est rendu si l'on quitte pendant la demande.
- **C2** : la cause de l'échec WebKit est élucidée, le job est vert.

## Verdicts

| Persona | Verdict |
| --- | --- |
| Cédric | en partie (C1 reste en issue) |
| Petit Loup | **non dès que le micro est en panne** ; oui sinon, en portrait |
| Samia | en partie (S1 à S3 au lot 7) |
| Claire | oui |
| Gaspard | oui |
| Mamie Odile | en partie (M1, M2 en issue) |

## Trouvailles

### Petit Loup

- **Bloquant — L1 (#46).** Avec une alerte de micro sur un morceau, chaque
  toucher fait sauter la page et la note disparaît. `src/ecrans/Morceau.tsx` :
  le `ref` en ligne avec `scrollIntoView` est rappelé à chaque rendu. Mesure,
  360 × 640, micro refusé sur `coucou`, page remontée à la main : un toucher,
  `scrollY` passe à 314 et la note à −208 px ; `petit-train` : `scrollY` 362.
  Régression du lot. **Corrigé en 0.7.1** (défilement une seule fois, à
  l'apparition de l'alerte), avec son parcours.
- Détail — L2 (#47). En paysage (640 × 360), la cible est hors écran sur les
  huit morceaux (clavier à 332-522 px, cordes à 394-450 px).
- Détail — L3 (#48). Sur `coucou`, les deux lignes visibles sont identiques :
  la première finie, la partition redessine la même image.
- Détail — L4 (#49). Les cordes fines hors morceau ne répondent à rien.
- Détail — L5 (#50). À la guitare, « Écouter » est coupé en bas à 360 × 640
  (586-662 px sur `petit-train`).
- Détail — L6 (#51). À 320 × 568, `grosse-voix-petite-voix` défile de côté
  de 4 px.

### Samia, Cédric

- Gênant : L1 les touche aussi (même correction). Aucune autre trouvaille.
- L'état « muet » est écrit, encadré et suivi du geste « Réessayer ».

### Claire, Gaspard

- Aucune trouvaille : ni note, ni mélodie, ni accord, ni seuil d'accordeur
  n'est touché par le lot. La reprise d'un contexte interrompu et le contexte
  figé ne sont prouvés que sur contexte simulé.

### Mamie Odile

- Bon point : texte à 130, 150 et 200 %, à 360 × 640, la note et la cible
  restent visibles sur les huit morceaux (l'agrandissement réel d'Android
  n'a pas été essayé).
- Gênant : L1.
- Détail — O1. L'aide « muet » disait « Le téléphone » sur une tablette :
  **corrigé en 0.7.1** (« L'appareil »).
- Détail — O2 (#52). La tablette n'affiche que deux lignes de partition.

## Règle 10

La phrase du journal 0.7.0 « la note à jouer et la touche (ou la corde) à
toucher tiennent ensemble à l'écran » était fausse tant qu'une alerte était
affichée (L1, corrigé) et le reste en paysage (L2, #47).
