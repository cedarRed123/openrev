import chapterIndex from 'virtual:chapter-index';
import type { ChapterQuiz } from './types';

export const HISTORY_QUIZ_IDS = new Set([0, 5.8, 7.8, 9.8, 11.8, 14.8, 15.8]);

/**
 * True for a unit of a course other than Med Terms (100+). Those live in the 100+ block so
 * the medical-terminology book keeps 0–99, and they never feed the flashcards or flashcard games.
 */
export function isCourseChapter(chapter: number): boolean {
  return chapter >= 100;
}

/** What Home, the shell and search need about a chapter; built from the chapter JSON at build time (vite.config.ts). */
export interface ChapterMeta {
  chapter: number;
  file: string;
  sourceFile: string;
  title: string;
  label?: string;
  total: number;
  sections: { id: string; title: string; count: number }[];
}

/** Every chapter's index row, sorted by number. The questions load on demand: `loadChapter(s)`. */
export const chapters: ChapterMeta[] = chapterIndex;

/** The chapters Daily review and the home Today card cover: every one but the history quizzes. */
export const reviewChapters: ChapterMeta[] = chapters.filter((c) => !HISTORY_QUIZ_IDS.has(c.chapter));

const loaders = import.meta.glob('./data/chapter*.json', { import: 'default' }) as Record<string, () => Promise<ChapterQuiz>>;
const loaded = new Map<number, ChapterQuiz>();
const pending = new Map<number, Promise<ChapterQuiz>>();

/** Fetches one chapter's full JSON (once; failures retry). */
export function loadChapter(num: number): Promise<ChapterQuiz | undefined> {
  const meta = chapters.find((c) => c.chapter === num);
  if (!meta) return Promise.resolve(undefined);
  let p = pending.get(num);
  if (!p) {
    p = loaders[`./data/${meta.file}`]!().then((c) => { loaded.set(num, c); return c; });
    p.catch(() => pending.delete(num));
    pending.set(num, p);
  }
  return p;
}

export const loadChapters = (nums: number[]): Promise<ChapterQuiz[]> =>
  Promise.all(nums.map(loadChapter)).then((all) => all.filter((c): c is ChapterQuiz => !!c));

export const loadAllChapters = (): Promise<ChapterQuiz[]> => loadChapters(chapters.map((c) => c.chapter));

/** Full JSON of just the review chapters that have saved cards (ids start `<chapter>__`); the rest cannot add a due question. */
export function loadReviewChapters(cards: Record<string, unknown>): Promise<ChapterQuiz[]> {
  const seen = new Set(Object.keys(cards).map((id) => Number(id.split('__')[0])));
  return loadChapters(reviewChapters.map((c) => c.chapter).filter((n) => seen.has(n)));
}

/** Chapters fetched so far, for code that scans whatever is already in memory. */
export const loadedChapters = (): ChapterQuiz[] => [...loaded.values()];

/** Reader-facing heading for a chapter, e.g. `Chapter 5` or `Unit 3`. */
export function chapterLabel(chapter: { chapter: number; label?: string } | undefined, fallbackNumber?: number): string {
  if (chapter?.label) return chapter.label;
  return `Chapter ${chapter?.chapter ?? fallbackNumber}`;
}

/** A chapter already fetched (see `loadChapter`), else undefined. */
export function chapterByNumber(num: number): ChapterQuiz | undefined {
  return loaded.get(num);
}

export function totalQuestions(chapter: ChapterMeta | ChapterQuiz): number {
  return 'total' in chapter ? chapter.total : chapter.sections.reduce((sum, s) => sum + s.questions.length, 0);
}

export function questionKey(sectionId: string, number: number): string {
  return `${sectionId}__${number}`;
}
