import { Rating, State } from 'ts-fsrs';
import { isCorrect, isCorrectMultiple } from './grading.ts';
import { itemCardId, retrievabilityAt, reviewCard, type SrsCard, type SrsMap } from './scheduler.ts';
import { testForChapter, testsExpired } from './data/schedule.ts';
import type { ChapterQuiz, QuizQuestion, QuizSection } from './types';

/**
 * Which quiz questions Daily review serves. Pure, so the route, the home card and
 * scripts/check-scheduler.mjs all read the same queue. The chapters come in as data because quizzes.ts
 * needs Vite and this must run under plain Node.
 */

export interface ReviewItem { id: string; chapter: ChapterQuiz; section: QuizSection; question: QuizQuestion; card: SrsCard }

/** Last millisecond of the local day. Due times inherit the clock time of the last answer, so "due today" has to mean this. */
export function endOfLocalDay(now = Date.now()): number {
  return new Date(now).setHours(23, 59, 59, 999);
}

/**
 * Reviewed quiz questions due by `at`, lowest recall at `at` first, earlier due first on ties.
 * Chapters of a test that ended over a week ago are skipped. Walking the questions (not the stored ids) drops orphan and malformed ids. Only plain and drag-drop
 * sections: the table modes never get cards, and a mode added later stays out until the runner can show it.
 */
export function buildReviewQueue(cards: SrsMap, chapters: ChapterQuiz[], at: number): ReviewItem[] {
  const out: ReviewItem[] = [];
  for (const chapter of chapters) {
    const unit = testForChapter(chapter.chapter);
    if (unit && testsExpired([unit.test], at)) continue;
    for (const section of chapter.sections) {
      if (section.mode !== undefined && section.mode !== 'drag-drop') continue;
      for (const question of section.questions) {
        if (question.tableAnswers || !question.answers.length) continue;
        const id = itemCardId(chapter.chapter, section.id, question.number);
        const card = cards[id];
        if (!card || card.state === State.New || card.due > at) continue;
        out.push({ id, chapter, section, question, card });
      }
    }
  }
  // Retrievability is a step function of whole days, so ties are common and the due tie-break matters.
  const recall = new Map(out.map((item) => [item.id, retrievabilityAt(item.card, at)]));
  return out.sort((a, b) => recall.get(a.id)! - recall.get(b.id)! || a.card.due - b.card.due);
}

/** Run by scripts/check-scheduler.mjs with every chapter JSON. */
export function _reviewQueueSelfCheck(chapters: ChapterQuiz[]): void {
  const ok = (v: boolean, msg: string): void => {
    if (!v) throw new Error(msg);
  };
  const HOUR = 3_600_000;
  const DAY = 86_400_000;
  const all = chapters.flatMap((c) => c.sections.flatMap((s) => s.questions.map((q) => ({ c, s, q, id: itemCardId(c.chapter, s.id, q.number) }))));
  const table = all.find(({ s }) => s.mode === 'declension-table' || s.mode === 'pluralization-table')!;
  const wa = all.find(({ s, q }) => !s.mode && q.answers.some((a) => a.includes(' = ')))!;
  const fig = all.find(({ s }) => !s.mode && s.figure)!;
  const drag = all.find(({ s }) => s.mode === 'drag-drop')!;
  ok(!!table && !!wa && !!fig && !!drag, 'fixture questions exist');
  // Skip chapters the culling would drop at the real-clock `at` used below.
  const live = (c: ChapterQuiz): boolean => !testsExpired([testForChapter(c.chapter)?.test ?? 0], endOfLocalDay(Date.now() + 20 * DAY));
  const plain = all.filter((x) => live(x.c) && !x.s.mode && !x.q.tableAnswers && x.q.answers.length && x !== wa && x !== fig);

  // Exclusions and the end-of-day filter, at 08:00 on a fixed day.
  const t0 = new Date(2026, 0, 10, 8).getTime();
  const at0 = endOfLocalDay(t0);
  const missedAt = (t: number): SrsCard => reviewCard(undefined, Rating.Again, t);
  const due2005 = missedAt(new Date(2026, 0, 9, 20, 5).getTime());
  ok(due2005.due === new Date(2026, 0, 10, 20, 5).getTime(), 'fixture: due at 20:05 today');
  const cards0: SrsMap = {
    [plain[0]!.id]: { ...due2005, state: State.New },
    [plain[1]!.id]: missedAt(t0 + 2 * DAY),
    [`${plain[2]!.c.chapter}__no-such-section__1`]: due2005,
    [`${plain[3]!.c.chapter}__${plain[3]!.s.id}`]: due2005,
    [table.id]: due2005,
    [plain[4]!.id]: due2005,
    [wa.id]: due2005,
    [fig.id]: due2005,
    [drag.id]: due2005,
  };
  const old = all.find(({ c, s, q }) => testsExpired([testForChapter(c.chapter)?.test ?? 0], Date.UTC(2026, 9, 1)) && !s.mode && !q.tableAnswers && q.answers.length)!;
  ok(!buildReviewQueue({ [old.id]: due2005 }, chapters, Date.UTC(2026, 9, 1)).length, 'a past test is culled');
  ok(buildReviewQueue({ [old.id]: due2005 }, chapters, at0).length === 1, 'same card before the cull date is kept');
  const q0 = buildReviewQueue(cards0, chapters, at0).map((i) => i.id);
  ok(q0.length === 4, `only the four valid due cards are kept: ${q0.join()}`);
  for (const id of [plain[4]!.id, wa.id, fig.id, drag.id]) ok(q0.includes(id), `included: ${id}`);

  // Order at `at`, anchored to the real clock: it differs from the order now.
  const now = Date.now();
  const at = endOfLocalDay(now + 20 * DAY);
  const a = missedAt(now - HOUR);
  const b1 = reviewCard(undefined, Rating.Good, now - 30 * DAY);
  const b = reviewCard(b1, Rating.Good, b1.due);
  const y = new Date(now - DAY);
  const c = missedAt(new Date(y.getFullYear(), y.getMonth(), y.getDate(), 8).getTime());
  const d = missedAt(new Date(y.getFullYear(), y.getMonth(), y.getDate(), 20, 5).getTime());
  ok(retrievabilityAt(a, now) > retrievabilityAt(b, now) && retrievabilityAt(a, at) < retrievabilityAt(b, at), 'fixture: order now differs from order at `at`');
  ok(retrievabilityAt(c, at) === retrievabilityAt(d, at) && c.due < d.due, 'fixture: tie at `at`');
  // d (20:05) sits on the earlier question, so walk order alone would put it ahead of c (08:00).
  const cards1: SrsMap = { [plain[0]!.id]: d, [plain[1]!.id]: c, [plain[2]!.id]: b, [plain[3]!.id]: a };
  const q1 = buildReviewQueue(cards1, chapters, at).map((i) => i.id);
  ok(q1.indexOf(plain[3]!.id) < q1.indexOf(plain[2]!.id), `lowest retrievability at \`at\` first: ${q1.join()}`);
  ok(q1.indexOf(plain[1]!.id) < q1.indexOf(plain[0]!.id), `earlier due first on ties: ${q1.join()}`);

  // Radio questions accept an alternative; checkbox questions require the complete correct set.
  for (const { id, q } of all) {
    if (!q.choices?.length) continue;
    if (!q.multipleAnswers) {
      ok(q.choices.some((ch) => isCorrect(ch, q.answers)), `a choice passes: ${id}`);
      continue;
    }
    const selected = q.choices.filter((choice) => isCorrect(choice, q.answers));
    ok(isCorrectMultiple(selected, q.answers), `the complete checkbox set passes: ${id}`);
    ok(isCorrectMultiple([...selected].reverse(), q.answers), `checkbox order does not matter: ${id}`);
    ok(!isCorrectMultiple([], q.answers), `empty checkbox selection fails: ${id}`);
    for (let index = 0; index < selected.length; index++) {
      ok(!isCorrectMultiple(selected.filter((_, i) => i !== index), q.answers), `missing checkbox choice fails: ${id}`);
    }
    for (const extra of q.choices.filter((choice) => !isCorrect(choice, q.answers))) {
      ok(!isCorrectMultiple([...selected, extra], q.answers), `extra checkbox choice fails: ${id}`);
    }
  }
}
