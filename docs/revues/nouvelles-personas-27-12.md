# Première relecture des deux nouvelles personas — 27/12/2026

Application entière, état v0.11.0 (lots 11 et 12 compris). Fiches :
`docs/PERSONAS.md`, « Noé » et « Tonton Marc ». Chaque persona a joué
l'application dans Chromium (360 à 390 px de large) ; ce qui n'a été que lu
dans le code est dit.

## Noé — 5 ans, confond le rouge et le vert

**Verdict : en partie.** À l'écran en gris, il joue sans se tromper :
partition, clavier, cordes et écho ont un signe, une place ou un anneau.
Rien de bloquant.

| | Trouvaille | Preuve | Suite |
| --- | --- | --- | --- |
| N1, gênant | Les aperçus de la liste des morceaux sont en couleur seule ; en gris, « Au clair de la lune » et « Ah ! vous dirai-je » commencent pareil. | `Morceaux.tsx` : `Pastille … muette`, sans signe ; ronds de 30 px | corrigé au lot 11 bis (signe sur les pastilles muettes, parcours) |
| N2, gênant | Sur le vrai instrument, le signe n'est demandé qu'« au cas où » — or personne ne sait encore qu'il confond ; rien pour la guitare. | `Parents.tsx`, carte « Les gommettes » | corrigé au lot 11 bis (dessiner le signe dans tous les cas, guitare comprise) |
| N3, détail | Frère Jacques, lignes courtes : signe de 13 px dans des ronds de 35 px. | mesure à l'écran | noté |
| N4, détail | Boutons de la ronde magique : couleur et mot, sans signe ; la grande pastille à signe est sous le clavier à 360 × 640. | `Accords.tsx`, `.accord` | noté (rejoint #30) |
| N5, détail | Diagramme de guitare : cordes à vide en couleur seule. | `Diagramme.tsx` | noté (rejoint #26) |
| N6, détail | L'ours et l'oiseau : « je me suis trompé » et « bravo » ont presque la même bordure en gris ; le mouvement, le son et les étoiles les distinguent. | `.animal.montre`, `.animal.bravo` | noté |
| N7, détail | Couleurs choisies par le parent : aucune mise en garde si deux couleurs donnent le même gris (marron et bleu). À l'écran les signes restent. | `attributionValide` | noté |
| hors critère | À 360 px, les cinq pastilles d'aperçu débordaient de leur carte. | capture | corrigé au lot 11 bis |

Non vérifié : le son, un vrai appareil, le dessin des émojis sur iPhone.

## Tonton Marc — a offert les instruments, des jouets

**Verdict : en partie.** À l'écran et au doigt, l'enfant joue et réussit.
Sur les vrais jouets, non.

| | Trouvaille | Preuve | Suite |
| --- | --- | --- | --- |
| M1, **bloquant** | La guitare-jouet n'a aucune issue : six cordes à la même hauteur donnent « Stop ! » sur trois cordes, « Détendez » sur une, « tendez-la doucement » sur deux. Aucun écran ne dit qu'un jouet ne s'accorde pas, ni quoi faire à la place. | `src/core/guitare.ts`, `Accordeur.tsx` ; simulation à 200 Hz | corrigé au lot 11 bis |
| M2, **bloquant** | Refaire le contrôle d'un piano déjà appris ne réapprend rien : l'écran affiche « C'est noté », le stockage garde les anciennes fréquences. | `Piano.tsx` : `appris` vrai dès qu'un profil existe | corrigé dans le lot 11, avant sa fusion |
| M3, gênant | Le bilan « décalé d'un demi-ton » demande d'abord de régler « Transpose » ou d'éteindre le clavier ; le jouet ne vient qu'après. | `piano.ts`, bilan `transpose` | corrigé dans le lot 11 |
| M4, gênant | « Quelle note je joue ? » dit encore « Trop haut » d'un clavier appris. | `Piano.tsx`, `QuelleNote` | corrigé dans le lot 11 |
| M5, gênant | Morceau au micro sur un jouet non appris : rien n'avance, et rien ne mène au contrôle du clavier. | `Morceau.tsx` | corrigé dans le lot 11 |
| M6, gênant | Contrôle refusé : « recommencez », sans envisager que le jouet soit fait ainsi ni renvoyer vers l'écran. | `instruments.ts`, `MOT_REFUS` | corrigé dans le lot 11 |
| M7, gênant | Les séances 3, 5 et 8 exigent une guitare accordée ; sautée, la séance 3 revient chaque jour. Aucune séance ne mène aux jeux. | `seances.ts` | corrigé au lot 11 bis |
| M8, gênant | Les morceaux de guitare et les accords ne préviennent pas qu'un jouet ne fera rien avancer. | `Morceau.tsx`, `suivi.ts` (lu) | corrigé au lot 11 bis |
| M9, gênant | Rien, depuis l'accueil ou « Vérifier le piano », ne dit qu'on peut garder les pastilles du jouet. | `Parents.tsx`, `<details>` replié | corrigé au lot 11 bis |
| M10, gênant | « Les jeux sans instrument marchent quand même » n'est dit que dans le journal. | accueil, accordeur | corrigé au lot 11 bis |
| M11, détail | Le contrôle n'apprend que sept touches : le Do aigu d'un jouet faux peut ne rien faire avancer. | `instruments.ts` (lu) | noté |
| M12, détail | Clavier un peu faux classé « décalé » : seule issue proposée, accorder la guitare dessus. | `piano.ts` | noté |

Non vérifié : les vrais jouets — les hauteurs simulées sont inventées (#45).
