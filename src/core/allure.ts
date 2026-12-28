/**
 * Les couleurs des dessins de guitare : celles du jouet de la famille (bois clair, manche bleu,
 * tête vert menthe, chevalet noir, cordes brillantes), un peu foncées là où il faut pour se lire.
 * Les couleurs des NOTES restent dans `notes.ts`.
 */
export const ALLURE = {
  bois: '#f2d9b0',
  manche: '#2f6294',
  frette: '#6d9ac4',
  corde: '#eef1f5',
  tete: '#a9dcc0',
  chevalet: '#221f28',
  sillet: '#fbf7ee',
  /** Le tour des ronds de note posés sur le manche. */
  anneau: '#ffffff',
  /** La corde à jouer qui fait signe. */
  rappel: '#ffd94a',
  encre: '#2b2140',
} as const
