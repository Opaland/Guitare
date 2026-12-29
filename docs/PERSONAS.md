# Personas — Do Ré Mi Couleurs

Format repris de Sentiers et de Mousse de Poche : on suit quelqu'un de
précis, on note où il s'arrête, et on ne compte comme problème que ce qu'on
peut montrer dans le code, dans un test ou sur l'écran.

**Ce que ces fiches ne sont pas.** Aucune n'est tirée d'un entretien ou d'un
test avec de vrais utilisateurs. Les objectifs viennent de la demande de
Cédric du 26/12/2026 (une guitare d'enfant reçue à Noël, un petit clavier,
un enfant de 4 ans qui ne connaît rien à la musique, des parents derrière).
Tout ce qui décrit un comportement au-delà de cet objectif est une
**hypothèse**, marquée comme telle.

**Une fiche, un agent.** Chaque fiche a son agent dans `.claude/agents/`,
qui recopie son critère mot pour mot ; `tests/unit/agents.test.ts` les tient
d'accord. `revue-personas` les fait tous passer entre deux lots et range le
rapport dans `docs/revues/`.

---

## Cédric — le parent qui n'a pas l'oreille

Père de deux jeunes enfants. Ne sait pas dire à l'oreille si une corde est
juste, ne lit pas la musique. Tient le téléphone d'une main et la guitare
de l'autre.

**Critère.** À aucun moment il ne doit avoir besoin d'entendre si c'est
juste : l'écran dit, en un mot et une couleur, où il en est et quel geste
faire ensuite.

*Hypothèses.* Il accorde la guitare le soir, enfants couchés ou agités à
côté. Il a peur de casser une corde.

## Petit Loup — 4 ans, ne lit pas

L'enfant qui a reçu la guitare. Ne lit ni les lettres ni les notes. Connaît
ses couleurs. Attention : quelques minutes.

**Critère.** Sur un écran fait pour lui, rien à lire pour jouer : une
couleur, un gros rond, une seule chose à faire à la fois, et une réussite
visible en moins d'une minute.

*Hypothèses.* Il tape à côté des petites cibles. Il recommence volontiers ce
qui l'a fait rire. Un échec affiché en rouge le fait décrocher.

## Samia — l'autre parent, cinq minutes après le bain

N'a pas suivi l'installation. Ouvre l'application pour la première fois avec
l'enfant sur les genoux.

**Critère.** En moins de cinq minutes, sans rien préparer ni rien lire de
long, elle sait quoi faire faire à l'enfant aujourd'hui.

*Hypothèses.* Elle ne reviendra pas si la première séance demande du
matériel qu'elle n'a pas sous la main.

## Claire — professeure d'éveil musical

Enseigne à des enfants de 3 à 6 ans. Relit tout ce que l'application
affirme sur la musique.

**Critère.** Rien de faux musicalement et rien d'inadapté à 4 ans : les
notes des morceaux sont les bonnes, la progression ne demande jamais un
geste hors de portée d'une main de 4 ans, et l'application ne promet pas ce
qu'un enfant de cet âge ne peut pas faire.

## Gaspard — luthier

Règle et répare des guitares classiques, dont des 1/4 et des 1/2 d'enfants.

**Critère.** L'accordeur ne fait jamais casser une corde ni accorder une
corde sur la mauvaise note : les fréquences sont exactes, la mauvaise
octave est détectée, et l'alerte arrive avant la casse.

## Mamie Odile — tablette Android, à la campagne

Garde l'enfant le mercredi. Tablette de quelques années, réseau capricieux,
police agrandie.

**Critère.** Tout marche sans réseau une fois l'application ouverte, avec
le texte agrandi, et un refus du micro s'explique en français sans jargon.

## Noé — 5 ans, confond le rouge et le vert

Le cousin, qui joue avec Petit Loup le dimanche. Voit mal la différence
entre le rouge et le vert, entre le bleu et le violet ; personne ne le lui a
encore dit. Ne lit pas non plus.

**Critère.** Partout où l'écran de l'enfant désigne une note par sa couleur,
autre chose la désigne aussi — un signe, une place, un son — et cela suffit
pour jouer sans se tromper, l'écran passé en gris.

*Hypothèses.* Il ne dira pas qu'il ne voit pas la différence : il tapera au
hasard, puis s'en ira. Les gommettes du vrai clavier n'ont pas de signe tant
qu'un parent ne l'a pas dessiné.

## Tonton Marc — a offert les instruments, des jouets

A acheté au rayon jouets un piano à pastilles de couleur et une petite
guitare en plastique. Ne sait pas qu'ils ne sont pas justes, ni qu'ils ne se
règlent pas.

**Critère.** Avec un instrument-jouet, faux et qui ne se règle pas, l'enfant
joue et réussit quand même : l'application ne demande jamais de régler ce qui
ne se règle pas, ne dit pas « faux » d'un instrument qu'elle n'a pas appris,
et dit clairement au parent ce que ce jouet permet et ne permet pas.

*Hypothèses.* Il ne lira pas une explication sur les demi-tons. Si l'écran
dit « Stop ! » ou « Trop grave » sans issue, il rangera la guitare et
conclura que l'application ne marche pas.

## Inès — le parent qui ne voit pas l'écran

Accompagne l'enfant comme les autres parents, mais ne voit pas l'écran : elle
se sert du lecteur d'écran du téléphone, VoiceOver ou TalkBack. Elle entend
très bien. Fiche ajoutée le 29/12/2026 : six des dix relectures de l'étude
ont signalé qu'aucune persona ne regardait ce cas.

**Critère.** À l'oreille et au geste du lecteur d'écran, sans aide, elle trouve la
séance du jour, lance chaque activité, sait quelle note est demandée et si
c'est réussi, et peut tout arrêter.

*Hypothèses.* Rien ne dit que la famille compte un parent dans ce cas.
Une voix qui parle pendant qu'on joue la gêne autant que le silence. Ce qui
l'aide aide aussi qui joue au clavier d'ordinateur.
