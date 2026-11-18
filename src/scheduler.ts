import { fsrs, Rating, State, type Card, type Grade } from 'ts-fsrs';

/**
 * FSRS-6 memory state for one study item: ts-fsrs' `Card` minus the deprecated `elapsed_days`, with
 * dates as epoch millis so Firestore and node scripts take it as-is. This is the one scheduler for
 * every study mode; nothing else in the app computes an interval.
 */
export interface SrsCard {
  due: number;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  learning_steps: number;
  /** Total reviews. */
  reps: number;
  /** Times a known item was forgotten. A first-ever miss is not a lapse. */
  lapses: number;
  state: State;
  /** Epoch millis of the last review, null until the first. */
  last_review: number | null;
}

export type SrsMap = Record<string, SrsCard>;

/** Pre-FSRS SM-2 record. Still sitting in `users/{uid}/srs/{chapter}` until an item is next reviewed. */
export interface LegacyRecord {
  ease: number;
  interval: number;
  due: number;
  reps: number;
  lapses: number;
}

const DAY_MS = 86_400_000;

/**
 * Card ids, one per thing a learner can remember. A quiz question and a game item are the same card
 * (the quiz's `${sectionId}__${number}` key with its chapter in front), so answering either reviews it.
 * Term cards ignore the folder: a word is one memory however many classes list it.
 */
export const itemCardId = (chapter: number, sectionId: string, number: number): string => `${chapter}__${sectionId}__${number}`;
export const termCardId = (term: string, meaning: string): string => `t:${term.toLowerCase()}|${meaning.toLowerCase()}`;
export const drillCardId = (lessonId: string, drillId: string): string => `f:${lessonId}/${drillId}`;

// Day-based, no minute-scale learning steps: nothing here re-asks a card between sessions except
// the game's own in-session requeue. Fuzz stays off so schedules are deterministic and testable.
const scheduler = fsrs({ enable_short_term: false });

export function newCard(now = Date.now()): SrsCard {
  return { due: now, stability: 0, difficulty: 0, scheduled_days: 0, learning_steps: 0, reps: 0, lapses: 0, state: State.New, last_review: null };
}

const toFsrs = (c: SrsCard): Card => ({
  ...c,
  elapsed_days: 0,
  due: new Date(c.due),
  last_review: c.last_review === null ? undefined : new Date(c.last_review),
});

const fromFsrs = (c: Card): SrsCard => ({
  due: c.due.getTime(),
  stability: c.stability,
  difficulty: c.difficulty,
  scheduled_days: c.scheduled_days,
  learning_steps: c.learning_steps,
  reps: c.reps,
  lapses: c.lapses,
  state: c.state,
  last_review: c.last_review ? c.last_review.getTime() : null,
});

/**
 * FSRS needs Again/Hard/Good/Easy. This app never asks the learner for one: self-rated difficulty is
 * the weakest signal in a spaced system. Rating is derived from what happened instead. A slow correct
 * answer is a weaker memory than a fast one; latency over 30 s is idle time, not retrieval, so it
 * counts as plain Good. `elaborated` is the game's deeper generative retrieval and earns Easy.
 */
export function ratingOf(correct: boolean, latencyMs?: number, elaborated = false): Grade {
  if (!correct) return Rating.Again;
  if (elaborated) return Rating.Easy;
  if (latencyMs === undefined || latencyMs > 30_000) return Rating.Good;
  return latencyMs < 4000 ? Rating.Easy : latencyMs < 8000 ? Rating.Good : Rating.Hard;
}

export function reviewCard(card: SrsCard | undefined, grade: Grade, now = Date.now()): SrsCard {
  return fromFsrs(scheduler.next(toFsrs(card ?? newCard(now)), now, grade).card);
}

/** Probability of recall at `when`, which may be in the future. 0 for an item never reviewed. */
export function retrievabilityAt(card: SrsCard | undefined, when = Date.now()): number {
  return card ? scheduler.get_retrievability(toFsrs(card), when, false) : 0;
}

export function isDue(card: SrsCard | undefined, now = Date.now()): boolean {
  return !card || card.due <= now;
}

/**
 * Cards in `after` that are not the same object as in `before`: what a session actually reviewed
 * (`reviewCard` always returns a new object). Saving only these keeps a whole-chapter copy from
 * rewriting untouched cards, and from overwriting a newer review made elsewhere in the meantime.
 */
export function changedCards(before: SrsMap, after: SrsMap): SrsMap {
  return Object.fromEntries(Object.entries(after).filter(([id, card]) => card !== before[id]));
}

// ponytail: linear guess at difficulty from ease; real reviews replace it after the first FSRS review.
export function fromLegacy(r: LegacyRecord): SrsCard {
  const reviewed = r.interval > 0;
  return {
    due: r.due,
    stability: Math.max(0.5, r.interval),
    difficulty: Math.min(10, Math.max(1, 10 - (r.ease - 1.3) * 3.5)),
    scheduled_days: r.interval,
    learning_steps: 0,
    reps: r.reps + r.lapses,
    lapses: r.lapses,
    state: reviewed ? State.Review : State.New,
    last_review: reviewed ? r.due - r.interval * DAY_MS : null,
  };
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** A stored record in either shape, as an SrsCard. Undefined when it is neither. */
export function parseCard(v: unknown): SrsCard | undefined {
  const r = v as Record<string, unknown> | null;
  if (!r || typeof r !== 'object') return undefined;
  if (num(r.stability)) {
    const ok = [r.due, r.difficulty, r.scheduled_days, r.learning_steps, r.reps, r.lapses, r.state].every(num);
    if (!ok) return undefined;
    // ts-fsrs throws (or returns NaN retrievability) for these, which would freeze the card forever: an
    // unknown state, a reviewed card with no last_review, or a non-positive memory state.
    const reviewed = r.state !== State.New;
    if (r.state !== State.New && r.state !== State.Learning && r.state !== State.Review && r.state !== State.Relearning) return undefined;
    if (reviewed && (!num(r.last_review) || (r.stability as number) <= 0 || (r.difficulty as number) < 1)) return undefined;
    // A last review in the future (device clock was ahead) makes ts-fsrs throw; the present is the safe reading.
    const last = num(r.last_review) ? Math.min(r.last_review, Date.now()) : null;
    return { ...(r as unknown as SrsCard), last_review: last };
  }
  if ([r.ease, r.interval, r.due, r.reps, r.lapses].every(num)) return fromLegacy(r as unknown as LegacyRecord);
  return undefined;
}

/** Run by scripts/check-scheduler.mjs. */
export function _schedulerSelfCheck(): void {
  const eq = (a: unknown, b: unknown, msg: string): void => {
    if (a !== b) throw new Error(`${msg}: got ${String(a)}, want ${String(b)}`);
  };
  const ok = (v: boolean, msg: string): void => {
    if (!v) throw new Error(msg);
  };
  const t0 = new Date(2026, 0, 10, 12).getTime();

  eq(ratingOf(false, 1000), Rating.Again, 'wrong is Again');
  eq(ratingOf(true, 3000), Rating.Easy, 'fast correct is Easy');
  eq(ratingOf(true, 6000), Rating.Good, 'mid correct is Good');
  eq(ratingOf(true, 12_000), Rating.Hard, 'slow correct is Hard');
  eq(ratingOf(true, 120_000), Rating.Good, 'idle latency is discarded, not punished');
  eq(ratingOf(true, undefined), Rating.Good, 'no latency is Good');
  eq(ratingOf(true, 20_000, true), Rating.Easy, 'elaborating is Easy at any latency');

  const seen = reviewCard(undefined, Rating.Good, t0);
  const before = { a: seen, b: seen };
  const changed = changedCards(before, { a: seen, b: reviewCard(seen, Rating.Good, t0 + DAY_MS), c: seen });
  eq(Object.keys(changed).join(), 'b,c', 'changedCards keeps re-reviewed and new cards, drops untouched ones');

  ok(isDue(undefined, t0), 'an unseen item is due');
  eq(retrievabilityAt(undefined, t0), 0, 'an unseen item has no retrievability');

  // Reviews spaced by their own interval must keep growing it.
  let card = reviewCard(undefined, Rating.Good, t0);
  eq(card.state, State.Review, 'first review graduates (day-based scheduler)');
  eq(card.reps, 1, 'reps counts reviews');
  ok(card.due > t0, 'a passed card is due later');
  let now = t0;
  let last = card.scheduled_days;
  for (let i = 0; i < 3; i++) {
    now = card.due;
    card = reviewCard(card, Rating.Good, now);
    ok(card.scheduled_days > last, `interval grows on review ${i + 2}`);
    last = card.scheduled_days;
  }

  // The forecast rests on this: retrievability must fall as `when` moves into the future.
  const r0 = retrievabilityAt(card, now);
  const r30 = retrievabilityAt(card, now + 30 * DAY_MS);
  const r90 = retrievabilityAt(card, now + 90 * DAY_MS);
  ok(r0 > r30 && r30 > r90, `retrievability decays into the future: ${r0} ${r30} ${r90}`);

  const lapsed = reviewCard(card, Rating.Again, now + 5 * DAY_MS);
  eq(lapsed.lapses, card.lapses + 1, 'Again on a known card is a lapse');
  ok(lapsed.scheduled_days < card.scheduled_days, 'a lapse shortens the interval');
  eq(reviewCard(undefined, Rating.Again, t0).lapses, 0, 'a first-ever miss is not a lapse');

  const legacy = fromLegacy({ ease: 2.5, interval: 6, due: t0 + 6 * DAY_MS, reps: 2, lapses: 0 });
  eq(legacy.state, State.Review, 'a reviewed legacy record is Review');
  eq(legacy.last_review, t0, 'legacy last review = due - interval');
  ok(retrievabilityAt(legacy, t0 + 6 * DAY_MS) < 1, 'legacy record decays');
  eq(fromLegacy({ ease: 2.5, interval: 0, due: t0, reps: 0, lapses: 0 }).state, State.New, 'a fresh legacy record is New');

  eq(parseCard({ ease: 2.5, interval: 6, due: t0, reps: 2, lapses: 0 })?.state, State.Review, 'parse accepts legacy');
  eq(parseCard(JSON.parse(JSON.stringify(card)))?.stability, card.stability, 'parse round-trips a card through JSON');
  eq(parseCard({ ...card, last_review: null }), undefined, 'parse rejects a reviewed card with no last_review');
  eq(parseCard('nope'), undefined, 'parse rejects junk');
  eq(parseCard({ ...card, state: 9 }), undefined, 'parse rejects an unknown state');
  eq(parseCard({ ...card, stability: -1 }), undefined, 'parse rejects a negative stability');
  eq(parseCard({ ...card, difficulty: 0 }), undefined, 'parse rejects a difficulty below 1');
  const future = parseCard({ ...card, last_review: Date.now() + 30 * DAY_MS });
  ok(!!future && future.last_review !== null && future.last_review <= Date.now(), 'parse clamps a future last_review to now');
  ok(retrievabilityAt(future) > 0, 'a clamped card can still be scheduled and scored');
  ok(reviewCard(future, Rating.Good) !== undefined, 'a clamped card can still be reviewed');
}
