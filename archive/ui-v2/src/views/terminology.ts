import terminology from '../data/terminology.json';
import { loadBookQuestions, renderBookReadings, type BookChapter } from './history';

/**
 * Every chapter page the History readings leave out, grouped by book section;
 * scripts/sync-book-pages.mjs fails the build if the two views stop covering the chapters exactly.
 * JSON cannot type the question tuples, hence the cast.
 * Drawing is shared with History (history.ts and history.css): same readings layout, different book.
 */
const TERMINOLOGY_BOOK = terminology as unknown as Record<number, BookChapter>;

export async function renderTerminology(root: HTMLElement, requestedChapter: number): Promise<void> {
  await loadBookQuestions(TERMINOLOGY_BOOK);
  renderBookReadings(root, TERMINOLOGY_BOOK, requestedChapter, {
    route: '#/terminology/',
    eyebrow: 'Terminology pages',
    intro: 'Every page of this book chapter outside the History readings: word elements, anatomical Latin, loan words, figures, and review exercises. Read the guide, then answer questions matched to those pages. Answers remain hidden until you reveal them.',
    navLabel: 'Book terminology chapters',
  });
}
