# Do Ré Mi Couleurs

La musique à quatre ans, avec un grand à côté. Une application web qui
s'installe sur le téléphone ou la tablette et marche sans réseau.

**En ligne :** https://opaland.github.io/Guitare/

## Ce qu'elle fait

Voir `CHANGELOG.md` — c'est aussi le « Quoi de neuf ? » de l'application —
et `docs/LOTS.md` pour ce qui arrive.

## Installer sur le téléphone

- **iPhone / iPad** : ouvrir le lien dans Safari → Partager → « Sur l'écran
  d'accueil ».
- **Android** : ouvrir dans Chrome → menu ⋮ → « Installer l'application ».

Le micro n'est utilisé que pour écouter la note jouée, sur l'appareil :
rien n'est enregistré ni envoyé.

## Développer

```bash
npm ci
npm run dev
npm run porte    # lint, typecheck, tests, build, parcours Playwright
```

Règles du dépôt : `AGENTS.md`. Personas : `docs/PERSONAS.md`.

Licence MIT.
