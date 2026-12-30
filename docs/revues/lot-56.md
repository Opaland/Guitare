# Revue du lot 56 (30/12/2026)

Code de l'application effacé par le téléphone, et installation d'une seule
version (#174). Les personas (neuf), la relecture adverse et la vérification
des tests, sous Chromium, avec un serveur dont on coupe le réseau et les
fichiers réellement publiés de la 0.38.1. Ni vrai téléphone, ni iPhone.

| Qui | Verdict avant correction |
| --- | --- |
| Cédric, Petit Loup, Claire, Gaspard, Noé, Tonton Marc | non concernés |
| Samia | oui ; détail : « morceau » désigne ailleurs une chanson |
| Mamie Odile | en partie : wifi connecté mais muet, l'écran restait vide sans un mot |
| Inès | oui à la lecture de l'arbre d'accessibilité ; annonce non entendue |
| Relecture adverse | rien de bloquant ; mise à jour 0.38.1 vers cette version jouée, avec page périmée, code effacé et version suivante |
| Vérification des tests | deux tests de vie privée laissaient passer un envoi déguisé en son |

## Corrigé dans ce passage

- Un serveur qui ne répond pas est abandonné après dix secondes : la page
  gardée s'ouvre, puis le message. Un réseau lent n'est pas coupé.
- « Rien n'est envoyé » : seuls les enregistrements de l'application, à son
  adresse, sont ignorés par les deux tests.

## Reporté

- Retouches du message, bannière en trop, page redirigée sans test : #180.
- Un réseau qui se tait au milieu d'un fichier laisse encore l'écran vide (#180).
- Page elle-même effacée du téléphone, sans réseau : c'est le navigateur qui répond.
