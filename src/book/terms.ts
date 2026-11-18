export type TermKind = 'prefix' | 'suffix' | 'root' | 'combining form' | 'word'
  | 'Roman numeral' | 'Greek cardinal' | 'Greek ordinal' | 'Counting adverb'
  | 'Latin cardinal' | 'Latin ordinal' | 'medical abbreviation';
export type TermLanguage = 'G' | 'L' | 'ML';
export type TermGender = 'm' | 'f' | 'n';
/** Extra Kind-filter groups a card belongs to beyond its own kind. */
export type TermFilter = 'metals' | 'science-roots';

export interface TermEntry {
  term: string;
  meaning: string;
  kind: TermKind;
  /** Dictionary-style etymology, e.g. "Gr. soma, somatos, body" or "L. corpus, corporis, body". */
  origin?: string;
  examples?: string[];
  /** Other attested spellings of the same element (e.g. SOM / SOMAT / SOMAT/O). */
  forms?: string[];
  /** `quiz` cards came from a quiz answer key; `reference` from the curated word-element dictionary;
   *  `book` from the book's own vocabulary tables. */
  source: 'quiz' | 'book' | 'reference';
  chapter?: number;
  /** Every test (1-7) the card is studied for. */
  tests?: number[];
  /** G = Greek, L = Latin, ML = Modern/Medieval Latin coinage. */
  language?: TermLanguage;
  /** Noun grammar — the testable bits for Latin/Greek nouns. */
  gender?: TermGender;
  declension?: number;
  genitive?: string;
  /** Nominative plural. */
  plural?: string;
  /** The counterpart in the other classical language, e.g. "Gr. soma (SOMAT/O)". */
  equivalent?: string;
  /** Other terms built on the same root. */
  related?: string[];
  filters?: TermFilter[];
  /** Book scan holding the card's table row: `book-pages/<chunk>_<page>.webp`. */
  chunk?: number;
  page?: number;
}

/**
 * Every Flashcards-page and flashcard-game card, hard-coded in src/data/flashcards.json. Nothing is
 * derived from quiz prompts at runtime; `node scripts/check-flashcards.mjs` guards the set. A card's
 * id is `termCardId(term, meaning)`, so editing a term or meaning orphans its saved progress.
 */
export let FLASHCARDS: TermEntry[] = [];

let flashcardsLoad: Promise<TermEntry[]> | undefined;
/** Fetches the flashcard set (once) into `FLASHCARDS`. Await it before reading the set; routes that never show cards never pay for it. */
export function loadFlashcards(): Promise<TermEntry[]> {
  flashcardsLoad ??= import('../data/flashcards.json').then((m) => (FLASHCARDS = m.default as TermEntry[]));
  flashcardsLoad.catch(() => { flashcardsLoad = undefined; });
  return flashcardsLoad;
}

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * What the games show as a card's definition. It must not give the answer away: a prescription
 * abbreviation's Latin expansion spells the abbreviation ("Per vaginam — Through the vagina" for PV), so
 * the games show only the English; a word card's own term is blanked out of its gloss ("Bursa" =
 * "___ (anatomical), bag, pouch"). The card id and the flashcard back keep the full stored meaning.
 */
export function gameDefinition(t: Pick<TermEntry, 'term' | 'meaning' | 'kind'>): string {
  if (t.kind === 'medical abbreviation' && t.meaning.includes(' — ')) return t.meaning.split(' — ').slice(1).join(' — ').trim();
  if (t.kind !== 'word') return t.meaning;
  const masked = t.meaning.replace(new RegExp(`(?<![\\p{L}])${escapeRegExp(t.term.trim())}(?![\\p{L}])`, 'giu'), '___');
  return /[\p{L}]/u.test(masked.replace(/___/g, '')) ? masked : t.meaning;
}
