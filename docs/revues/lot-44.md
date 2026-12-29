# Revue du lot 44 : sans réseau et micro, les trous restants (29/12/2026)

Les huit personas, la relecture adverse et la vérification des tests, sur les
issues #148 à #152. Aucun bloquant.

| Qui | Verdict avant correction |
| --- | --- |
| Cédric | oui |
| Petit Loup | non concerné |
| Samia | oui ; détail : la ronde garde l'écran allumé jusqu'à « Stop », sans limite |
| Claire | non concerné |
| Gaspard | non concerné |
| Mamie Odile | en partie : « gardez-la ouverte un moment » promet plus que le code, l'essai suivant peut attendre une heure |
| Noé | non concerné |
| Tonton Marc | non concerné |
| Relecture adverse | « prête sans réseau » effacé par le délai de l'ancien travailleur ; verrou d'écran perdu ou mort ; gel de l'écran compté comme micro muet ; gestes de Chrome montrés à d'autres navigateurs |
| Vérification des tests | environ 60 mutations ; le test du contexte partagé (#152) restait vert sans la protection, quatre autres étaient à renforcer |

## Corrigé dans ce lot

- Une installation ratée se retente seule, sans signe du réseau : après 5 s,
  puis deux fois moins souvent à chaque échec, jusqu'à 5 minutes ; plus rien
  une fois l'application installée. Le retour du réseau n'attend pas la pause.
- « Prête sans réseau » : seule la dernière question posée compte.
- Sans service worker (navigation privée), la phrase dit qu'il faut du réseau,
  et ne conseille plus d'attendre.
- Écran allumé : une demande refusée pendant que la page se cachait se refait au
  retour, une fois ; un verrou repris par le système ne se garde pas.
- Un écran gelé ne compte pas dans les deux secondes de micro muet.
- Micro refusé : les gestes de Chrome seulement pour Chrome sur Android ;
  Samsung Internet, Firefox, Edge, Opera et l'ordinateur ont un texte neutre.
- « Le micro s'est arrêté » dit aussi de fermer puis rouvrir l'application si
  « Réessayer » ne suffit pas.
- Tests renforcés, vus rouges en cassant le code : le contexte partagé (son état
  est lu), le seuil de deux secondes, l'écran quitté avant l'alerte (micro rendu,
  boucle arrêtée), rien de dit tant qu'on ne sait pas, un essai déjà en cours.

## Reporté

- Lot 44 : la ronde garde l'écran allumé jusqu'à « Stop », sans limite de temps.
- Lot 44 : si le téléphone efface un fichier de l'application, elle se dit « pas encore prête », mais ne se répare qu'à la version suivante.
- Lot 44 : les libellés de Chrome sur Android, ouverts depuis l'icône de la barre d'adresse, sont à confirmer sur la tablette.
- Lot 44 : un navigateur qui a les service workers mais les refuse (cookies bloqués) affiche encore « gardez-la ouverte un moment » ; ce refus ressemble à celui d'une page de connexion au wifi.
- Lot 44 : la mise en veille et la piste muette n'ont jamais été vues sur un vrai téléphone (#43).
