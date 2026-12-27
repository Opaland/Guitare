# Revue de clôture du 27/12/2026 — version 0.23.0

Toutes les personas sur `main` (50f963e), après les lots 11 à 25. Build dans
Chromium, micro simulé ; aucun vrai appareil, aucun son écouté. `npm test` :
284 tests verts ; la suite e2e n'a pas été relancée pour cette revue (la CI de
`main` était verte).

**Aucun bloquant.** Trois gênants et un détail, nouveaux.

| Persona | Critère tenu ? | Trouvailles |
| --- | --- | --- |
| Cédric | en partie | #89 |
| Petit Loup | en partie | #90, #91, #92 |
| Samia | oui | rien de nouveau (la liste dit « clavier » aux séances 4 et 6 : déjà noté, `lot-24.md`) |
| Claire | oui | rien de nouveau |
| Gaspard | oui, sous réserve connue | l'octave de la grosse corde (#21) n'est traitée qu'au verdict |
| Mamie Odile | en partie | #90, #91 ; aucun débordement de côté sur 18 écrans à 360 px, à 100 et 200 % ; hors ligne non rejoué |
| Noé | oui | N3 à N6, déjà notés (`nouvelles-personas-27-12.md`) |
| Tonton Marc | en partie | #89 |

## Trouvailles

- **#89, gênant.** Au micro sur un morceau de guitare désaccordée ou jouet,
  rien n'avance et aucune issue n'est proposée au parent.
- **#90, gênant.** Texte à 200 % : tambour, ours et oiseau, gommettes de l'écho
  sortent de l'écran.
- **#91, gênant.** Texte agrandi : pendant la ronde magique, la touche à jouer
  est hors de l'écran.
- **#92, détail.** À 320 px, les touches des accords font 44 px de large.

## Issues déjà ouvertes

#21, #41, #43 et #45 ont reçu en commentaire ce qui a changé depuis leur texte.
