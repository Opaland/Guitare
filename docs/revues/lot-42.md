# Revue du lot 42 : dettes notées (29/12/2026)

Les huit personas (jouées par `revue-personas`), la relecture adverse et la
vérification des tests. Aucun bloquant.

| Qui | Verdict avant correction |
| --- | --- |
| Cédric | non concerné |
| Petit Loup | oui ; détail : « Mi m » sur deux lignes à 360 px |
| Samia | en partie : à la guitare, la consigne reste sous l'écran |
| Claire | oui : la note de secours est à la bonne hauteur |
| Gaspard | non concerné |
| Mamie Odile | en partie : à 130 %, la consigne des accords est sous l'écran |
| Noé | oui |
| Tonton Marc | non concerné |
| Relecture adverse | une mise à jour qui change un son le perdait hors ligne ; un téléchargement qui pend retardait la version suivante |
| Vérification des tests | six protections sans test |

La mise à jour depuis la version publiée (0.30.1) a été essayée à la main dans
Chrome par la relecture adverse, avant les corrections : 35 sons repris, une
seule version gardée, ouverture sans réseau.

## Corrigé dans ce lot

- Un son changé se redemande au nouveau travailleur dès qu'il prend la main.
- Un son qui n'arrive pas est abandonné au bout de 60 secondes.
- Stockage presque plein : les sons passent un par un, sans se perdre.
- « Mi m » tient sur une ligne ; la consigne passe avant l'explication du dessin.
- Vu par le job WebKit : en police large, « La m » et « Mi m » débordaient de 3 px
  de leur bouton. Le test joue désormais cette police, à 100, 130 et 200 %.
- Les six protections ont leur test, vu rouge en cassant le code.

## Reporté

- La consigne à la guitare et en texte agrandi : voir « Reporté » dans
  `docs/LOTS.md`.
- La marge de l'iPhone est simulée dans Chromium ; aucun vrai iPhone essayé.
