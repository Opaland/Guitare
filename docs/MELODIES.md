# D'où viennent les mélodies

Aucune mélodie n'est écrite de mémoire (règle 1). Chacune est recopiée d'une partition
trouvée en ligne, dans sa tonalité, dans `tests/unit/melodies.test.ts` ; le test transpose et compare
chaque note et chaque durée. Il prouve que l'application suit cette copie ; la copie elle-même a
été relue sur la source, à la main.

| Morceau | Source, consultée le 27/12/2026 | Tonalité de la source |
| --- | --- | --- |
| Ode à la joie (Beethoven, 1824) | [Wikipédia, « Ode to Joy »](https://en.wikipedia.org/wiki/Ode_to_Joy) et [« Ode à la joie »](https://fr.wikipedia.org/wiki/Ode_%C3%A0_la_joie) : première et dernière phrases | Sol majeur |
| Vive le vent (James Pierpont, 1857) | [Fichier ABC d'un cours, université de Calgary](https://pages.cpsc.ucalgary.ca/~bdstephe/217_F26/jingle_bells_with_lyrics.abc) : le refrain d'aujourd'hui, qui n'est pas celui de 1857. **Une seule source.** | Do majeur |
| À la claire fontaine | [Wikipédia, « À la claire fontaine »](https://fr.wikipedia.org/wiki/%C3%80_la_claire_fontaine) | Fa majeur |
| J'ai du bon tabac | [Weckerlin, *Chansons et rondes enfantines*, Garnier, 1870, sur Wikisource](https://fr.wikisource.org/wiki/Chansons_et_rondes_enfantines/J%E2%80%99ai_du_bon_tabac) | Sol majeur |
| Au clair de la lune (première phrase) | [Wikipédia, « Au clair de la lune »](https://fr.wikipedia.org/wiki/Au_clair_de_la_lune) | Do majeur |
| Ah ! vous dirai-je, maman (première phrase) | [Wikipédia, « Ah ! vous dirai-je, maman »](https://fr.wikipedia.org/wiki/Ah_!_vous_dirai-je,_maman) | Do majeur |
| Frère Jacques | [Wikipédia (anglais), « Frère Jacques »](https://en.wikipedia.org/wiki/Fr%C3%A8re_Jacques), croches égales ; la version française pointe « Sonnez les matines » | Fa majeur |
| Je descends l'escalier | [Wikipédia (anglais), « Hot Cross Buns »](https://en.wikipedia.org/wiki/Hot_Cross_Buns_(song)), variante | Sol majeur |

« Coucou ! » et les trois morceaux de guitare sont des jeux écrits pour l'application.

## Les paroles

Du domaine public, recopiées le 27/12/2026 des pages ci-dessous (jamais de mémoire). Une syllabe par
note : `paroles.test.ts` compte les syllabes et compare les mots à cette copie.

| Chanson | Source des mots |
| --- | --- |
| Au clair de la lune (deux premiers vers) | [Weckerlin, *Chansons et rondes enfantines*, 1870, sur Wikisource](https://fr.wikisource.org/wiki/Chansons_et_rondes_enfantines/Au_clair_de_la_lune), syllabes sous la partition |
| Ah ! vous dirai-je, maman (deux premiers vers) | [Wikipédia, « Ah ! vous dirai-je, maman »](https://fr.wikipedia.org/wiki/Ah_!_vous_dirai-je,_maman) |
| Frère Jacques | [Wikipédia, « Frère Jacques (chanson) »](https://fr.wikipedia.org/wiki/Fr%C3%A8re_Jacques_(chanson)), syllabes sous la partition |
| À la claire fontaine (premier couplet et refrain) | [Wikipédia, « À la claire fontaine »](https://fr.wikipedia.org/wiki/%C3%80_la_claire_fontaine), syllabes sous la partition |
| J'ai du bon tabac (premier couplet) | [Wikipédia, « J'ai du bon tabac »](https://fr.wikipedia.org/wiki/J%27ai_du_bon_tabac) |

« Coucou ! » est un jeu de l'application, ses mots aussi. L'« Ode à la joie » reste sans paroles : son
texte est en allemand. « Vive le vent » : seule la mélodie est reprise, les paroles françaises ne sont
pas libres de droits, l'application ne les cite pas.

Écartées, faute de tenir sur les six touches (du Do au La) : Sur le pont d'Avignon, Il était un
petit navire.
