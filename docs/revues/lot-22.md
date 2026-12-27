# Revue du lot 22 — Les paroles, pour chanter avec lui (0.20.0)

L'application et les séances disent « chantez avec lui » ; elles ne donnaient
les paroles nulle part. L'étude (E11) met pourtant la voix avant l'instrument.

Relu par les personas sur captures et parcours (320 à 800 px de large, texte à
200 %, au micro), micro simulé, aucun vrai appareil.

## Corrigé dans le lot

La première version écrivait la ligne en cours sous la partition. La revue l'a
fait refaire : chaque syllabe est maintenant sous sa note.

| Persona | Gravité | Trouvaille | Correction, et le test qui la tient |
|---|---|---|---|
| Cédric | gênant | Les paroles étaient sous la ligne suivante, à trois lignes du rond actif sur tablette. | La syllabe sous sa note. `morceaux.spec.ts` mesure l'alignement et les chevauchements sur quatre écrans. |
| Cédric | gênant | Les mots de la ligne suivante n'apparaissaient qu'au moment de les chanter. | Toutes les lignes visibles portent leurs mots, lisibles d'avance. |
| Samia | gênant | Une ligne ouverte seule donnait un bout de mot (« re fontaine, »). | « Pour le parent » donne les mots entiers (« claire fontaine, »). `paroles.test.ts`, `morceaux.spec.ts`. |
| Mamie Odile | gênant | À 200 %, « Écouter » sortait de l'écran. | Les syllabes suivent la taille des ronds, pas celle du texte ; le texte entier, lui, grandit avec le reste. |
| Claire | détail | « dang » et « daing » sur le même écran. | « daing » partout, comme la source. |
| Lecteur d'écran | détail | Syllabes coupées à la lecture. | Elles lui sont cachées ; il lit le texte entier. |

## Relecture adverse

| Gravité | Trouvaille | Correction |
|---|---|---|
| gênant | Le clavier descendait ou montait jusqu'à 29 px quand la ligne changeait : une touche ratée. | Toutes les lignes chantées ont la même hauteur ; un parcours joue trois chansons entières sur quatre écrans et mesure la place du clavier. Le saut de 23 px sur tablette, plus ancien, disparaît aussi pour ces chansons. |
| détail | 568 × 320 : « dans » et « ma » se lisaient « dansma ». | 5 px au moins entre deux mots. |
| détail | « Mon ami Pierrot, » finissait sur une virgule. | « Pierrot… » |
| tests | Soulignement, contraste, taille, « Écouter », lecteur d'écran et coupe des mots n'étaient pas tenus. | Ils le sont. |

## Laissé, et pourquoi

- Le placement des syllabes est celui des partitions citées pour « Au clair de
  la lune », « Frère Jacques » et « À la claire fontaine ». Pour « Ah ! vous
  dirai-je, maman » et « J'ai du bon tabac », les mots sont sourcés, le
  placement est le nôtre : une syllabe par note, jugé juste par Claire.
- La séance 1 dit de chanter « cou-cou », l'écran ajoute « où es-tu ? » : c'est la suite du jeu.
- VoiceOver et TalkBack non essayés.
