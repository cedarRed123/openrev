/** Pure study analytics over answer events. No Firebase, so `node scripts/check-study-stats.mjs` can import it. */

export const IDLE_MS = 5 * 60_000;

export type StudySource = 'quiz' | 'cards' | 'learn' | 'match' | 'test' | 'write' | 'foundations';

export interface AnswerEvent {
  /** Epoch ms of the answer or activity signal. */
  t: number;
  s: StudySource;
  ok: boolean;
  /** Card flip timestamp; contributes study time but not answer counts or accuracy. */
  activity?: true;
  /** Chapter number (quiz answers only). */
  c?: number;
  /** Stable id of the thing answered (question key, card id, item id). */
  k?: string;
  /** Class (folder) id, set for flashcard and Learn answers, which have no chapter. */
  f?: string;
  /** Scheduler card id (see src/srsStore.ts). With `r` and `ms` this is the review log a later FSRS optimizer trains on. */
  i?: string;
  /** FSRS rating given to the scheduler: 1 Again, 2 Hard, 3 Good, 4 Easy. */
  r?: number;
  /** Retrieval latency in ms, when the mode can measure it. */
  ms?: number;
}

export const UNFILED_CLASS = '__unfiled__';

/**
 * Which class (folder) an answer belongs to. Chapter answers follow wherever the chapter is filed
 * *now*, so moving a chapter moves their history.
 */
export function eventClass(e: AnswerEvent, folderOfChapter: (chapter: number) => string | undefined): string {
  if (e.f) return e.f;
  const chapter = e.c;
  return (chapter !== undefined && Number.isFinite(chapter) ? folderOfChapter(chapter) : undefined) ?? UNFILED_CLASS;
}

export interface Session {
  start: number;
  end: number;
  /** Counted study time: sum of gaps between consecutive study events, each at most IDLE_MS. */
  ms: number;
  n: number;
  ok: number;
}

export interface Bucket {
  n: number;
  ok: number;
  ms: number;
}

export interface StudyStats {
  totals: Bucket & { sessions: number; activeDays: number; streak: number; bestStreak: number; msPerAnswer: number };
  /** Local-date keys (YYYY-MM-DD), ascending. */
  days: string[];
  byDay: Record<string, Bucket>;
  /** [weekday 0=Sun][hour] answer counts and correct counts. */
  byHour: { n: number[][]; ok: number[][] };
  bySource: Record<string, Bucket>;
  byChapter: Record<number, Bucket>;
  /** Items answered at least twice, worst miss rate first. */
  hardest: { c?: number; k: string; s: StudySource; n: number; miss: number }[];
  sessions: Session[];
  /** Answers still inside the idle window right now, otherwise null. */
  live: { start: number; last: number; n: number; ms: number } | null;
}

export function dayKey(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const bucket = (): Bucket => ({ n: 0, ok: 0, ms: 0 });

/** The local calendar day before `key`. Built from parts so DST never skips or repeats a day. */
function previousDay(key: string): string {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return dayKey(new Date(y, m - 1, d - 1).getTime());
}

/**
 * Time only counts between study events made at most IDLE_MS apart; a trailing idle stretch is
 * never counted. Activity events contribute time without affecting answer metrics. Events need not be sorted.
 */
export function computeStats(events: AnswerEvent[], now = Date.now()): StudyStats {
  const sorted = [...events].sort((a, b) => a.t - b.t);
  const stats: StudyStats = {
    totals: { ...bucket(), sessions: 0, activeDays: 0, streak: 0, bestStreak: 0, msPerAnswer: 0 },
    days: [],
    byDay: {},
    byHour: { n: Array.from({ length: 7 }, () => Array(24).fill(0)), ok: Array.from({ length: 7 }, () => Array(24).fill(0)) },
    bySource: {},
    byChapter: {},
    hardest: [],
    sessions: [],
    live: null,
  };
  const items = new Map<string, { c?: number; k: string; s: StudySource; n: number; miss: number }>();
  let session: Session | null = null;
  let gaps = 0;
  const closeSession = (): void => {
    if (session && (session.n > 1 || session.ms > 0)) stats.sessions.push(session);
    session = null;
  };

  for (const e of sorted) {
    const activity = e.activity === true;
    const day = dayKey(e.t);
    const d = (stats.byDay[day] ??= bucket());
    const src = (stats.bySource[e.s] ??= bucket());
    if (!activity) {
      for (const b of [stats.totals, d, src]) {
        b.n++;
        if (e.ok) b.ok++;
      }
      if (e.c !== undefined) {
        const ch = (stats.byChapter[e.c] ??= bucket());
        ch.n++;
        if (e.ok) ch.ok++;
      }
      const date = new Date(e.t);
      stats.byHour.n[date.getDay()]![date.getHours()]!++;
      if (e.ok) stats.byHour.ok[date.getDay()]![date.getHours()]!++;
      if (e.k !== undefined) {
        const id = `${e.s}|${e.c ?? ''}|${e.k}`;
        const item = items.get(id) ?? { ...(e.c !== undefined ? { c: e.c } : {}), k: e.k, s: e.s, n: 0, miss: 0 };
        item.n++;
        if (!e.ok) item.miss++;
        items.set(id, item);
      }
    }

    const prev: number | undefined = session?.end;
    if (session && prev !== undefined && e.t - prev <= IDLE_MS) {
      const gap = e.t - prev;
      gaps++;
      session.ms += gap;
      session.end = e.t;
      if (!activity) {
        session.n++;
        if (e.ok) session.ok++;
      }
      for (const b of [stats.totals, d, src]) b.ms += gap;
      if (!activity && e.c !== undefined) stats.byChapter[e.c]!.ms += gap;
    } else {
      closeSession();
      session = { start: e.t, end: e.t, ms: 0, n: activity ? 0 : 1, ok: !activity && e.ok ? 1 : 0 };
    }
  }
  const tail = session as Session | null;
  if (tail && now - tail.end <= IDLE_MS) stats.live = { start: tail.start, last: tail.end, n: tail.n, ms: tail.ms };
  closeSession();

  stats.days = Object.keys(stats.byDay).sort();
  stats.totals.sessions = stats.sessions.length;
  stats.totals.activeDays = stats.days.length;
  stats.totals.msPerAnswer = gaps ? stats.totals.ms / gaps : 0;
  stats.hardest = [...items.values()]
    .filter((i) => i.n >= 2 && i.miss > 0)
    .sort((a, b) => b.miss / b.n - a.miss / a.n || b.n - a.n)
    .slice(0, 10);

  // Streaks count consecutive calendar days with study activity; today may still be empty.
  let run = 0;
  let prevDay: string | null = null;
  for (const day of stats.days) {
    run = prevDay && previousDay(day) === prevDay ? run + 1 : 1;
    stats.totals.bestStreak = Math.max(stats.totals.bestStreak, run);
    prevDay = day;
  }
  const today = dayKey(now);
  stats.totals.streak = prevDay === today || prevDay === previousDay(today) ? run : 0;
  return stats;
}

/** The counted-time rule and streaks, asserted. Run by scripts/check-study-stats.mjs. */
export function _studyStatsSelfCheck(): void {
  const M = 60_000;
  const base = new Date(2026, 0, 10, 12, 0, 0).getTime();
  const ev = (min: number, ok = true, s: StudySource = 'quiz'): AnswerEvent => ({ t: base + min * M, s, ok, c: 1, k: `q${min}` });
  const eq = (a: unknown, b: unknown, msg: string): void => {
    if (a !== b) throw new Error(`${msg}: got ${String(a)}, want ${String(b)}`);
  };

  // A lone answer counts nothing.
  eq(computeStats([ev(0)], base).totals.ms, 0, 'lone answer');
  eq(computeStats([ev(0)], base).sessions.length, 0, 'lone session');
  // Two answers 3 min apart: 3 min counted.
  eq(computeStats([ev(0), ev(3)], base + 3 * M).totals.ms, 3 * M, 'pair');
  // 5 min exactly still counts, 5 min + 1 ms starts a new session and counts nothing.
  eq(computeStats([ev(0), ev(5)], base).totals.ms, 5 * M, 'edge 5min');
  eq(computeStats([ev(0), { ...ev(5), t: base + 5 * M + 1 }], base).totals.ms, 0, 'over 5min');
  const flip = (min: number): AnswerEvent => ({ ...ev(min), s: 'cards', activity: true });
  const flips = computeStats([flip(0), flip(4)], base + 4 * M);
  eq(flips.totals.ms, 4 * M, 'card flip time');
  eq(flips.totals.n, 0, 'card flips are not answers');
  eq(flips.bySource.cards?.n, 0, 'card flips do not inflate answer count');
  eq(flips.sessions.length, 1, 'activity-only session');
  for (const source of ['learn', 'match', 'test', 'write'] as const) {
    const activity = computeStats([{ ...flip(0), s: source }, { ...flip(4), s: source }], base + 4 * M);
    eq(activity.bySource[source]?.ms, 4 * M, `${source} activity time`);
    eq(activity.totals.n, 0, `${source} activity is not an answer`);
  }
  eq(computeStats([flip(0), flip(6)], base + 6 * M).totals.ms, 0, 'card idle over 5min');
  const resumed = computeStats([flip(0), flip(6), flip(10)], base + 10 * M);
  eq(resumed.totals.ms, 4 * M, 'card time resumes after idle');
  eq(resumed.sessions[0]?.start, base + 6 * M, 'idle starts a new session');
  const flipAndAnswer = computeStats([flip(0), { ...ev(4), s: 'cards' }], base + 4 * M);
  eq(flipAndAnswer.totals.n, 1, 'answer count with card activity');
  eq(flipAndAnswer.totals.ms, 4 * M, 'time with card activity');
  // Trailing idle time is never counted: 0,2,4 then silence.
  const s = computeStats([ev(0), ev(2), ev(4)], base + 60 * M);
  eq(s.totals.ms, 4 * M, 'trailing idle scrapped');
  eq(s.live, null, 'not live after idle');
  // Still live inside the window.
  eq(computeStats([ev(0), ev(2)], base + 4 * M).live?.n, 2, 'live inside window');
  // Two sessions on one day, unsorted input.
  const two = computeStats([ev(30), ev(0), ev(2), ev(31)], base + 90 * M);
  eq(two.sessions.length, 2, 'two sessions');
  eq(two.totals.ms, 3 * M, 'two sessions ms');
  // Accuracy + hardest: same item missed twice out of three.
  const rep = computeStats([{ ...ev(0), k: 'x', ok: false }, { ...ev(1), k: 'x', ok: false }, { ...ev(2), k: 'x' }], base + 2 * M);
  eq(rep.hardest[0]?.miss, 2, 'hardest misses');
  eq(rep.totals.ok, 1, 'ok count');
  // Streak: 3 consecutive days ending today.
  const day = (n: number): AnswerEvent => ({ t: base + n * 864e5, s: 'cards', ok: true });
  const st = computeStats([day(-2), day(-1), day(0), day(-10)], base);
  eq(st.totals.streak, 3, 'streak');
  eq(st.totals.bestStreak, 3, 'best streak');
  // Class attribution: explicit folder wins, then chapter, else unfiled.
  const of = (c: number): string | undefined => (c === 7 ? 'kin' : undefined);
  eq(eventClass({ t: 0, s: 'cards', ok: true, f: 'med' }, of), 'med', 'class from folder');
  eq(eventClass({ t: 0, s: 'quiz', ok: true, c: 7 }, of), 'kin', 'class from chapter');
  eq(eventClass({ t: 0, s: 'quiz', ok: true, c: 9 }, of), UNFILED_CLASS, 'unfiled chapter');
  eq(eventClass({ t: 0, s: 'learn', ok: true, k: 'x' }, of), UNFILED_CLASS, 'unfiled learn');
}
