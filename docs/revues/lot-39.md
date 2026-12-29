# Revue du lot 39 : se repérer (29/12/2026)

Les huit personas (jouées par `revue-personas`), la relecture adverse et la
vérification des tests.

| Qui | Verdict avant correction |
| --- | --- |
| Cédric | en partie : « Revenir à la séance » sans séance, depuis « Instruments » |
| Petit Loup | oui ; détail : la barre est sous le pouce |
| Samia | en partie : la barre flottait au milieu des pages courtes |
| Claire | oui : rien de musical ne change |
| Gaspard | oui : fréquences et alertes intactes |
| Mamie Odile | **non** : la barre cachait « Recharger » |
| Noé | oui : l'onglet courant se voit sans la couleur |
| Tonton Marc | oui ; détail : « Retour » depuis un morceau mène à « Instruments » |
| Relecture adverse | un bloquant : le même |
| Vérification des tests | quatre tests prouvaient moins qu'annoncé ; aucune garantie ancienne perdue |

## Corrigé dans ce lot, avec un test vu rouge

- « Recharger » n'est plus recouvert.
- La barre est au bas de l'écran sur les pages courtes et les grands écrans.
- Elle ne cache plus le focus au clavier ni la version ouverte.
- Sur un petit téléphone, elle ne mord plus sur les deux jeux du bas.

Les tests faibles (mots de la barre, fond sous le bandeau, liens de l'accueil,
destination des dessins, teintes) sont renforcés ; ils décrivent un code déjà
juste et n'ont pas été vus rouges.

## Reporté

- Ticket #120 : « Retour » et « Revenir à la séance », l'annonce sur « Instruments ».
- Détails : la barre s'arrête à 760 px sur grand écran ; à 200 % elle prend
  deux lignes ; la marge de sécurité de l'iPhone n'est pas vérifiée.

## Après la fusion (0.30.1)

WebKit a échoué sur `main` : au clavier, un élément déjà en partie visible
restait sous la barre, WebKit ne le faisant pas défiler. La barre le remonte
elle-même ; un test le reproduit en Chromium, vu rouge puis vert. Il était
passé au vert sur la PR, au troisième essai du job.
