import { Rating, State } from 'ts-fsrs';
import { retrievabilityAt, reviewCard, type SrsCard, type SrsMap } from './scheduler.ts';
import { type AnswerEvent, computeStats } from './studyStats.ts';

/**
 * What the shared FSRS cards say about the future: how much is due, how much of an exam's material
 * will still be recalled on the day, and which cards keep being forgotten. Pure, so the stats page,
 * the menu and scripts/check-scheduler.mjs all read the same numbers. The chapter item counts come in
 * as data because quizzes.ts needs Vite and this must run under plain Node.
 */

const DAY_MS = 86_400_000;

/** Predicted recall under this on exam day counts as at risk. */
export const AT_RISK = 0.7;

/** Lapses before a card counts as a leech. */
export const LEECH_MIN = 8;

export interface DueCounts {
  items: number;
  terms: number;
  foundations: number;
  total: number;
}

/** Reviewed cards due by `now`. A never-reviewed card is new, not due, so it is not counted. */
export function dueCounts(cards: SrsMap, now = Date.now()): DueCounts {
  const out: DueCounts = { items: 0, terms: 0, foundations: 0, total: 0 };
  for (const [id, card] of Object.entries(cards)) {
    if (card.state === State.New || card.due > now) continue;
    out[id.startsWith('t:') ? 'terms' : id.startsWith('f:') ? 'foundations' : 'items']++;
    out.total++;
  }
  return out;
}

/** Reviewed item cards (`${chapter}__...`) of these chapters. */
function seenCards(cards: SrsMap, chapters: number[]): SrsCard[] {
  const wanted = new Set(chapters.map(String));
  const out: SrsCard[] = [];
  for (const [id, card] of Object.entries(cards)) {
    const end = id.indexOf('__');
    if (card.state !== State.New && end > 0 && wanted.has(id.slice(0, end))) out.push(card);
  }
  return out;
}

const universe = (itemsPerChapter: Record<number, number>, chapters: number[], seen: number): number =>
  // Quiz answers can create cards the game's item list never emits, so `seen` may top the count;
  // never report more than 100%.
  Math.max(seen, chapters.reduce((n, c) => n + (itemsPerChapter[c] ?? 0), 0));

const meanRecall = (seen: SrsCard[], total: number, when: number): number =>
  total ? seen.reduce((sum, c) => sum + retrievabilityAt(c, when), 0) / total : 0;

export interface ExamForecast {
  /** Mean recall on the exam date over every item in the chapters. An unseen item counts as 0. */
  recall: number;
  /** Reviewed items whose exam-day recall is under `AT_RISK`. */
  atRisk: number;
  seen: number;
  total: number;
}

/**
 * Where the exam's material stands on exam day if the learner stops studying now. Counting unseen
 * items as 0 keeps the number honest about coverage. An exam already past reports recall as of `now`.
 */
export function examForecast(
  cards: SrsMap,
  itemsPerChapter: Record<number, number>,
  chapters: number[],
  examMs: number,
  now = Date.now(),
): ExamForecast {
  const seen = seenCards(cards, chapters);
  const when = Math.max(examMs, now);
  const total = universe(itemsPerChapter, chapters, seen.length);
  return {
    recall: meanRecall(seen, total, when),
    atRisk: seen.filter((c) => retrievabilityAt(c, when) < AT_RISK).length,
    seen: seen.length,
    total,
  };
}

/** One point per day from `fromMs`, ending exactly on `examMs`. Empty once the exam is not ahead of `fromMs`. */
export function curve(
  cards: SrsMap,
  itemsPerChapter: Record<number, number>,
  chapters: number[],
  fromMs: number,
  examMs: number,
): { t: number; r: number }[] {
  if (examMs <= fromMs) return [];
  const seen = seenCards(cards, chapters);
  const total = universe(itemsPerChapter, chapters, seen.length);
  const times: number[] = [];
  for (let t = fromMs; t < examMs; t += DAY_MS) times.push(t);
  times.push(examMs);
  return times.map((t) => ({ t, r: meanRecall(seen, total, t) }));
}

/** Cards forgotten `min`+ times, worst first. Usually a bad prompt or a fact that needs a mnemonic. */
export function leeches(cards: SrsMap, min = LEECH_MIN): { id: string; card: SrsCard }[] {
  return Object.entries(cards)
    .filter(([, card]) => card.lapses >= min)
    .map(([id, card]) => ({ id, card }))
    .sort((a, b) => b.card.lapses - a.card.lapses);
}

/** Percent the user scored, keyed by test number. */
export type Grades = Record<number, number>;

/** Least-squares line through (test number, grade). Null until two tests are graded. */
export function gradeTrend(grades: Grades): { slope: number; at: (test: number) => number } | null {
  const pts = Object.entries(grades).map(([t, g]) => [Number(t), g] as const);
  if (pts.length < 2) return null;
  const mx = pts.reduce((s, [x]) => s + x, 0) / pts.length;
  const my = pts.reduce((s, [, y]) => s + y, 0) / pts.length;
  const slope = pts.reduce((s, [x, y]) => s + (x - mx) * (y - my), 0) / pts.reduce((s, [x]) => s + (x - mx) ** 2, 0);
  return { slope, at: (test) => my + slope * (test - mx) };
}

/** What a test's study window looked like: quiz accuracy (percent), answers given, minutes studied. */
export interface Effort {
  acc: number;
  answers: number;
  minutes: number;
}

export interface GradedTest extends Effort {
  grade: number;
}

export interface GradePrediction {
  grade: number;
  /** An 80% range: about four tests in five should land inside it. */
  low: number;
  high: number;
  /** Grade points the accuracy gap versus past tests adds (or takes). */
  accEffect: number;
  /** Grade points the study-time gap versus past tests adds (or takes). */
  effortEffect: number;
  /** Grade points added because earlier predictions ran low (negative when they ran high). */
  bias: number;
  /** How many earlier predictions could be checked against a real grade. */
  checked: number;
  /** The projected effort the prediction used. */
  effort: Effort;
  /**
   * What the number rests on. 'model' is the full study-aware prediction. The rest are best-effort estimates used when
   * the model has nothing to learn from yet: 'grades' (earlier grades only), 'study' (quiz accuracy only), 'prior' (a
   * starting guess). They carry wide ranges and narrow as grades and answers come in.
   */
  basis: 'model' | 'grades' | 'study' | 'prior';
}

/** Grade points per accuracy point, and per e-fold of study time, until the learner's own tests say otherwise. */
const PRIOR_ACC = 0.5;
const PRIOR_TIME = 4;
/** Each later test counts this much more than the one before: the latest test says the most about where you are. */
const RECENCY = 1.5;
/** A window with fewer answers than this says nothing about how the learner studied. */
export const MIN_ANSWERS = 10;
/** Study effects (accuracy plus time) may move a prediction this far once there are four or more past tests. */
const EFFECT_CAP = 15;
/** Typical miss, in grade points, assumed before any prediction has been checked against a real grade. */
const PRIOR_MISS = 8;
/** How many checked predictions the bias and miss priors are worth. */
const CHECK_PRIOR = 3;
/** z for a two-sided 80% range. */
const Z80 = 1.2816;

const timeFeature = (minutes: number): number => Math.log(1 + minutes / 30);

/** Solves A x = b (small, symmetric positive definite) by Gaussian elimination. */
function solve(a: number[][], b: number[]): number[] {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]!]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r]![c]!) > Math.abs(m[p]![c]!)) p = r;
    [m[c], m[p]] = [m[p]!, m[c]!];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = m[r]![c]! / m[c]![c]!;
      for (let k = c; k <= n; k++) m[r]![k]! -= f * m[c]![k]!;
    }
  }
  return m.map((row, i) => row[n]! / row[i]!);
}

/**
 * The raw model, before its track record is applied. Grade = recency-weighted mean grade, plus how this
 * window's accuracy and study time differ from past windows. Both slopes come from weighted ridge
 * regression on the learner's own tests, pulled toward a prior: 0.5 points per accuracy point, 4 points
 * per e-fold of study time. Slopes never go negative: studying more or answering better never hurts. With
 * few past tests the study effects are capped tighter, since the priors are all there is to go on.
 *
 * No trend term on purpose: simulated over thousands of 6-test learners, a fitted trend (fixed or
 * noise-adaptive) never beat the weighted mean overall. It only helps a smooth, steep climb and costs
 * more on noisy grades, since a slope from a handful of tests is mostly noise.
 */
export function predictGrade(history: GradedTest[], next: Effort): GradePrediction | null {
  const n = history.length;
  if (!n) return null;
  const w = history.map((_, i) => RECENCY ** i);
  const sw = w.reduce((s, x) => s + x, 0);
  const wmean = (f: (h: GradedTest) => number): number => history.reduce((s, h, i) => s + w[i]! * f(h), 0) / sw;
  const mg = wmean((h) => h.grade);
  const feats = [(h: Effort) => h.acc, (h: Effort) => timeFeature(h.minutes)];
  const means = feats.map((f) => wmean(f));
  // Ridge strength in "equivalent observations" at a typical spread: 4 tests at 5 accuracy points, 0.5 e-folds.
  const lambda = [4 * 25, 4 * 0.25];
  const prior = [PRIOR_ACC, PRIOR_TIME];
  const xtx = feats.map((_, j) => feats.map((_, k) => (j === k ? lambda[j]! : 0)));
  const xty = prior.map((p, j) => lambda[j]! * p);
  history.forEach((h, i) => {
    const d = feats.map((f, j) => f(h) - means[j]!);
    for (let j = 0; j < 2; j++) {
      xty[j]! += w[i]! * d[j]! * (h.grade - mg);
      for (let k = 0; k < 2; k++) xtx[j]![k]! += w[i]! * d[j]! * d[k]!;
    }
  });
  // Non-negative slopes: a slope that comes out negative is fixed at zero and the other re-solved.
  let free = [0, 1];
  let beta = [0, 0];
  for (let pass = 0; pass < 2 && free.length; pass++) {
    const sol = solve(free.map((j) => free.map((k) => xtx[j]![k]!)), free.map((j) => xty[j]!));
    beta = [0, 0];
    free.forEach((j, i) => (beta[j] = sol[i]!));
    const neg = free.filter((j) => beta[j]! < 0);
    if (!neg.length) break;
    free = free.filter((j) => !neg.includes(j));
  }

  const cap = Math.min(EFFECT_CAP, 6 + 3 * (n - 1));
  const clamp = (v: number, c: number): number => Math.max(-c, Math.min(c, v));
  let accEffect = clamp(beta[0]! * (next.acc - means[0]!), EFFECT_CAP);
  let effortEffect = clamp(beta[1]! * (timeFeature(next.minutes) - means[1]!), EFFECT_CAP);
  const study = accEffect + effortEffect;
  if (Math.abs(study) > cap) {
    accEffect *= cap / Math.abs(study);
    effortEffect *= cap / Math.abs(study);
  }
  const top = Math.max(100, ...history.map((h) => h.grade));
  const grade = Math.max(0, Math.min(top, mg + accEffect + effortEffect));
  const half = Z80 * PRIOR_MISS;
  return {
    grade,
    low: Math.max(0, grade - half),
    high: Math.min(top, grade + half),
    accEffect,
    effortEffect,
    bias: 0,
    checked: 0,
    effort: next,
    basis: 'model',
  };
}

export interface TestWindow {
  test: number;
  /** The window runs from the previous test (or the first reading) to this test, in epoch ms. */
  from: number;
  to: number;
  /** Quiz chapters the test covers. Accuracy is read from these when there are enough answers. */
  chapters?: number[];
}

/** Accuracy, answers and counted study minutes of the events inside (from, to]. */
export function effortInWindow(events: AnswerEvent[], from: number, to: number): Effort {
  const totals = computeStats(
    events.filter((e) => e.t > from && e.t <= to),
    to,
  ).totals;
  return { acc: totals.n ? (totals.ok / totals.n) * 100 : 0, answers: totals.n, minutes: totals.ms / 60_000 };
}

/**
 * Effort in a window, with accuracy read from the test's own chapters when at least MIN_ANSWERS of them
 * were answered there, so practice on other material does not stand in for this test's.
 */
function testEffort(events: AnswerEvent[], win: TestWindow, to: number): Effort {
  const all = effortInWindow(events, win.from, to);
  if (!win.chapters?.length) return all;
  const set = new Set(win.chapters);
  const own = effortInWindow(events.filter((e) => e.c != null && set.has(e.c)), win.from, to);
  return own.answers >= MIN_ANSWERS ? { ...all, acc: own.acc } : all;
}

const PACE_DAYS = 14;

/**
 * A prediction for every test, graded or not, from the graded tests before it. Only earlier tests feed
 * it and effort is measured up to its own test day, so entering a test's grade never changes that test's
 * prediction: the grade sits beside it.
 *
 * Then the model checks itself: every earlier test with both a prediction and a grade shows how far off it
 * was. The average miss (pulled toward zero while there are few) shifts the prediction, and the spread of
 * the misses sets an 80% range, so the range is as wide as the model has really been wrong.
 *
 * A test still ahead projects its study time from how past tests went: if by this many days out you had
 * done a third of a test's studying, the minutes so far are tripled. With no past studying to go on it
 * falls back to your last two weeks' daily pace for the days left.
 */
export function predictTests(
  grades: Grades,
  windows: TestWindow[],
  events: AnswerEvent[],
  now = Date.now(),
): Record<number, GradePrediction> {
  const graded: (GradedTest & { win: TestWindow })[] = [];
  for (const win of windows) {
    const grade = grades[win.test];
    if (grade == null) continue;
    const e = testEffort(events, win, win.to);
    if (e.answers >= MIN_ANSWERS) graded.push({ ...e, grade, win });
  }
  const raw: Record<number, GradePrediction> = {};
  const out: Record<number, GradePrediction> = {};
  for (const win of windows) {
    const history = graded.filter((h) => h.win.to <= win.from);
    if (!history.length) continue;
    const at = Math.min(now, win.to);
    const sofar = testEffort(events, win, at);
    const daysLeft = Math.max(0, (win.to - Math.max(at, win.from)) / DAY_MS);
    let minutes = sofar.minutes;
    if (daysLeft > 0) {
      // Same point before each past test: how much of its studying was done by then.
      const partial = history.reduce((s, h) => s + effortInWindow(events, h.win.from, h.win.to - daysLeft * DAY_MS).minutes, 0);
      const total = history.reduce((s, h) => s + h.minutes, 0);
      if (partial >= 30 && sofar.minutes > 0) minutes = sofar.minutes * (total / partial);
      else minutes = sofar.minutes + (effortInWindow(events, at - PACE_DAYS * DAY_MS, at).minutes / PACE_DAYS) * daysLeft;
    }
    // Shrink accuracy toward the past average so a handful of early answers cannot swing it.
    const histAcc = history.reduce((s, h) => s + h.acc, 0) / history.length;
    const acc = (sofar.acc * sofar.answers + histAcc * 20) / (sofar.answers + 20);
    const p = predictGrade(history, { acc, answers: sofar.answers, minutes });
    if (!p) continue;
    raw[win.test] = p;

    const misses = windows
      .filter((w) => w.to <= win.from && raw[w.test] && grades[w.test] != null)
      .map((w) => grades[w.test]! - raw[w.test]!.grade);
    const bias = misses.reduce((s, m) => s + m, 0) / (misses.length + CHECK_PRIOR);
    const spread = Math.sqrt((misses.reduce((s, m) => s + (m - bias) ** 2, 0) + CHECK_PRIOR * PRIOR_MISS ** 2) / (misses.length + CHECK_PRIOR));
    const top = Math.max(100, ...history.map((h) => h.grade));
    const grade = Math.max(0, Math.min(top, p.grade + bias));
    out[win.test] = {
      ...p,
      grade,
      low: Math.max(0, grade - Z80 * spread),
      high: Math.min(top, grade + Z80 * spread),
      bias,
      checked: misses.length,
      basis: 'model',
    };
  }
  // Always give every test a prediction: where the model had nothing to go on, make a best-effort estimate.
  for (const win of windows) if (!out[win.test]) out[win.test] = estimateGrade(win, windows, grades, events, now);
  return out;
}

/** Starting guess when there are no grades and no study at all, and how wide it is. */
const PRIOR_GRADE = 75;
const PRIOR_SPREAD = 20;

/**
 * A best-effort prediction for a test the model could not predict. Only earlier tests' grades and answers up to the
 * test day feed it, so entering a test's own grade never moves its estimate. Earlier grades first (the latest counts
 * most), else quiz accuracy so far, else a neutral starting guess; ranges are wide on purpose.
 */
function estimateGrade(win: TestWindow, windows: TestWindow[], grades: Grades, events: AnswerEvent[], now: number): GradePrediction {
  const earlier = windows.filter((w) => w.to <= win.from && grades[w.test] != null).sort((a, b) => a.to - b.to).map((w) => grades[w.test]!);
  const effort = testEffort(events, win, Math.min(now, win.to));
  const top = Math.max(100, ...earlier);
  let grade = PRIOR_GRADE;
  let spread = PRIOR_SPREAD;
  let basis: GradePrediction['basis'] = 'prior';
  if (earlier.length) {
    const weights = earlier.map((_, i) => RECENCY ** i);
    const total = weights.reduce((a, b) => a + b, 0);
    grade = earlier.reduce((sum, g, i) => sum + g * weights[i]!, 0) / total;
    const sd = Math.sqrt(earlier.reduce((sum, g, i) => sum + weights[i]! * (g - grade) ** 2, 0) / total);
    spread = Math.max(PRIOR_MISS + 4, sd); // one grade says little, so never narrower than 12 points
    basis = 'grades';
  } else if (effort.answers >= MIN_ANSWERS) {
    grade = effort.acc;
    spread = 15;
    basis = 'study';
  }
  grade = Math.max(0, Math.min(top, grade));
  return {
    grade,
    low: Math.max(0, grade - Z80 * spread),
    high: Math.min(top, grade + Z80 * spread),
    accEffect: 0,
    effortEffect: 0,
    bias: 0,
    checked: 0,
    effort,
    basis,
  };
}

/** Equal-weight test average with the lowest score dropped, as the course grades it. A lone score is kept. Null for none. */
export function testAverage(scores: number[]): number | null {
  if (!scores.length) return null;
  const sum = scores.reduce((s, g) => s + g, 0);
  return scores.length > 1 ? (sum - Math.min(...scores)) / (scores.length - 1) : sum;
}

/**
 * Score still needed on each ungraded test for all `total` to average `target` once the lowest is dropped,
 * equal weights. Null once every test is graded; zero or below means any score gets there.
 */
export function neededAverage(grades: Grades, total: number, target: number): number | null {
  const scores = Object.values(grades);
  const left = total - scores.length;
  if (left <= 0) return null;
  const sum = scores.reduce((s, g) => s + g, 0);
  if (total < 2) return target * total - sum; // a single test has nothing to drop
  if (!scores.length) return target; // the same score everywhere, so dropping one changes nothing
  const low = Math.min(...scores);
  const kept = target * (total - 1);
  // At or above `low` on the rest drops `low`; below it, one of the new tests is the one dropped.
  if (sum + (left - 1) * low <= kept) return (kept - sum + low) / left;
  return left > 1 ? (kept - sum) / (left - 1) : 0;
}

/** Run by scripts/check-scheduler.mjs. */
export function _forecastSelfCheck(): void {
  const eq = (a: unknown, b: unknown, msg: string): void => {
    if (a !== b) throw new Error(`${msg}: got ${String(a)}, want ${String(b)}`);
  };
  const ok = (v: boolean, msg: string): void => {
    if (!v) throw new Error(msg);
  };
  const t0 = new Date(2026, 0, 10, 12).getTime();
  const exam = t0 + 30 * DAY_MS;

  const good = reviewCard(undefined, Rating.Good, t0);
  let lapsy = good;
  for (let i = 0; i < 8; i++) lapsy = reviewCard(lapsy, Rating.Again, lapsy.due);

  const cards: SrsMap = {
    '5__a__1': good,
    '5__a__2': reviewCard(undefined, Rating.Easy, t0),
    '6__a__1': good, // another chapter: must not leak into chapter 5
    't:cat|gato': good,
    'f:l1/d1': good,
    '5__a__3': lapsy,
  };
  const per = { 5: 6, 6: 0 };

  // Due: reviewed cards due by now only, split by kind; a card never reviewed is new, not due.
  const at = (due: number, extra?: Partial<SrsCard>): SrsCard => ({ ...good, due, ...extra });
  const due = dueCounts(
    {
      '5__a__1': at(t0 - 1),
      '5__a__2': at(t0 + 1),
      't:cat|gato': at(t0),
      't:dog|perro': at(t0 + DAY_MS),
      'f:l1/d1': at(t0 - DAY_MS),
      '5__a__3': at(t0 - 1, { state: State.New, last_review: null }),
    },
    t0,
  );
  eq(due.items, 1, 'one item due, one not yet, one new');
  eq(due.terms, 1, 'a term due exactly now counts, a later one does not');
  eq(due.foundations, 1, 'foundations counted apart');
  eq(due.total, 3, 'total is the sum of kinds');

  // Forecast: recall decays toward the exam, unseen items count as 0, other chapters stay out.
  const now = examForecast(cards, per, [5], t0, t0);
  const ahead = examForecast(cards, per, [5], exam, t0);
  ok(ahead.recall < now.recall, `exam-day recall ${ahead.recall} is below today's ${now.recall}`);
  eq(ahead.seen, 3, 'three chapter-5 cards seen');
  eq(ahead.total, 6, 'the item universe is the denominator');
  const sum = [cards['5__a__1']!, cards['5__a__2']!, lapsy].reduce((s, c) => s + retrievabilityAt(c, exam), 0);
  ok(Math.abs(ahead.recall - sum / 6) < 1e-12, 'unseen items count as 0');
  eq(now.atRisk, 0, 'nothing is at risk on the day it was reviewed');
  ok(examForecast(cards, per, [5], t0 + 400 * DAY_MS, t0).atRisk > 0, 'old reviews fall under the risk line');
  const empty = examForecast({}, {}, [7], exam, t0);
  eq(empty.recall, 0, 'no items, no NaN');
  eq(empty.total, 0, 'no items');
  ok(examForecast(cards, { 5: 1 }, [5], t0, t0).recall <= 1, 'more seen cards than items never exceeds 100%');
  eq(examForecast(cards, per, [5], t0 - 9 * DAY_MS, t0).recall, now.recall, 'a past exam reports recall as of now');

  // Curve: one point a day, first is now, last is the exam-day number, never rising.
  const points = curve(cards, per, [5], t0, exam);
  eq(points.length, 31, 'a point per day, both ends included');
  eq(points[0]!.t, t0, 'starts at fromMs');
  eq(points[30]!.t, exam, 'ends on exam day');
  eq(points[30]!.r, ahead.recall, 'the curve ends on the forecast');
  ok(points.every((p, i) => i === 0 || p.r <= points[i - 1]!.r), 'recall only decays without reviews');
  eq(curve(cards, per, [5], exam, t0).length, 0, 'no curve for a past exam');

  // Leeches: threshold, and worst first.
  const worse = { ...lapsy, lapses: 12 };
  const leech = leeches({ ...cards, '5__a__4': worse });
  eq(leech.map((l) => l.id).join(), '5__a__4,5__a__3', 'worst first, only 8+ lapses');
  eq(leeches(cards, 9).length, 0, 'the threshold is a parameter');

  // Grades: a line needs two points; the needed average spreads the gap over the tests left.
  eq(gradeTrend({ 1: 75 }), null, 'one grade has no trend');
  const trend = gradeTrend({ 1: 75, 2: 77 })!;
  eq(trend.slope, 2, 'two points per test');
  eq(trend.at(3), 79, 'extends the line');
  ok(Math.abs(gradeTrend({ 1: 70, 3: 80, 4: 90 })!.slope - 45 / 7) < 1e-12, 'least squares, gaps allowed');
  ok(Math.abs(neededAverage({ 1: 75, 2: 77 }, 7, 80)! - 80.6) < 1e-12, 'drops the 75: (480 - 152 + 75) / 5');
  eq(neededAverage({ 1: 100, 2: 100 }, 4, 80), 40, 'a low new score is the one dropped: 100, 100, 40, 40');
  eq(neededAverage({ 1: 90, 2: 90 }, 3, 80), 0, 'last test can be dropped entirely: locked in');
  eq(neededAverage({ 1: 90, 2: 90 }, 3, 95), 100, 'last test must beat a 90 to replace it');
  eq(neededAverage({}, 5, 85), 85, 'no grades yet: the target itself');
  eq(neededAverage({ 1: 80 }, 1, 90), null, 'nothing left to take');
  eq(testAverage([]), null, 'no grades, no average');
  eq(testAverage([70]), 70, 'a lone grade is kept');
  eq(testAverage([60, 80, 90]), 85, 'the lowest is dropped');

  // Prediction: anchored on past grades, moved by accuracy and study time versus those tests.
  eq(predictGrade([], { acc: 80, answers: 50, minutes: 100 }), null, 'no graded tests, no prediction');
  const base = { grade: 80, acc: 80, answers: 100, minutes: 300 };
  const next = base;
  const same = predictGrade([base], next)!;
  ok(Math.abs(same.grade - 80) < 1e-9, 'same effort, same grade');
  const better = predictGrade([base], { ...next, acc: 90 })!;
  ok(Math.abs(better.accEffect - 5) < 1e-9, 'ten more accuracy points add the prior 0.5 each');
  ok(predictGrade([base], { ...next, minutes: 600 })!.grade > 80, 'studying more raises it');
  ok(predictGrade([base], { ...next, minutes: 30 })!.grade < 80, 'studying far less lowers it');
  eq(predictGrade([base], { ...next, acc: 200 })!.grade, 86, 'with one past test, study effects stay within 6 points');
  eq(predictGrade([{ ...base, grade: 98 }], { ...next, acc: 100 })!.grade, 100, 'never above 100 without a past grade above it');
  const last = predictGrade([{ ...base, grade: 60 }, { ...base, grade: 90 }], base)!;
  ok(last.grade > 75, 'the latest test weighs more than the earlier one');
  // Own history overrides the prior: accuracy clearly drives this learner's grades much harder than 0.5/pt.
  const hist = [60, 70, 80, 90].map((grade, i) => ({ grade, acc: 60 + 5 * i, answers: 100, minutes: 300 }));
  const steep = predictGrade(hist, { acc: 85, answers: 100, minutes: 300 })!;
  ok(steep.accEffect > 0.5 * (85 - 71), 'accuracy slope learned from history exceeds the 0.5 prior');
  // Better accuracy never predicts lower, even when past tests happened to pair them the other way.
  const odd = [90, 80, 70].map((grade, i) => ({ grade, acc: 60 + 10 * i, answers: 100, minutes: 300 }));
  ok(predictGrade(odd, { acc: 95, answers: 100, minutes: 300 })!.accEffect >= 0, 'accuracy slope never negative');

  // Windows: a graded test with study data yields predictions for the others; an unstudied one yields none.
  const evs = (day: number, n: number, okEvery: number, c?: number): AnswerEvent[] =>
    Array.from({ length: n }, (_, i) => ({ t: t0 + day * DAY_MS + i * 60_000, s: 'quiz' as const, ok: i % okEvery !== 0, ...(c == null ? {} : { c }) }));
  const wins: TestWindow[] = [
    { test: 1, from: t0 - 1, to: t0 + 10 * DAY_MS },
    { test: 2, from: t0 + 10 * DAY_MS, to: t0 + 30 * DAY_MS },
  ];
  // No study data: still a best-effort estimate for every test (from the earlier grade, or a starting guess).
  const bare = predictTests({ 1: 80 }, wins, [], t0 + 12 * DAY_MS);
  ok(bare[1]?.basis === 'prior' && bare[2]?.basis === 'grades' && Math.abs(bare[2]!.grade - 80) < 1e-9, 'no study data: prior for test 1, its grade for test 2');
  ok(Object.values(predictTests({}, wins, [], t0)).every((p) => p.basis === 'prior' && p.low < p.grade && p.grade < p.high), 'no grades, no study: a wide prior for every test');
  const preds = predictTests({ 1: 80 }, wins, [...evs(1, 40, 5), ...evs(12, 40, 2)], t0 + 14 * DAY_MS);
  ok(preds[2]?.basis === 'model' && preds[1]?.basis !== 'model', 'test 2 predicted from test 1 by the model; test 1 has nothing before it');
  ok(preds[2]!.accEffect < 0, 'accuracy fell from 80% to 50%, so the prediction falls');
  eq(preds[2]!.checked, 0, 'nothing to check yet');
  ok(Math.abs(preds[2]!.high - preds[2]!.low - 2 * Z80 * PRIOR_MISS) < 1e-9, 'unchecked: 80% range from the prior miss');
  // Entering test 2's grade keeps its prediction as it was, at any later time.
  const after = predictTests({ 1: 80, 2: 95 }, wins, [...evs(1, 40, 5), ...evs(12, 40, 2)], t0 + 40 * DAY_MS);
  const before = predictTests({ 1: 80 }, wins, [...evs(1, 40, 5), ...evs(12, 40, 2)], t0 + 40 * DAY_MS);
  ok(after[2] !== undefined && Math.abs(after[2]!.grade - before[2]!.grade) < 1e-9, 'a grade never erases or moves its own prediction');

  // Track record: predictions that kept running low lift the next one, and the range follows the misses.
  const w6: TestWindow[] = Array.from({ length: 6 }, (_, i) => ({ test: i + 1, from: t0 + i * 14 * DAY_MS, to: t0 + (i + 1) * 14 * DAY_MS }));
  const flat = w6.flatMap((_, i) => evs(i * 14 + 2, 40, 5));
  const low = predictTests({ 1: 70, 2: 80, 3: 70, 4: 80, 5: 70 }, w6, flat, t0 + 100 * DAY_MS);
  ok(low[6]!.checked === 4, 'tests 2-5 are checked against their grades');
  const steady = predictTests({ 1: 75, 2: 75, 3: 75, 4: 75, 5: 75 }, w6, flat, t0 + 100 * DAY_MS);
  ok(low[6]!.high - low[6]!.low > steady[6]!.high - steady[6]!.low, 'bigger misses, wider range');
  const rising = predictTests({ 1: 70, 2: 80, 3: 85, 4: 90, 5: 95 }, w6, flat, t0 + 100 * DAY_MS);
  ok(rising[6]!.bias > 0, 'predictions that ran low push the next one up');

  // Accuracy comes from the test's own chapters once there are enough of them.
  const wc: TestWindow[] = wins.map((w, i) => ({ ...w, chapters: [i + 1] }));
  const own = predictTests({ 1: 80 }, wc, [...evs(1, 40, 5, 1), ...evs(12, 40, 2, 9), ...evs(13, 40, 5, 2)], t0 + 14 * DAY_MS);
  ok(Math.abs(own[2]!.effort.acc - 80) < 1e-9, 'other chapters\' answers do not set this test\'s accuracy');

  // Studying for an upcoming test projects from how past tests went at the same point.
  const pre: AnswerEvent[] = [...evs(1, 20, 5), ...evs(9, 60, 5)]; // test 1: a third of the work 9+ days out
  const mid = predictTests({ 1: 80 }, wins, [...pre, ...evs(12, 20, 5)], t0 + 21 * DAY_MS);
  const projected = mid[2]!.effort.minutes;
  const sofarMin = effortInWindow([...pre, ...evs(12, 20, 5)], wins[1]!.from, t0 + 21 * DAY_MS).minutes;
  ok(projected > 2 * sofarMin, 'minutes so far scaled up the way past tests ramped up');
}
