# Revue du lot 25 — D'abord à l'écran, ensuite pour de vrai (0.23.0)

## Revue de personas

Aucun bloquant. Corrigés :

- gênant (Cédric, Samia, Mamie Odile) : depuis l'accordeur, la flèche menait à l'accueil, et le lien vers
  la séance est tout en bas. En séance, la flèche ramène à la séance ;
- détail (Samia) : à la séance 7, où la guitare est facultative, le bouton le dit ;
- détail (Claire) : « aucune note vérifiée » pouvait faire douter des mélodies ; phrase refaite.

- détail (Mamie Odile) : micro refusé après « Bravo ! », la fête disparaissait ; elle reste, l'alerte dessous.

## Relecture adverse

- **gênant** : morceau fini pendant que le téléphone demande le micro, le même blocage revenait. Le morceau
  repart maintenant quand l'écoute commence, « Réessayer » compris ;
- **gênant**, antérieur au lot : « Encore ! » pendant que la dernière note sonne encore validait la première
  toute seule quand c'est la même (« Frère Jacques », ligne 1). Il faut une nouvelle attaque.
  La première correction ne tenait que dans le test unitaire : la fête bouche les oreilles du micro, et le suivi y
  voyait un silence (vérificateur de tests). Tenu maintenant par un parcours, note tenue puis rejouée ;
- détail : guitare-jouet, ancien lien vers les gommettes de la guitare et flèche pendant une séance : réparés ;
- deux mutations survivantes (place gardée en plein morceau, ligne seule) ont leur test.

Laissé : pour une guitare-jouet, le texte des signes parle encore « des cordes » ; c'est vrai de celles de l'écran.

## L'audit de bout en bout

La première semaine d'une famille, jouée sur la 0.22.0 : séances 1 à 8, jour 9, ouverture du jour 10 ;
une journée d'erreurs, une guitare-jouet, deux jours hors réseau. Micro simulé, aucun vrai appareil.

| Gravité | Trouvaille | Correction |
|---|---|---|
| **bloquant** | après « Bravo ! », « Jouer sur le vrai clavier » ouvrait le micro sans relancer le morceau : rien n'avançait, et l'écran soupçonnait le piano. C'est pourtant ce que conseillent les séances 2 et 3 | le morceau repart au début ; testé au clavier et à la guitare |
| gênant | guitare-jouet : le coin des parents faisait encore coller des gommettes de notes sur ses cordes | masqué |
| détail | séances 5, 7 et 8 : « accordée juste avant », sans chemin vers l'accordeur | un bouton sous le matériel |
| détail | « et vous chantez » un air sans paroles | dit seulement quand l'application donne les paroles |
| détail | « n'a jamais entendu vos vrais instruments », faux dès qu'on accorde | phrases refaites |
| détail | Mi mineur « sans aucun doigt », à côté de « avec deux doigts » | « en version enfant » |
| preuve | six écrans absents du test hors réseau | ajoutés ; ils s'ouvraient déjà |
| preuve | README sans l'essai ni les paroles ; « Copier les mesures » sans parcours | ajoutés |
