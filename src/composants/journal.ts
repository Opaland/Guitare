import journalBrut from '../../CHANGELOG.md?raw'
import { lireJournal } from '../core/journal'

/** Le journal de CHANGELOG.md, lu une fois : le coin des parents et l'étiquette de version. */
export const JOURNAL = lireJournal(journalBrut)
