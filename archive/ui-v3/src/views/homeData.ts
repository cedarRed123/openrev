/**
 * Shared course state for Home and Courses (the two screens that replaced the old menu).
 * It loads live chapter progress, the learner's folders, grades and "done" marks once, keeps them in
 * one object, and owns the saves. Every storage key and Firestore path is the one the old menu used,
 * so saved progress still loads.
 */
import type { User } from 'firebase/auth';
import { chapters, chapterLabel, HISTORY_QUIZ_IDS, reviewChapters, totalQuestions } from '../quizzes';
import { loadFolderState, saveCompletedChapters, saveFolders, saveFolderSort, savePlaylistDone, sortFolders } from '../folders';
import { folderPlaylist, sortPlaylistForDisplay } from '../playlist';
import { watchProgressSummaries } from '../progress';
import { bookChapterDueDates, formatTestDate, quizDueDate, testForChapter } from '../data/schedule';
import { loadGradeRecord } from '../testGrades';
import type { Grades } from '../forecast';
import { onRouteEnd, routeSignal } from '../routeScope';
import type { ChapterProgressSummary, Folder, FolderSort } from '../types';

export interface ContinueTarget { href: string; label: string; detail: string; pct: number }
export interface TodoItem { attr: string; href: string; label: string; tag: string; due: string; done?: boolean }

export interface CourseState {
  summaries: Record<number, ChapterProgressSummary>;
  folders: Folder[];
  sort: FolderSort;
  playlistDone: Set<string>;
  completed: Set<number>;
  grades: Grades;
  participation: { points: number | null; ratio: string };
  testChapterNumbers: number[];
  /** Set by a screen: called when another device (or a quiz) changes progress. */
  onProgress: () => void;
  persistFolders(): void;
  persistSort(): void;
  persistPlaylistDone(): void;
  persistCompleted(): void;
  /** Questions answered in a list of chapters (a chapter ticked "complete" counts as fully answered). */
  folderStats(list: number[]): { answered: number; total: number };
  overall(): { answered: number; correct: number; total: number; percent: number; wrong: number };
  continueTarget(): ContinueTarget | null;
  todo(): { open: TodoItem[]; done: TodoItem[] };
}

/** Tick the count on a big numeral up (or down) to a new value. Honours reduced motion. */
export function countTo(el: HTMLElement, to: number, ms = 1100): void {
  const from = Number(el.dataset.shown ?? 0);
  cancelAnimationFrame(Number(el.dataset.frame));
  const show = (n: number): void => { el.dataset.shown = String(n); el.textContent = n.toLocaleString(); };
  if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduced') return show(to);
  const start = performance.now();
  const step = (now: number): void => {
    const t = Math.min(1, (now - start) / ms);
    show(Math.round(from + (to - from) * (1 - (1 - t) ** 4)));
    if (t < 1) el.dataset.frame = String(requestAnimationFrame(step));
  };
  el.dataset.frame = String(requestAnimationFrame(step));
}

export async function loadCourseState(user: User): Promise<CourseState> {
  const signal = routeSignal();
  const chapterNumbers = chapters.map((c) => c.chapter);
  const testChapterNumbers = reviewChapters.map((c) => c.chapter);
  let summaries: Record<number, ChapterProgressSummary> = {};
  const state = { onProgress: (): void => {} };
  // Progress streams live: the first snapshot opens the screen, later ones refresh it in place.
  const first = new Promise<void>((resolve, reject) => {
    const stop = watchProgressSummaries(user.uid, chapterNumbers, (next) => {
      summaries = next;
      resolve();
      state.onProgress();
    }, reject); // no first snapshot: the screen shows its "did not load" state instead of waiting for ever
    onRouteEnd(stop, signal);
  });
  const [, folderState, record] = await Promise.all([
    first,
    loadFolderState(user.uid, chapterNumbers),
    loadGradeRecord(user.uid).catch(() => ({ grades: {} as Grades, participationPoints: null, participationRatio: '' })), // a failed extra never blocks the screen
  ]);

  const COMPLETED_KEY = `frev-quiz-completed-${user.uid}`;
  const localCompleted = (): number[] => {
    try {
      const parsed = JSON.parse(localStorage.getItem(COMPLETED_KEY) ?? '[]');
      return Array.isArray(parsed) ? parsed.filter((v): v is number => typeof v === 'number') : [];
    } catch { return []; }
  };
  const grandTotal = chapters.reduce((sum, c) => sum + totalQuestions(c), 0);

  const course: CourseState = {
    get summaries() { return summaries; },
    folders: folderState.folders,
    sort: folderState.sort,
    playlistDone: new Set(folderState.done),
    completed: new Set<number>([...(folderState.completedChapters ?? []), ...localCompleted()]),
    grades: record.grades,
    participation: { points: record.participationPoints, ratio: record.participationRatio },
    testChapterNumbers,
    get onProgress() { return state.onProgress; },
    set onProgress(fn) { state.onProgress = fn; },
    persistFolders() { saveFolders(user.uid, course.folders).catch((err) => console.error('Failed to save folders', err)); },
    persistSort() { saveFolderSort(user.uid, course.sort).catch((err) => console.error('Failed to save folder sort', err)); },
    persistPlaylistDone() { savePlaylistDone(user.uid, [...course.playlistDone]).catch((err) => console.error('Failed to save playlist progress', err)); },
    persistCompleted() {
      const list = [...course.completed];
      try { localStorage.setItem(COMPLETED_KEY, JSON.stringify(list)); } catch { /* storage unavailable: Firestore still has it */ }
      saveCompletedChapters(user.uid, list).catch((err) => console.error('Failed to save completed chapters', err));
    },
    folderStats(list) {
      let answered = 0;
      let total = 0;
      for (const num of list) {
        if (HISTORY_QUIZ_IDS.has(num)) continue;
        const chapter = chapters.find((c) => c.chapter === num);
        if (!chapter) continue;
        const t = totalQuestions(chapter);
        total += t;
        answered += course.completed.has(num) ? t : course.summaries[num]?.answeredCount ?? 0;
      }
      return { answered, total };
    },
    overall() {
      const all = chapterNumbers.reduce((acc, num) => {
        const chapter = chapters.find((c) => c.chapter === num)!;
        const s = course.summaries[num];
        acc.answered += course.completed.has(num) ? totalQuestions(chapter) : s?.answeredCount ?? 0;
        acc.correct += s?.correctCount ?? 0;
        acc.wrong += s ? Math.max(0, s.answeredCount - s.correctCount) : 0;
        return acc;
      }, { answered: 0, correct: 0, wrong: 0 });
      return { ...all, total: grandTotal, percent: grandTotal ? Math.round((all.answered / grandTotal) * 100) : 0 };
    },
    /** One-click way back in: the chapter last opened if unfinished, else the top pending "Next up" item. */
    continueTarget() {
      const chapterCta = (num: number): ContinueTarget | null => {
        const chapter = chapters.find((c) => c.chapter === num);
        if (!chapter || HISTORY_QUIZ_IDS.has(num) || course.completed.has(num)) return null;
        const total = totalQuestions(chapter);
        const done = course.summaries[num]?.answeredCount ?? 0;
        if (done >= total) return null;
        return { href: `#/quiz/${num}`, label: `${chapterLabel(chapter, num)}: ${chapter.title}`, detail: `${done} of ${total} answered`, pct: total ? Math.round((done / total) * 100) : 0 };
      };
      let last: string | null = null;
      try { last = localStorage.getItem(`frev-last-chapter-${user.uid}`); } catch { /* ignore */ }
      const resumed = last === null ? null : chapterCta(Number(last));
      if (resumed) return resumed;
      for (const folder of sortFolders(course.folders, course.sort)) {
        for (const item of sortPlaylistForDisplay(folderPlaylist(folder, course.summaries, testChapterNumbers), course.playlistDone)) {
          if (course.playlistDone.has(item.id)) continue;
          if (item.chapter === undefined) return { href: item.href, label: `${item.label}: ${item.title}`, detail: 'Study tool', pct: 0 };
          const cta = chapterCta(item.chapter);
          if (cta) return cta;
        }
      }
      return null;
    },
    /**
     * Incomplete quizzes with a scheduled due date, plus each book chapter's History and Terminology
     * pages (due its last reading day), soonest first. Quizzes share `completed` with the library
     * checkboxes; readings are ticked into `playlistDone` as `history:N` / `terminology:N`.
     */
    todo() {
      const quizzes: TodoItem[] = chapters
        .filter((c) => !HISTORY_QUIZ_IDS.has(c.chapter))
        .flatMap((c) => {
          const test = testForChapter(c.chapter);
          const due = quizDueDate(c.chapter);
          return due && !course.completed.has(c.chapter)
            ? [{ attr: `data-chapter="${c.chapter}"`, href: `#/quiz/${c.chapter}`, label: `${chapterLabel(c)}: ${c.title}`, tag: test ? `Test ${test.test}` : 'Study', due }]
            : [];
        });
      const readings: TodoItem[] = bookChapterDueDates().flatMap(({ chapter, test, due, label }) =>
        (['history', 'terminology'] as const).map((view) => ({
          attr: `data-done="${view}:${chapter}"`,
          href: `#/${view}/${chapter}`,
          label: `${label}: ${view === 'history' ? 'History' : 'Terminology'}`,
          tag: `Test ${test}`,
          due,
          done: course.playlistDone.has(`${view}:${chapter}`),
        })),
      );
      return {
        open: [...quizzes, ...readings.filter((r) => !r.done)].sort((a, b) => a.due.localeCompare(b.due)),
        done: readings.filter((r) => r.done),
      };
    },
  };
  return course;
}

export { formatTestDate };
