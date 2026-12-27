# Revue du lot 21 — Et après les huit séances ? (0.19.0)

Le programme s'arrêtait au huitième jour. Une séance du jour est désormais
composée sans fin : un air connu, une ligne nouvelle, un jeu.

Relu par les personas sur une simulation de 42 jours et à l'écran (360 × 640
et 390 × 844), micro simulé, aucun vrai appareil.

## Corrigé dans le lot

| Persona | Gravité | Trouvaille | Correction, et le test qui la tient |
|---|---|---|---|
| Claire | **bloquant** | La famille qui suit la consigne (« une seule ligne ») rejouait la ligne 1 sans fin : le morceau neuf ne changeait qu'à son étoile, qui demande le morceau entier. | La ligne jouée est retenue, la suivante vient à la séance d'après ; toutes les lignes vues, le morceau est su. Les lignes répétées ne s'apprennent qu'une fois. `ensuite.test.ts` rejoue 40 jours. |
| Samia, Cédric, Petit Loup | gênant | Rien, à l'écran, ne disait « une seule ligne » : ni arrêt, ni fête, ni retour visible, et la ligne était perdue en sortant. | L'écran ne joue et ne fête que cette ligne ; « Revenir à la séance » est sous « Bravo ! », et la flèche y ramène. `ensuite.spec.ts`. |
| Claire | gênant | « Écoutez-la d'abord » jouait tout le morceau (jusqu'à 32 s). | « Écouter » ne joue que la ligne. Même parcours (la partition n'a que cette ligne). |
| Claire | gênant | L'air « connu » pouvait compter 60 notes. | 32 notes au plus. `ensuite.test.ts`. |
| Claire | détail | Le conseil sur les gommettes se contredisait. | Réécrit. |

Trouvé par un test avant la revue : la séance d'après se composait aussi pour
une famille à sa première séance. Elle ne l'est plus qu'une fois les huit faites.

## Relecture adverse, et tests éprouvés

Aucun bloquant. Seize mutations jouées, six survivantes : chacune a maintenant
un test qui la vise (`ensuite.test.ts`, `ensuite.spec.ts`).

| Gravité | Trouvaille | Correction |
|---|---|---|
| gênant | « C'est fait pour aujourd'hui » touché trop tôt perdait la séance d'après jusqu'au lendemain. | « Touché trop tôt ? Annuler », pour toutes les séances. |
| gênant | Le journal promettait que tout morceau vu rejoint les airs connus : faux pour les trois plus longs. | La phrase dit « les plus courts ». |
| détail | Une « ligne nouvelle » d'une seule note (fin d'« Au clair de la lune »). | Elle ne compte plus comme une ligne à apprendre. |
| détail | Le conseil du parent parlait de lignes absentes de l'écran. | Il ne s'affiche qu'avec le morceau entier. |

## Repris du lot 20 (relecture adverse rendue après sa vérification)

| Gravité | Trouvaille | Correction |
|---|---|---|
| gênant | Une séance quittée par l'accueil supprimait « Le suivant » jusqu'à la fin de la visite. | L'accueil referme la séance. |
| gênant | Piano, 360 × 640 : la touche entendue passait sous l'écran quand elle était fausse. | Quoi faire se lit sous le clavier, qui ne bouge plus. |
| gênant | « C'est noté, à demain ! » gardait des guillemets sécables. | Insécables. |
| gênant | Trois promesses sans test : conseils des morceaux, « Trop bas », toutes les versions du journal. | Testées. |

## Laissé, et pourquoi

- Séance 8, deux morceaux au choix : entre les deux, on repasse par la séance.
- Retour du navigateur après « Revenir à la séance » : « Le suivant » réapparaît.
- 320 px et texte à 200 %, journal déplié : quatre guillemets encore coupés.

- Une séance à cheval sur minuit change d'étapes au retour : à 4 ans, on dort.

- Une ligne jamais jouée est reproposée jusqu'à ce qu'elle le soit : elle a
  huit notes au plus et l'écran attend chaque note, sans échec possible.
- Une ligne apprise n'est pas enchaînée aux précédentes : l'enfant retrouve le
  morceau entier quand il devient un « air connu » (32 notes au plus) ; les trois
  plus longs restent dans « Jouer un morceau ». À revoir après l'essai en famille.
- Que l'intérêt tienne un mois, seul un enfant le dira (issue 43).
