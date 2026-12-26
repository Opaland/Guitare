# Étude du 26/12/2026 — ce que font les autres, et ce que ça change

Faite avant le lot 6, sans écrire de code. **Règle suivie : rien de
mémoire.** Chaque constat renvoie à la page lue ce jour-là (un lien par
constat) ; ce qui a été cherché sans être trouvé, ou lu seulement en titre,
est dit à la fin de chaque partie. Les chiffres (étoiles, dates) sont ceux
affichés le 26/12/2026.

Le point de comparaison chez nous : `src/core/hauteur.ts` (détecteur de type
YIN, seuil 0,12, plage 55–1400 Hz par défaut) et `src/audio/micro.ts`
(`AnalyserNode` de 4096 échantillons, garde de clarté 0,8, lissage, micro
demandé sans traitement « téléphone »).

**Réserve sur les citations.** Les pages web ont été lues à travers un
outil qui en rend des extraits : les citations entre guillemets sont celles
qu'il a relayées, dans la langue d'origine. Avant d'en recopier une ailleurs
mot pour mot, rouvrir le lien.

## 1. Éveil musical à 3-6 ans

### La notation en couleurs

| # | Constat | Source |
| --- | --- | --- |
| E1 | Le code le plus répandu (Boomwhackers / Chroma-Notes) est : Do rouge, Ré orange, Mi jaune, Fa vert, Sol sarcelle, La indigo, Si violet. Le nôtre coïncide de Do à Fa ; notre Sol bleu, notre La violet et notre Si rose en sont voisins sans être identiques. | [Soundslice](https://www.soundslice.com/help/en/player/advanced/336/boomwhackers-colors/) |
| E2 | Un manuel de classe nomme les mêmes tubes autrement de Fa à Si : « F is lime green, G is dark green, A is purple, B is fuchsia ». Les noms de couleur varient d'une source à l'autre. | [Gagné, *Composing with Boomwhackers*, p. 3](https://cdn.shopify.com/s/files/1/0006/2069/1511/files/340_SampleBook.pdf) |
| E3 | Il n'y a pas de convention unique : Figurenotes utilise Do rouge, Ré marron, Mi gris, Fa bleu, Sol noir, La jaune, Si vert, et prévoit une sortie des couleurs en trois étapes jusqu'à la notation ordinaire. | [Drake Music Scotland](https://drakemusicscotland.org/learn/figurenotes/) |
| E4 | Un éditeur qui vend la méthode en reconnaît deux limites : « Kids don't learn how to read the Grand Staff without colors » et « Kids don't really learn where to find the notes of the piano without the stickers ». Il conseille de retirer peu à peu des gommettes et de faire jouer d'oreille. | [Prodigies](https://prodigies.com/blogs/music-appreciation/color-coded-music) |
| E5 | Recherche (Rogers, 1991, débutants de 10-12 ans, lue dans une synthèse) : les élèves formés en couleurs déchiffrent moins bien la notation noire ensuite. Aucune étude trouvée sur les 3-6 ans. | [Wikipédia, « Colored music notation »](https://en.wikipedia.org/wiki/Colored_music_notation) |
| E6 | Recherche (Cheng et al., 2024, 213 adultes) : c'est la **position** qui porte le mieux l'information, devant la couleur et la forme. | [*Music & Science*, vol. 7](https://eprints.whiterose.ac.uk/220861/1/cheng-et-al-2024-exploring-the-comprehensibility-of-ten-different-musical-notation-systems-and-underlying-factors.pdf) |
| E7 | Recherche (Fair, 2011, CP) : la couleur ne change pas la lecture du rythme, mais les enfants la préfèrent nettement. | [Missouri State University](https://bearworks.missouristate.edu/theses/2672) |
| E8 | Daltonisme : « 1 in 12 boys (8%) and 1 in 200 girls ». | [Colour Blind Awareness](https://www.colourblindawareness.org/education/pre-school-primary-school/) |
| E9 | Les confusions les plus courantes portent sur rouge / vert / marron / orange et sur bleu / violet — soit nos paires Do-Fa, Do-Ré et Sol-La. L'association demande un second repère en plus de la couleur. | [Colour Blind Awareness, types](https://www.colourblindawareness.org/colour-blindness/types-of-colour-blindness/) |

### Ce qui est faisable à 4 ans

| # | Constat | Source |
| --- | --- | --- |
| E10 | Suzuki : début dès 3 ans, « At first, 5-15 minutes each day may be sufficient », le parent est « the teacher at home », et la lecture n'arrive qu'à la fin du premier cahier. | [Suzuki Music Australia](https://suzukimusic.org.au/faqs/) |
| E11 | Kodály : la voix d'abord (« the child's own instrument »), le rythme par le corps, la portée « much later ». | [BBC Music Magazine](https://www.classical-music.com/features/musical-terms/kodaly-method) |
| E12 | Orff : on part du jeu ; « learning music by rote processes is considered valid in its own right ». | [American Orff-Schulwerk Association](https://aosa.org/about-aosa/the-orff-schulwerk-approach/) |
| E13 | Piano à 4 ans : « Most 4-year-olds will only be able to do this with finger two » — un seul doigt ; le premier mois se passe sans portée, par activités de 3 à 5 minutes. | [Colourful Keys](https://colourfulkeys.ie/first-month-goals-4-year-old-piano-student/) |
| E14 | Guitare classique : « most teachers start classical guitar lessons for children at age 5 », certains à 3 ; dix à quinze minutes par jour ; un adulte doit travailler avec l'enfant ; une guitare trop grande peut blesser la main. | [Douglas Niedt](https://douglasniedt.com/tech-tip-children-classical-guitar-lessons.html) |
| E15 | Taille : un revendeur conseille la 1/8 (diapason 44,5 cm) pour les 4-6 ans d'environ 100 cm, et le nylon, plus souple que l'acier. Les appellations varient : la source E14 parle de 1/4 pour les 3-5 ans. | [Thomann](https://www.thomannmusic.com/blog/guitars-for-kids-according-to-age-and-height/) |
| E16 | Un revendeur estime que la force manque avant 7 ans pour tenir la position de la main gauche. | [Bananas at Large](https://www.bananas.com/blogs/news/best-age-to-start-guitar-lessons) |

### Les applications du commerce

| # | Constat | Source |
| --- | --- | --- |
| E17 | Simply Piano écoute au micro, recommande un casque pour que le micro ne capte pas l'accompagnement, et suppose un piano au La 440. | [aide Simply Piano](https://piano-help.hellosimply.com/en/articles/6210583-ways-to-improve-note-recognition-in-simply-piano-for-ios-acoustic-piano) |
| E18 | Quand elle « n'entend pas », son aide liste des causes propres à l'iPhone : micro masqué par une coque ou un autocollant, autre application qui tient le micro, restrictions « Temps d'écran ». | [aide Simply Piano](https://piano-help.hellosimply.com/en/articles/5834411-the-app-can-t-hear-me-play-what-can-help) |
| E19 | Simply Guitar demande d'accorder « every time you play » et de jouer dans une pièce calme. | [aide Simply Guitar](https://piano-help.hellosimply.com/en/articles/5135082-improve-note-recognition-in-simply-guitar) |
| E20 | Yousician est recommandé à partir de 9 ans par une association de parents ; le « 4+ » de l'App Store est un classement de contenu. | [Common Sense Media](https://www.commonsensemedia.org/app-reviews/yousician-your-personal-music-teacher) |
| E21 | Loog vend dès 3 ans une guitare à trois cordes nylon (Sol, Si, Mi) : « reduce chords to triads -only three notes- ». Ce sont nos trois cordes fines. | [Loog Mini](https://loogguitars.com/products/loog-mini-natural) |
| E22 | Limite rapportée de l'application Loog : les morceaux restent verrouillés tant que les accords ne sont pas réussis. | [The Next Web](https://thenextweb.com/news/loog-pro-review-you-wont-find-a-better-guitar-for-kids-but-the-app-might-frustrate-you) |

### Accorder quand on débute

| # | Constat | Source |
| --- | --- | --- |
| E23 | Un guide pour enseignants conseille d'arriver à la note **par en dessous** (« tune below the pitch and then back up »), prévient que « large movements can result in string breakage », et fait vérifier l'octave. | [Yamaha Music Educators](https://hub.yamaha.com/music-educators/instruments/guitars-education/tuning-a-guitar/) |
| E24 | Pièges de débutant confirmés par un accordeur en ligne : « Easy to tune a string an octave too high or low » ; pièce calme. | [guitartuner.io](https://guitartuner.io/resources/how-to-tune-a-guitar) |
| E25 | Cordes nylon neuves : « Full stability typically requires one to two weeks of regular playing ». Nous écrivons « plusieurs jours ». | [Siccas Guitars](https://www.siccasguitars.com/blogs/stories/how-often-change-classical-guitar-strings) |
| E26 | Le nœud de la corde de Mi aigu peut glisser au chevalet pendant qu'on accorde. | [Classical Guitar Shed](https://classicalguitarshed.com/change-classical-guitar-strings/) |

**Cherché sans trouver.** Le nuancier officiel Chroma-Notes (page en 404) ;
un âge minimum annoncé par Simply Piano ; une étude sur la durée d'attention
à 4 ans ; une source qui décrive les accords « à un doigt » ou qui distingue
corde à vide et corde frettée à 4 ans ; une source qui relie daltonisme et
notation en couleurs ; les aides de Fender et de Yousician (refus 403).

## 2. Le micro dans Safari sur iPhone

### Application installée sur l'écran d'accueil

| # | Constat | Source |
| --- | --- | --- |
| S1 | Une application installée **redemande le micro à chaque lancement**, sans réglage pour s'en souvenir : « permission granted to getUserMedia() only lasts for the current launch ». Bug ouvert en octobre 2026, encore confirmé le 25/12/2026. | [WebKit 327237](https://bugs.webkit.org/show_bug.cgi?id=327237) |
| S2 | Historique : jusqu'à iOS 14.5, un simple changement de `#` dans l'adresse coupait le flux et redemandait la permission en mode installé. Notre routage est par `#`. | [WebKit 215884](https://bugs.webkit.org/show_bug.cgi?id=215884) |
| S3 | Le verrou d'écran existe depuis iOS 16.4 dans Safari, mais ne marche en application installée que depuis iOS 18.4. | [WebKit 254545](https://bugs.webkit.org/show_bug.cgi?id=254545) |
| S4 | Safari efface le stockage d'un site après sept jours d'usage sans visite — étoiles et séances comprises. | [blog WebKit, 2020](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/) |
| S5 | L'application installée en est exemptée, mais ses données sont séparées de celles de Safari : ce qui a été fait dans Safari ne suit pas sur l'icône. | [blog WebKit, 2020](https://webkit.org/blog/11338/cname-cloaking-and-bounce-tracking-defense/) |

### Contexte audio

| # | Constat | Source |
| --- | --- | --- |
| S6 | Sur iPhone, quitter la page, changer d'onglet ou éteindre l'écran fait passer le contexte audio à l'état `interrupted`, qu'il faut reprendre. Notre code ne teste que `suspended` (`src/audio/micro.ts`). | [MDN](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/state) |
| S7 | `resume()` ne suffit pas toujours : contexte « stuck on "interrupted" state » (iOS 17, ouvert). | [WebKit 273511](https://bugs.webkit.org/show_bug.cgi?id=273511) |
| S8 | Un contexte peut se dire `running` sans avancer : « currentTime is not increasing » ; le suspendre puis le reprendre le relance. | [WebKit 263627](https://bugs.webkit.org/show_bug.cgi?id=263627) |
| S9 | En application installée, contexte muet au retour d'arrière-plan : « works the first time, but not next times » ; `resume()` « never returns » (iOS 18 à 26, corrigé selon un utilisateur en 26.2 bêta). | [WebKit 291892](https://bugs.webkit.org/show_bug.cgi?id=291892) |
| S10 | Devant une entrée muette, un ingénieur WebKit suggère un contexte neuf plutôt qu'une reprise : « what happens if you create a brand new AudioContext? » — l'inverse de notre contexte partagé. | [WebKit 239996](https://bugs.webkit.org/show_bug.cgi?id=239996) |

### Capture

| # | Constat | Source |
| --- | --- | --- |
| S11 | Un nœud `createMediaStreamSource` créé après un arrêt des pistes puis un nouveau `getUserMedia` a pu être muet sur iOS ; fermé sans explication. | [WebKit 172261](https://bugs.webkit.org/show_bug.cgi?id=172261) |
| S12 | iOS 13 : plusieurs `getUserMedia` dans la même page donnaient `NotReadableError` ; contournement du rapporteur : garder le flux. Non reproduit depuis 13.4. | [WebKit 204106](https://bugs.webkit.org/show_bug.cgi?id=204106) |
| S13 | Après une interruption (appel, Siri), la piste peut rester `muted` ; un ingénieur WebKit conseille de la vérifier au retour et de redemander le micro. | [WebKit 208516](https://bugs.webkit.org/show_bug.cgi?id=208516) |
| S14 | Avec `echoCancellation: false` — ce que nous demandons — WebKit n'utilise plus son traitement « voix ». | [WebKit 192932](https://bugs.webkit.org/show_bug.cgi?id=192932) |
| S15 | Ouvrir le micro change la catégorie audio : le son Web Audio baisse et sort par l'écouteur. Toujours ouvert pour Web Audio, reproduit sur iOS 26.4. Cela touche « Écouter la note juste » et « Écouter » pendant que le micro est ouvert. | [WebKit 236219](https://bugs.webkit.org/show_bug.cgi?id=236219) |
| S16 | L'interrupteur silencieux coupe Web Audio : « By default the type is `ambient` and so audio will be muted if the phone is muted » ; depuis iOS 17 le type `playback` y échappe. | [WebKit 237322](https://bugs.webkit.org/show_bug.cgi?id=237322) |
| S17 | Selon un blog, tenir ce type `playback` fait refuser le micro : à ne pas activer sur un écran d'écoute sans essai sur un vrai téléphone. | [blog lans.cloud](https://blog.lans.cloud/ios-silent-switch-web-audio) |

### Playwright et WebKit

| # | Constat | Source |
| --- | --- | --- |
| S18 | Playwright n'a pas d'API pour choisir le son du micro ; le micro simulé de WebKit est décrit comme silencieux ; remplacer `getUserMedia` par un script — ce que fait notre faux micro — contourne la couche de permission. | [playwright 43563](https://github.com/microsoft/playwright/issues/43563) |
| S19 | Un faux micro qui rend le même flux à chaque appel casse la seconde prise : « A real microphone gives a fresh stream per call ». Le nôtre crée bien un flux neuf, mais dans un contexte qu'il garde. | [standlight PR 170](https://github.com/ananthsraman/standlight/pull/170) |
| S20 | Un paquet tiers documente la même approche et ses limites : sur Linux, un contexte peut s'annoncer `running` et « render nothing for about 0.8 s ». | [playwright-mock-microphone](https://github.com/ya8282/playwright-mock-microphone) |

**Cherché sans trouver.** Un bug qui décrive exactement notre échec de CI
(second démarrage dans la même page sous WebKit Linux) ; une mesure de la
sensibilité du micro d'un iPhone à 82 Hz (pages inaccessibles) — cela reste
un essai à faire sur le vrai téléphone ; Chrome sur Android n'a pas été
étudié.

## 3. Dépôts open source comparables

### Accordeurs web

| # | Constat | Source |
| --- | --- | --- |
| G1 | `fgnass/tuner` (MIT, Preact + Vite, PWA hors ligne) est le plus proche de nous. Il fait YIN, puis un raffinement dans le spectre, et corrige l'octave : « If the detected note is really a 2nd harmonic, the spectrum shows a peak at f0/2 *and* at 1.5·f0 ». Nous n'avons que le seuil YIN. | [pitch.ts](https://github.com/fgnass/tuner/blob/main/src/lib/pitch.ts) |
| G2 | Le même pose deux filtres avant l'analyseur (passe-haut calé sur la note la plus grave de l'instrument, passe-bas à 5000 Hz), analyse 8192 échantillons, exige une clarté de 0,9 et cinq mesures dans 20 centièmes avant d'afficher, et filtre l'aiguille. Nous n'avons aucun filtre et 4096 échantillons. | [usePitch.ts](https://github.com/fgnass/tuner/blob/main/src/hooks/usePitch.ts) |
| G3 | `qiuxiang/tuner` (MIT, 385 étoiles, dernier commit en 2022) : « Doesn't seem to work on an iPhone in any browser » — Safari demande le micro puis l'aiguille reste figée, console vide ; fermée sans explication. | [issue 3](https://github.com/qiuxiang/tuner/issues/3) |
| G4 | Même dépôt : « lower notes no center », ouverte depuis 2020, encore confirmée en 2025. | [issue 9](https://github.com/qiuxiang/tuner/issues/9) |
| G5 | `cwilso/PitchDetect` (MIT, 1,4 k étoiles) se décrit comme « a naively-implemented auto-correlation algorithm » et prévient : « strong harmonics will throw it off a bit ». | [README](https://github.com/cwilso/PitchDetect) |
| G6 | Même dépôt : « often times mistakes a C3 for a C4 » sur les notes graves, sans réponse. | [issue 29](https://github.com/cwilso/PitchDetect/issues/29) |
| G7 | Même dépôt : « "Stream Generation Failed Error" on Safari », sur iPhone, ouverte et sans réponse. | [issue 27](https://github.com/cwilso/PitchDetect/issues/27) |
| G8 | `chordbook/tuner` (GPL-3.0 : idées seulement) règle par défaut une clarté de 0,9, un tampon de 8192, des filtres passe-haut et passe-bas, et prévient qu'il n'écarte pas les sons trop faibles. | [README](https://github.com/chordbook/tuner) |

### Bibliothèques de détection de hauteur

| # | Constat | Source |
| --- | --- | --- |
| G9 | `pitchy` (licence permissive, 144 étoiles, vivant en octobre 2026) applique la méthode de McLeod ; son seuil de clarté par défaut est 0,9, et il n'a aucune option de fréquence minimale ou maximale. | [index.js](https://github.com/ianprime0509/pitchy/blob/main/index.js) |
| G10 | Même dépôt : « sometimes when nothing is played, some notes are still picked up » — un seuil de volume a dû être ajouté. | [issue 188](https://github.com/ianprime0509/pitchy/issues/188) |
| G11 | `pitchfinder` (507 étoiles) est sous GPL v3, confirmé par son mainteneur : aucune reprise de code possible dans un projet MIT. | [issue 43](https://github.com/peterkhayes/pitchfinder/issues/43) |
| G12 | Son README compare les méthodes : YIN « Occasionally provides values that are wildly incorrect » ; McLeod a « better performance on lower frequencies ». | [README](https://github.com/peterkhayes/pitchfinder) |
| G13 | « Doesn't detect E string on bass » (18 commentaires) : le plancher de détection dépend de la taille du tampon ; le doubler a suffi. | [issue 24](https://github.com/peterkhayes/pitchfinder/issues/24) |
| G14 | « Unable to detect low pitches? » : sous le Ré grave, « when they do, they think it's a D3 » — l'octave au-dessus. | [issue 58](https://github.com/peterkhayes/pitchfinder/issues/58) |
| G15 | `qiuxiang/tuner` utilise encore `ScriptProcessorNode`, déprécié, et n'a pas de plan pour passer à `AudioWorklet`. Aucun accordeur lu ne dépend d'`AudioWorklet` ; le seul exemple (`sevagh/pitchlite`, MIT) est qualifié de « low quality » par son auteur. | [issue 18](https://github.com/qiuxiang/tuner/issues/18) |
| G16 | La voie « réseau de neurones » (CREPE) demande 1024 échantillons à 16 kHz et perd son lissage en temps réel ; dans ml5, elle casse sur iPhone depuis 2018. | [ml5 issue 886](https://github.com/ml5js/ml5-library/issues/886) |

### Applications d'apprentissage

| # | Constat | Source |
| --- | --- | --- |
| G17 | `mvndaai/fun-sheet-music` (Flutter, sans licence : ne rien copier) fait comme nous — ronds de couleur, micro qui avance à la bonne note. Ses 36 issues sont surtout des demandes de chansons et d'instruments jouets. | [issues](https://github.com/mvndaai/fun-sheet-music/issues?q=is%3Aissue) |
| G18 | `BuilderCed/melodino` (piano pour enfants, PWA hors ligne ; AGPL-3.0 dans le fichier alors que le README dit MIT) propose une palette pour daltoniens, un « Wait Mode », un guidage vocal et un mode mouvement réduit ; il n'écoute pas le micro. | [README](https://github.com/BuilderCed/melodino) |
| G19 | Le même a remonté son âge plancher de 3 à 5 ans : « update age range 3-12 to 5-12 ». | [commits](https://github.com/BuilderCed/melodino/commits) |
| G20 | `sightread` (GPL-3.0, 585 étoiles) : l'usage hors ligne est demandé — « Numerous folks have reached out over email requesting the ability to install Sightread to use it while offline » — et n'a pas été livré. Nous l'avons. | [issue 129](https://github.com/sightread/sightread/issues/129) |
| G21 | `Neothesia` (GPL-3.0, 1,7 k étoiles) : son mode « attendre la bonne touche » existait mais ses libellés (« Auto » / « Human ») n'étaient pas compris. | [issue 191](https://github.com/PolyMeilex/Neothesia/issues/191) |
| G22 | `PianoBooster` (GPL v3+) : « The musical accompaniment follows your playing, if you stop then so does the music ». | [README](https://github.com/pianobooster/PianoBooster) |

**Licences.** Reprise de code possible : `fgnass/tuner`, `qiuxiang/tuner`,
`cwilso/PitchDetect`, `pitchy`. Idées seulement : `pitchfinder`,
`chordbook/tuner`, `sightread`, `Neothesia`, `PianoBooster`, `melodino`,
`ml5`, `fun-sheet-music`.

**Cherché sans trouver.** Une application open source de guitare ou de
ukulélé pour enfants qui écoute le micro ; un correctif documenté pour le
micro d'une PWA installée sur iPhone ; une précision chiffrée en centièmes
pour les bibliothèques lues. L'API de GitHub a refusé la lecture : les
étoiles sont celles des pages. Les issues citées « en titre » dans le
rapport de recherche ne sont pas reprises ici.

## 4. Les trois dépôts cousins

Lus au commit de tête du 26/12/2026 : Brewery-map `1e77364`,
Rando-generator `8d6a4ef`, Tdf-generator `213ca93`. Guitare a déjà la porte,
la CI épinglée par SHA, Dependabot, le gabarit de PR, les personas en
agents, `relecteur-adverse` et `verificateur-de-tests`.

| # | Ce que Guitare n'a pas | Où |
| --- | --- | --- |
| R1 | Un crochet « porte avant commit » (lint, typecheck, tests en moins d'une minute) qui refuse le commit, dans les trois dépôts. | [settings.json de Rando-generator](https://github.com/Opaland/Rando-generator/blob/main/.claude/settings.json) |
| R2 | Un crochet « `dist/` est-il à jour ? » qui refuse de lancer Playwright sur une build périmée. Le piège existe chez nous : `npm run e2e` sert `dist/` sans le reconstruire. | [dist-a-jour.sh](https://github.com/Opaland/Rando-generator/blob/main/.claude/hooks/dist-a-jour.sh) |
| R3 | L'état du déploiement de `main` annoncé au démarrage de chaque session. | [etat-deploiement.sh](https://github.com/Opaland/Tdf-generator/blob/main/.claude/hooks/etat-deploiement.sh) |
| R4 | Des permissions déclarées : lecture et porte autorisées, push forcé et suppression soumis à question. | [settings.json de Tdf-generator](https://github.com/Opaland/Tdf-generator/blob/main/.claude/settings.json) |
| R5 | Des skills `porte`, `revue-sprint`, `revue-globale` dans les trois ; chez Rando-generator, un skill qui apprend à écrire « un test qui trouve vraiment le défaut ». | [skills de Rando-generator](https://github.com/Opaland/Rando-generator/tree/main/.claude/skills) |
| R6 | Un job `navigateurs` (WebKit et Firefox, en matrice) qui publie son rapport Playwright à l'échec. Le nôtre ne joue que WebKit et ne publie rien. | [ci.yml de Brewery-map](https://github.com/Opaland/Brewery-map/blob/main/.github/workflows/ci.yml) |
| R7 | Des tests de mutation du cœur (`src/core/**`), à la demande. | [stryker.config.json](https://github.com/Opaland/Brewery-map/blob/main/stryker.config.json) |
| R8 | Une sonde hebdomadaire planifiée (services et audit des dépendances). Chez nous la page publiée n'est relue qu'après un déploiement. | [sonde-nuit.yml](https://github.com/Opaland/Brewery-map/blob/main/.github/workflows/sonde-nuit.yml) |
| R9 | Des gabarits d'issue (« Problème », « Story »). | [ISSUE_TEMPLATE](https://github.com/Opaland/Tdf-generator/tree/main/.github/ISSUE_TEMPLATE) |
| R10 | `.gitattributes` et `.editorconfig` (fins de ligne LF sur tous les postes). | [.gitattributes](https://github.com/Opaland/Brewery-map/blob/main/.gitattributes) |
| R11 | Des agents `relecteur-de-promesses` et `chasseur-de-jumeaux` ; `auditeur-ui` chez Rando-generator, qui mesure ce qui est peint. | [agents de Rando-generator](https://github.com/Opaland/Rando-generator/tree/main/.claude/agents) |
| R12 | Les agents recopiés pour Copilot (`.github/agents/`) et Gemini (`.gemini/`), alors qu'`AGENTS.md` s'adresse aux trois. | [.github/agents](https://github.com/Opaland/Tdf-generator/tree/main/.github/agents) |

Non repris, parce que sans objet ici : workflows qui appellent Claude avec
une clé (pas de clé dans ce dépôt), images Docker, tests visuels par
captures, `CODEOWNERS`.

## 5. Ce que ça change pour l'application

Dans l'ordre où le traiter. Chaque ligne devient une issue, ou rejoint une
issue de la revue globale (`docs/revues/revue-globale-26-12.md`).

| Rang | Ce qui change | Constats | Gravité |
| --- | --- | --- | --- |
| 1 | **Le micro doit redémarrer sur iPhone.** Traiter l'état `interrupted`, vérifier que le contexte avance, et savoir repartir d'un contexte neuf ; le tout derrière un carnet de bord lisible. | S6 à S13, G3, G7 | bloquant |
| 2 | **Dire au parent ce que l'iPhone fait.** L'application installée redemande le micro à chaque lancement ; le son baisse quand le micro est ouvert ; le mode silencieux coupe les exemples. Trois phrases dans l'aide, au bon endroit. | S1, S15, S16, E18 | gênant |
| 3 | **Grosse corde de Mi : l'octave.** Plafonner le repli du détecteur, contrôler l'octave dans le spectre, essayer 8192 échantillons et un passe-haut. Idées reprises de `fgnass/tuner` (MIT), chacune avec un test de synthèse. À confirmer sur la vraie guitare. | G1, G2, G6, G13, G14, E24 | gênant |
| 4 | **Accorder par en dessous.** Quand la corde est trop haute, faire redescendre sous la note puis remonter ; rappeler les petits mouvements. | E23 | gênant |
| 5 | **Cordes neuves : « une à deux semaines »**, pas « plusieurs jours » ; accorder avant chaque séance. | E25, E19 | détail |
| 6 | **Un second repère que la couleur.** Un garçon sur douze confond des couleurs que nous utilisons par paires (rouge-vert, bleu-violet). Vérifier que chaque note porte aussi une forme, une position ou un signe, et le tenir par un test. | E8, E9, E6, G18 | gênant |
| 7 | **Dire aux parents que les couleurs sont un départ.** Un conseil dans le coin des parents : retirer des gommettes peu à peu, jouer d'oreille ; et chanter avant de jouer. | E4, E5, E10 à E12 | détail |
| 8 | **Ne pas promettre trop à la guitare.** Les sources situent le début à 5 ans, et la force de la main gauche plus tard encore : garder cordes à vide et trois cordes fines au centre, présenter tout doigt posé comme un essai. | E14, E16, E21, G19 | détail |
| 9 | **Les données de l'enfant survivent-elles ?** Dans Safari non installé, sept jours sans visite effacent étoiles et séances ; l'installation les protège. Le dire à l'endroit où l'on propose d'installer. | S4, S5 | détail |
| 10 | **Outillage repris des dépôts cousins** : crochets de porte et de `dist/` à jour, état du déploiement au démarrage, rapport WebKit publié, sonde hebdomadaire de la page, gabarits d'issue, `.gitattributes`. | R1 à R4, R6, R8 à R10 | détail |
| 11 | **Tests de mutation du cœur** (`src/core/`), à la demande : c'est là que vivent les fréquences et les seuils. | R7 | détail |

**Écarté, et pourquoi.** `AudioWorklet` et WebAssembly : aucun dépôt lu ne
montre qu'ils règlent un problème que nous avons (G15). Détection par
réseau de neurones : lourde et cassée sur iPhone (G16). Changer nos couleurs
pour le code Boomwhackers : l'écart ne porte que sur des nuances de Sol, La
et Si (E1, E2), les gommettes sont peut-être déjà collées, et aucune
convention n'est universelle (E3) — c'est une décision de Cédric, pas un
lot. Morceaux verrouillés tant qu'on n'a pas réussi : c'est ce qu'on
reproche à Loog (E22).

**Ce que l'étude ne remplace pas.** Rien ici ne dit si le micro d'un iPhone
entend la grosse corde de Mi d'une guitare 1/4, ni combien dure une vraie
séance : ces deux essais restent à faire en famille (`docs/LOTS.md`).
