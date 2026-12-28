# Étude : une clé Anthropic dans l'application ? (28/12/2026)

Étude seule, aucun code. Aujourd'hui : pas de serveur, pas de compte, pas de
clé, rien n'est envoyé.

## À décider d'abord : pour quoi faire ?

Rien de ce que fait l'application (accorder, reconnaître une note, jouer)
n'a besoin d'un modèle de langage : ce sont des calculs, testés. Les usages
plausibles sont pour le parent : une question libre (« la corde ne bouge
pas, que faire ? »), ou une idée de séance.

Trois limites pèsent contre :

- une réponse libre peut se tromper de note, ou conseiller de tendre une
  corde : aucun test ne la tient, alors que la musique ne s'écrit ici jamais
  de mémoire ;
- cela ne marche pas sans réseau ;
- tout ce que le parent tape, un prénom compris, part chez Anthropic.

## Les trois voies

| Voie | Ce que c'est | Ce que ça coûte |
| --- | --- | --- |
| Rien (recommandé) | l'application reste telle quelle | rien |
| Votre clé, saisie sur l'appareil | le navigateur appelle l'API directement | la clé est lisible sur l'appareil |
| Un relais | un petit serveur garde la clé | contredit « pas de serveur » ; à héberger et protéger |

## La voie « votre clé »

- Possible techniquement : l'API accepte les appels depuis un navigateur sur
  demande explicite (en-tête `anthropic-dangerous-direct-browser-access`, ou
  `dangerouslyAllowBrowser: true` dans le SDK TypeScript). Le SDK le
  désactive par défaut pour ne pas exposer la clé.
- La clé serait gardée dans le navigateur : toute personne qui a l'appareil,
  ou tout script injecté dans la page, peut la lire et dépenser avec.
- Elle ne doit jamais être dans le dépôt ni dans la version publiée.
- Si on la prenait : clé dédiée, avec une limite de dépense fixée dans la
  console Anthropic, bouton « Oublier la clé ». L'application n'enverrait
  d'elle-même ni nom, ni son, ni progrès, mais elle ne peut pas empêcher le
  parent de les écrire.
- L'application ne serait plus « rien envoyé » : le README, l'écran des
  parents et les tests qui le disent devraient changer.

## Coût à l'usage

Tarifs par million de jetons (des bouts de mots), en entrée puis en sortie, relevés le 10/12/2026 :
Haiku 5.5 : 0,10 $ / 0,50 $ ; Sonnet 5.6 : 2 $ / 10 $ ; Opus 5.6 :
4 $ / 20 $. Une question d'environ 1 000 jetons et sa réponse de 500 coûtent
moins d'un centime avec l'un ou l'autre des deux premiers. Une clé d'API se
paie à part d'un abonnement claude.ai.

## Sources

- [SDK TypeScript d'Anthropic](https://github.com/anthropics/anthropic-sdk-typescript)
- [Simon Willison : l'API accepte les appels du navigateur](https://simonwillison.net/2024/Aug/23/anthropic-dangerous-direct-browser-access)
- [Tarifs](https://www.anthropic.com/pricing)
