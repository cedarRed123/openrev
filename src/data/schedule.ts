/**
 * The course's tentative reading schedule, transcribed from the syllabus handout
 * ("Tentative Reading Schedule", updated 8/19/26).
 *
 * This is what turns a flat pile of chapters into a study plan: every quiz chapter
 * belongs to the test that covers it or the untested group, and each assigned book chapter carries the page range
 * that was actually assigned. Dates are 2026.
 */

export interface ReadingSession {
  /** ISO date of the class meeting. */
  date: string;
  /** Book chapter number, or null for a note-only entry (holidays, test days). */
  bookChapter: number | null;
  label: string;
  pages?: [number, number];
  /** A "start memorizing…" instruction attached to that day. */
  memorize?: string;
}

export interface TestUnit {
  /** Test number, 1-7. */
  test: number;
  module: number;
  /** ISO date the test is given. */
  date: string;
  /** Book chapters the test covers. */
  bookChapters: number[];
  /** Quiz chapters filed under this test, in study order. */
  quizChapters: number[];
  readings: ReadingSession[];
}

export const SCHEDULE: TestUnit[] = [
  {
    test: 1,
    module: 1,
    date: '2026-09-11',
    bookChapters: [1, 2, 3],
    quizChapters: [0, 0.1, 0.6, 0.7, 0.3, 0.5, 1, 1.75, 2, 2.75, 3, 3.75],
    readings: [
      { date: '2026-08-24', bookChapter: 1, label: 'To the Student (xi–xiii) · Ch. 1 The Historical Origins of Greek and Latin in Medical Terminology', pages: [3, 12] },
      {
        date: '2026-08-26',
        bookChapter: 2,
        label: 'Ch. 2 Greek and Latin Word Elements in Medical Terminology',
        pages: [13, 21],
        memorize: 'Start memorizing the vocabulary in the tables on pp. 32–39',
      },
      { date: '2026-08-28', bookChapter: 2, label: 'Ch. 2 Greek and Latin Word Elements in Medical Terminology', pages: [22, 28] },
      { date: '2026-08-31', bookChapter: 2, label: 'Ch. 2 Greek and Latin Word Elements in Medical Terminology', pages: [28, 32] },
      {
        date: '2026-09-02',
        bookChapter: 3,
        label: 'Ch. 3 Anatomical Terminology',
        pages: [40, 49],
        memorize:
          'Start memorizing Latin Nouns for General Parts of the Body (pp. 49–56), Greek Anatomical Nouns (pp. 58–62), Latin Adjectives for Positions and Planes of the Body (pp. 67–69)',
      },
      { date: '2026-09-03', bookChapter: 3, label: 'Ch. 3 Anatomical Terminology', pages: [49, 62] },
      { date: '2026-09-07', bookChapter: null, label: 'Labor Day — no class' },
      { date: '2026-09-09', bookChapter: 3, label: 'Ch. 3 Anatomical Terminology', pages: [62, 69] },
    ],
  },
  {
    test: 2,
    module: 2,
    date: '2026-09-25',
    bookChapters: [4, 5],
    quizChapters: [4, 4.75, 5, 5.75, 0.2, 5.7, 5.8, 5.9, 5.95],
    readings: [
      { date: '2026-09-14', bookChapter: 4, label: 'Ch. 4 Diagnostic and Therapeutic Terminology', pages: [70, 95] },
      { date: '2026-09-16', bookChapter: 4, label: 'Ch. 4 Diagnostic and Therapeutic Terminology', pages: [95, 97] },
      { date: '2026-09-18', bookChapter: 5, label: 'Ch. 5 Chemical and Pharmacological Terminology', pages: [98, 105] },
      { date: '2026-09-21', bookChapter: 5, label: 'Ch. 5 Chemical and Pharmacological Terminology', pages: [106, 118] },
      { date: '2026-09-23', bookChapter: 5, label: 'Ch. 5 Chemical and Pharmacological Terminology', pages: [118, 124] },
    ],
  },
  {
    test: 3,
    module: 3,
    date: '2026-10-09',
    bookChapters: [6, 7],
    quizChapters: [6, 6.1, 6.2, 6.75, 7, 7.1, 7.75, 7.8, 7.9, 7.95],
    readings: [
      { date: '2026-09-28', bookChapter: 6, label: 'Ch. 6 Integumentary System', pages: [127, 135] },
      { date: '2026-09-30', bookChapter: 6, label: 'Ch. 6 Integumentary System', pages: [135, 153] },
      { date: '2026-10-02', bookChapter: 7, label: 'Ch. 7 Musculoskeletal System', pages: [154, 173] },
      { date: '2026-10-05', bookChapter: 7, label: 'Ch. 7 Musculoskeletal System', pages: [174, 184] },
      { date: '2026-10-07', bookChapter: 7, label: 'Ch. 7 Musculoskeletal System', pages: [184, 196] },
    ],
  },
  {
    test: 4,
    module: 4,
    date: '2026-10-23',
    bookChapters: [8, 9],
    quizChapters: [8, 8.75, 9, 9.75, 9.8, 9.9, 9.95],
    readings: [
      { date: '2026-10-12', bookChapter: 8, label: 'Ch. 8 Cardiovascular, Blood, Lymph', pages: [197, 209] },
      { date: '2026-10-14', bookChapter: 8, label: 'Ch. 8 Cardiovascular, Blood, Lymph', pages: [209, 218] },
      { date: '2026-10-16', bookChapter: 8, label: 'Ch. 8 Cardiovascular, Blood, Lymph', pages: [219, 235] },
      { date: '2026-10-19', bookChapter: 9, label: 'Ch. 9 Respiratory System', pages: [236, 248] },
      { date: '2026-10-21', bookChapter: 9, label: 'Ch. 9 Respiratory System', pages: [248, 260] },
    ],
  },
  {
    test: 5,
    module: 5,
    date: '2026-11-06',
    bookChapters: [10, 11],
    quizChapters: [10, 10.75, 11, 11.75, 11.8, 11.9, 11.96, 11.97],
    readings: [
      { date: '2026-10-26', bookChapter: 10, label: 'Ch. 10 Nervous System and Psychology', pages: [261, 279] },
      { date: '2026-10-28', bookChapter: 10, label: 'Ch. 10 Nervous System and Psychology', pages: [280, 291] },
      { date: '2026-10-30', bookChapter: 10, label: 'Ch. 10 Nervous System and Psychology', pages: [291, 300] },
      { date: '2026-11-02', bookChapter: 11, label: 'Ch. 11 Eye, Ear, and Special Senses', pages: [301, 319] },
      { date: '2026-11-04', bookChapter: 11, label: 'Ch. 11 Eye, Ear, and Special Senses', pages: [320, 328] },
    ],
  },
  {
    test: 6,
    module: 6,
    date: '2026-11-20',
    bookChapters: [13, 14],
    quizChapters: [13, 13.75, 14, 14.75, 14.8, 14.9, 14.95, 14.96],
    readings: [
      { date: '2026-11-09', bookChapter: null, label: 'No class' },
      { date: '2026-11-11', bookChapter: 13, label: 'Ch. 13 Gastrointestinal System', pages: [347, 361] },
      { date: '2026-11-13', bookChapter: 13, label: 'Ch. 13 Gastrointestinal System', pages: [362, 369] },
      { date: '2026-11-16', bookChapter: 13, label: 'Ch. 13 Gastrointestinal System', pages: [369, 380] },
      { date: '2026-11-18', bookChapter: 14, label: 'Ch. 14 Urinary System', pages: [381, 400] },
    ],
  },
  {
    test: 7,
    module: 7,
    date: '2026-12-07',
    bookChapters: [15],
    quizChapters: [15, 15.75, 15.8, 15.9],
    readings: [
      { date: '2026-11-30', bookChapter: 15, label: 'Ch. 15 Male and Female Reproductive Systems', pages: [401, 415] },
      { date: '2026-12-02', bookChapter: 15, label: 'Ch. 15 Male and Female Reproductive Systems', pages: [415, 429] },
      { date: '2026-12-04', bookChapter: 15, label: 'Ch. 15 Male and Female Reproductive Systems', pages: [429, 438] },
    ],
  },
];

/**
 * Drills that span the whole course rather than sitting under one test. Empty
 * for now — the complete-vocabulary chapter this held was retired once the
 * word bank's dictionary covered the same ground.
 */
export const CROSS_CUTTING_CHAPTERS: number[] = [];

/** Optional material retained in Med Terms below the last test. */
export const UNTESTED_CHAPTERS: number[] = [12, 12.75];

export const NO_FINAL_NOTE = 'No final exam — Test 7 on Dec 7 is the last one.';

/** Which test covers a quiz chapter, or null for untested or cross-course material. */
export function testForChapter(chapter: number): TestUnit | null {
  return SCHEDULE.find((t) => t.quizChapters.includes(chapter)) ?? null;
}

/**
 * Artificial "complete by" date (ISO) for a quiz chapter: the test's quiz chapters, in study order,
 * are spread evenly between the previous test (the first reading day, for Test 1) and this test,
 * with one spare gap left before the test for review. Null when the chapter is not on the schedule.
 */
export function quizDueDate(chapter: number): string | null {
  const unit = testForChapter(chapter);
  if (!unit) return null;
  const DAY = 864e5;
  const start = Date.parse(SCHEDULE[SCHEDULE.indexOf(unit) - 1]?.date ?? unit.readings[0]!.date);
  const span = Date.parse(unit.date) - start;
  const slot = unit.quizChapters.indexOf(chapter) + 1;
  const days = Math.round((span * slot) / (unit.quizChapters.length + 1) / DAY);
  return new Date(start + days * DAY).toISOString().slice(0, 10);
}

/**
 * One entry per scheduled book chapter: its test, the last day it is assigned reading (when its
 * History and Terminology pages are due), and a label like "Ch. 6 Integumentary System".
 */
export function bookChapterDueDates(): { chapter: number; test: number; due: string; label: string }[] {
  return SCHEDULE.flatMap((unit) =>
    unit.bookChapters.map((chapter) => {
      const last = unit.readings.filter((r) => r.bookChapter === chapter).at(-1)!;
      return { chapter, test: unit.test, due: last.date, label: /Ch\. \d+ .*/.exec(last.label)![0] };
    }),
  );
}

/** The next test on or after `today`, falling back to the last one once term ends. */
export function nextTest(today = new Date()): TestUnit {
  const iso = today.toISOString().slice(0, 10);
  return SCHEDULE.find((t) => t.date >= iso) ?? SCHEDULE[SCHEDULE.length - 1]!;
}

/** Days after a test that its material still shows up in Daily review before it is culled. */
export const REVIEW_GRACE_DAYS = 7;

/**
 * True once every test in `tests` was given more than REVIEW_GRACE_DAYS ago while a later test is still
 * ahead, so leftovers from past exams drop out of Daily review. Off-schedule or untagged material is kept,
 * and nothing is culled after the last test.
 */
export function testsExpired(tests: number[] | undefined, now = Date.now()): boolean {
  if (!tests?.length || now > Date.parse(SCHEDULE[SCHEDULE.length - 1]!.date) + 864e5) return false;
  return tests.every((n) => {
    const unit = SCHEDULE.find((t) => t.test === n);
    return !!unit && Date.parse(unit.date) + (REVIEW_GRACE_DAYS + 1) * 864e5 < now;
  });
}

/** e.g. "Sep 11" — the schedule is one term, so the year is noise. */
export function formatTestDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, m! - 1, d!).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** Whole-number book chapters this test covers, as "Ch. 4–5" / "Ch. 12, 13, 14". */
export function bookChapterLabel(unit: TestUnit): string {
  const c = unit.bookChapters;
  if (c.length === 1) return `Ch. ${c[0]}`;
  const contiguous = c.every((n, i) => i === 0 || n === c[i - 1]! + 1);
  return contiguous ? `Ch. ${c[0]}–${c[c.length - 1]}` : `Ch. ${c.join(', ')}`;
}

/** Assigned page span across a test's readings, e.g. [70, 124]. */
export function pageSpan(unit: TestUnit): [number, number] | null {
  const pages = unit.readings.flatMap((r) => r.pages ?? []);
  return pages.length ? [Math.min(...pages), Math.max(...pages)] : null;
}

/** Run by scripts/check-scheduler.mjs. */
export function _scheduleSelfCheck(): void {
  const eq = (a: unknown, b: unknown, msg: string): void => {
    if (a !== b) throw new Error(`${msg}: got ${String(a)}, want ${String(b)}`);
  };
  eq(quizDueDate(4), '2026-09-12', 'Test 2 first quiz');
  eq(quizDueDate(5.95), '2026-09-24', 'Test 2 last quiz');
  eq(quizDueDate(999), null, 'off-schedule chapter');
  for (const chapter of UNTESTED_CHAPTERS) {
    eq(testForChapter(chapter), null, `untested chapter ${chapter} has no test`);
    eq(quizDueDate(chapter), null, `untested chapter ${chapter} has no deadline`);
  }
  eq(bookChapterLabel(SCHEDULE[5]!), 'Ch. 13–14', 'Test 6 chapter coverage');
  eq(pageSpan(SCHEDULE[5]!)?.join(), '347,400', 'Test 6 assigned pages');
  SCHEDULE.forEach((unit, i) => {
    const lo = SCHEDULE[i - 1]?.date ?? unit.readings[0]!.date;
    let prev = lo;
    for (const c of unit.quizChapters) {
      const d = quizDueDate(c)!;
      if (d <= prev || d >= unit.date) throw new Error(`Test ${unit.test} chapter ${c}: ${d} not in order inside (${lo}, ${unit.date})`);
      prev = d;
    }
  });
  const d = (iso: string): number => Date.parse(iso);
  eq(testsExpired([1], d('2026-09-15')), false, 'inside grace');
  eq(testsExpired([1], d('2026-09-25')), true, 'Test 1 culled after grace');
  eq(testsExpired([1, 3], d('2026-09-25')), false, 'a live test keeps the card');
  eq(testsExpired([1], d('2026-12-20')), false, 'nothing culled after the last test');
  eq(testsExpired(undefined, d('2026-10-30')), false, 'untagged kept');
  const books = bookChapterDueDates();
  eq(books.map((b) => b.chapter).join(), '1,2,3,4,5,6,7,8,9,10,11,13,14,15', 'every tested book chapter once');
  eq(books[0]!.label, 'Ch. 1 The Historical Origins of Greek and Latin in Medical Terminology', 'syllabus prefix stripped');
  eq(books.find((b) => b.chapter === 6)!.due, '2026-09-30', 'last Ch. 6 reading day');
  for (const b of books) if (b.due >= SCHEDULE.find((t) => t.test === b.test)!.date) throw new Error(`Ch. ${b.chapter} due on or after its test`);
}
