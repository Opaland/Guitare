# Journal des changements

Ce fichier est la seule source du « Quoi de neuf ? » affiché dans
l'application (`src/core/journal.ts`). Une entrée par lot, écrite pour un
parent : ce qu'il peut faire de plus, pas ce qui a changé dans le code.
Format : [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/).

## [0.2.0] — 2026-12-26 — L'accordeur de guitare

- Accorder la guitare corde par corde sans avoir l'oreille : l'écran dit « trop grave », « trop aigu » ou « juste », et le geste à faire.
- Une alerte « Stop ! » arrive avant qu'une corde trop tendue ne casse.
- Si vous pincez une autre corde que celle choisie, l'écran vous le dit.
- Un bouton fait entendre la note juste de chaque corde.
- Le micro n'écoute que pendant l'accordage ; rien n'est enregistré.

## [0.1.0] — 2026-12-26 — Le socle

- L'application s'ouvre sur téléphone, tablette et ordinateur, et s'installe sur l'écran d'accueil.
- Une fois ouverte, elle marche sans réseau.
- Une couleur par note, la même partout : Do rouge, Ré orange, Mi jaune, Fa vert, Sol bleu, La violet, Si rose.
