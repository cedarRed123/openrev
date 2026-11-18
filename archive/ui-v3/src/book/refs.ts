import type { ChapterQuiz, QuizSection, SourceDoc } from '../types';

/**
 * Where a question sends you in the textbook.
 *
 * The quiz data is derived straight from the book: every chapter file records the
 * review it came from (`frev_Chapter_N.pdf`), and each section id/title is the
 * book's own heading for that topic. That gives a reliable chapter + section
 * pointer. The exact-paragraph link (page number, preview quote) comes separately
 * from `book/store.ts`'s `loadChapterMatches`, built from the OCR'd book index —
 * this file only ever supplies the generic chapter/section-level fallback.
 */
export interface BookRef {
  chapter: number;
  chapterTitle?: string;
  section: string;
  page?: number;
  /**
   * Set for courses whose sources are ordinary documents rather than the
   * scanned book. When present the feedback block lists these files instead of
   * a book chapter/page citation.
   */
  sources?: SourceDoc[];
  /** Reader-facing unit heading, e.g. `Unit 4`, used in place of `Chapter N`. */
  unitLabel?: string;
}

/** Book chapter titles, confirmed by manually reading each chapter's own heading. */
const CHAPTER_TITLES: Record<number, string> = {
  1: 'The Historical Origins of Greek and Latin in Medical Terminology',
  2: 'Greek and Latin Word Elements in Medical Terminology',
  3: 'Anatomical Terminology',
  4: 'Diagnostic and Therapeutic Terminology',
  5: 'Chemical and Pharmacological Terminology',
  6: 'Integumentary System',
};

/** Reads the book chapter out of the quiz's `sourceFile` (`frev_Chapter_5.pdf` → 5). */
export function bookChapterFor(quiz: ChapterQuiz): number {
  const match = /chapter[_\s-]*(\d+)/i.exec(quiz.sourceFile ?? '');
  return match ? Number(match[1]) : quiz.chapter;
}

/** Collapses the repeated-heading style used by some sections into one label. */
function sectionHeading(section: QuizSection): string {
  return section.title.replace(/\s+/g, ' ').trim();
}

export function bookRefFor(quiz: ChapterQuiz, section: QuizSection): BookRef {
  // Mixed-review quizzes can include explicitly labeled sections from more than
  // one book chapter. Prefer that section label over the quiz-wide source list.
  const sectionChapter = /\bchapter\s+(\d+)/i.exec(section.title);
  const chapter = sectionChapter ? Number(sectionChapter[1]) : bookChapterFor(quiz);
  const title = CHAPTER_TITLES[chapter];
  return {
    chapter,
    section: sectionHeading(section),
    ...(title ? { chapterTitle: title } : {}),
    ...(section.sources?.length ? { sources: section.sources } : {}),
    ...(quiz.label ? { unitLabel: quiz.label } : {}),
  };
}

/** One-line citation, e.g. `Chapter 5 · PHARMACEUTICAL LATIN` or `Unit 4 · Rink on task presentation`. */
export function formatBookRef(ref: BookRef): string {
  const unit = ref.unitLabel
    ? ref.unitLabel
    : ref.chapterTitle
      ? `Chapter ${ref.chapter}: ${ref.chapterTitle}`
      : `Chapter ${ref.chapter}`;
  const page = ref.page ? ` · p. ${ref.page}` : '';
  return `${unit} · ${ref.section}${page}`;
}
