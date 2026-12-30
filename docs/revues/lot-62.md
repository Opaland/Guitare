# Revue du lot 62 (30/12/2026)

« Vrai clavier » ou « Vraie guitare » à côté d'« Écouter », d'après la
maquette validée par Cédric. Les neuf personas, la relecture adverse et la
vérification des tests, sous Chromium.

| Qui | Verdict avant correction |
| --- | --- |
| Cédric, Claire, Gaspard, Noé, Tonton Marc | rien trouvé |
| Samia | oui ; détail : le bouton a un autre nom une fois descendu |
| Petit Loup | en partie : le bouton est à 6 px du clavier de l'écran |
| Inès | en partie : après la tape, le focus va en bas de page |
| Mamie Odile | bloquant : en texte agrandi, « Vrai clavier » coupé au milieu des mots |
| Relecture adverse | haute : « Au début » touché deux fois ouvre le micro |
| Vérification des tests | haute : « aucun mot coupé » restait vert avec des mots coupés |

## Corrigé dans ce lot

- Les mots restent entiers de 100 à 200 % ; le bouton passe sous « Écouter »
  quand la place manque. Le test compte les lignes de chaque mot, sur six
  écrans et six tailles de texte.
- Le morceau une fois entamé, le bouton reste chez le parent, même après
  « Au début » : la seconde tape ne tombe plus sur lui (test).

## Noté, sans suite prévue

- Nom différent en haut et en bas, focus en bas de page, 6 px entre le
  clavier et la rangée (« Écouter » y était déjà).
- Rien ne teste la garde contre un second toucher pendant la demande du micro.
- WebKit : joué en CI seulement.
