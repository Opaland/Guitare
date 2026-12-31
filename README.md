# Do Ré Mi Couleurs

La musique à quatre ans, avec un grand à côté. Une application web qui
s'installe sur le téléphone ou la tablette et marche sans réseau.

**En ligne :** https://opaland.github.io/Guitare/

## Ce qu'elle fait

- **Accorder la guitare** corde par corde, sans avoir l'oreille : l'écran dit
  « trop grave », « trop aigu » ou « juste », le geste à faire, et « Stop ! »
  avant qu'une corde ne casse. Au départ, la guitare est notée comme un
  jouet : on ne l'accorde pas, tant que vous n'avez pas dit que c'est une vraie.
- **Vérifier le piano** : quelle note je joue, et un contrôle du clavier en
  sept touches (juste, décalé, « Transpose » resté activé) ; un piano-jouet
  qui ne se règle pas, ou un piano si décalé que les morceaux au micro le
  suivraient mal, s'apprend tel qu'il est.
- **Jouer un morceau** en suivant les couleurs : vingt-sept morceaux,
  à l'écran puis sur le vrai instrument — le micro suit l'enfant. Pour vingt
  chansons, les paroles sont écrites sous les notes. Dans un morceau,
  plus la note est aiguë, plus son rond est haut, et la même note est à la
  même hauteur sur toutes les lignes : sans les couleurs, deux notes voisines
  se distinguent. Au piano, le parent peut aussi poser les mêmes dessins sur
  une vraie portée, en clé de sol, pour commencer à lire.
- **Jouer librement** : l'écran est un piano, rien à réussir.
- **Jeux d'oreille** : l'ours et l'oiseau (grave ou aigu ?), l'écho (rejouer
  ce que l'écran vient de jouer), le tambour (retaper un rythme) — sans
  instrument ni micro. Les étoiles gagnées à chaque jeu se retrouvent en
  revenant.
- **Accords magiques** : Do, Sol, La mineur, Fa, en version enfant et en
  version parent, avec une ronde qui tourne toute seule.
- **Coin des parents** : les repères du piano de la famille (ronds et lapins
  de couleur, par défaut) ou sept gommettes à coller — avec, au besoin, les
  couleurs que le piano porte déjà —, huit séances de cinq minutes, puis une
  séance du jour sans fin, conseils ; en bas de page, si l'application est
  prête sans réseau.
- **Se repérer** : une barre en bas mène à « Jouer », « Instruments » (la
  guitare et le piano) et « Parents ».
- **L'essai en famille** : dix minutes pour mesurer vos vrais instruments, et un
  compte rendu à copier.

Le journal complet est `CHANGELOG.md` — c'est aussi le « Quoi de neuf ? »
de l'application. L'avancement par lot est dans `docs/LOTS.md`, les revues
de personas dans `docs/revues/`.

## Installer sur le téléphone

- **iPhone / iPad** : ouvrir le lien dans Safari → Partager → « Sur l'écran
  d'accueil ».
- **Android** : ouvrir dans Chrome → menu ⋮ → « Installer l'application ».

Quand une nouvelle version est publiée, l'application le dit à l'accueil,
dans « Instruments » et au coin des parents ; « Recharger » suffit.

Mieux vaut installer avant de commencer : installée, l'application garde les
étoiles et les séances cochées. Ouverte seulement dans Safari, l'iPhone peut
les effacer après une semaine sans visite, et l'application installée ne
reprend pas celles gagnées dans Safari. Si l'appareil refuse de les garder
(mémoire pleine, par exemple), l'accueil, l'écran « Bravo ! », la liste des
morceaux, les jeux d'oreille et le coin des parents le disent.
« Tout remettre à zéro », au coin des parents, efface toutes les étoiles et
les séances cochées.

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
