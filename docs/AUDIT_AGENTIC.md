# Audit « agentic » et distribution PWA — 28/12/2026

## L'outillage des agents

| Constat | Preuve | Suite |
| --- | --- | --- |
| Onze agents (huit personas, trois relecteurs), aucune compétence, aucun crochet, aucun réglage | `.claude/` | quatre compétences, deux crochets |
| L'ordre des opérations d'un lot ne vivait que dans le texte d'une tâche programmée, hors du dépôt | tâche quotidienne de la session maître | compétence `livrer-un-lot` |
| Les personas se disaient lancées « depuis revue-personas », qui n'a pas l'outil pour lancer un agent : elle les joue toutes elle-même | `.claude/agents/revue-personas.md`, champ `tools` | compétence `revue-lot`, lancée par la session principale ; descriptions corrigées |
| « Pas de push forcé, rien sur main » n'était qu'une consigne écrite | `AGENTS.md`, issue 41 | crochet `garde.mjs`, testé |
| Les relecteurs « ne modifient rien » : vrai par consigne seulement, `Bash` leur reste | en-têtes des agents | noté ; les priver de `Bash` leur ôterait les tests |

Le crochet protège des étourderies, pas d'un contournement voulu (un alias ou
un script passent). Les permissions déclarées de l'issue 41 restent à décider :
une liste d'autorisations élargit ce que les agents font sans demander.

### Pas d'IA dans l'application

Une clé Anthropic a été évoquée. L'application est un site statique public
(GitHub Pages) : toute clé placée dedans serait lisible par n'importe qui, et
`AGENTS.md` promet « pas de serveur, pas de compte, pas de clé ». Aucune clé
n'est dans le dépôt. Une fonction d'IA dans l'application demanderait un
serveur ; c'est un autre projet, à décider.

## La distribution PWA

Page publiée relue le 28/12 (`scripts/verifier-pwa.mjs`) : page, manifeste,
icônes et les 45 fichiers gardés hors ligne répondent.

| Constat | Suite |
| --- | --- |
| Une nouvelle version prenait la main sans rien dire : la page ouverte gardait l'ancien code | bandeau « Il y a du nouveau » avec « Recharger », à l'accueil et au coin des parents |
| Une application installée, reprise sans être relancée, ne demandait rien de neuf | nouvelle demande au retour au premier plan, au retour du réseau et toutes les heures |
| Manifeste sans `id` | `id` posé, égal à l'identité actuelle (`/Guitare/`) |
| La sonde ne regardait que la page, le manifeste et `sw.js` | elle vérifie aussi les icônes et chaque fichier du préchargement |

Laissé tel quel : le service worker prend la main tout de suite (attendre le
clic laisserait l'ancienne version à qui ne clique pas) ; pas de captures dans
le manifeste (fenêtre d'installation Android plus riche, à faire avec de vrais
écrans) ; environ 730 Ko de sons dans le préchargement (`docs/LOTS.md`).

**Non vérifié :** rien n'a été essayé sur un vrai iPhone ni une vraie
tablette. Le bandeau n'apparaîtra qu'à partir de la version **suivant** celle
qui le livre : l'ancien code ne le connaît pas.
