import { arrayUnion, collection, doc, getDocs, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { type AnswerEvent, dayKey, type StudySource } from './studyStats';

/**
 * One doc per local day, `users/{uid}/studyEvents/{YYYY-MM-DD}`, holding that day's answer events.
 * Events are buffered and written in one batched arrayUnion, so studying costs roughly one write per
 * FLUSH_MS instead of one per answer. Covered by the existing `users/{uid}/**` rule.
 */
const FLUSH_MS = 10_000;

let uid: string | null = null;
let pending: AnswerEvent[] = [];
let timer: number | undefined;

export function setStudyUser(next: string | null): void {
  if (uid && uid !== next) flush();
  uid = next;
}

/** The signed-in user this session logs and schedules for, null when signed out. */
export const getStudyUser = (): string | null => uid;

/** Queue one study event. Cheap and synchronous; the write happens later. */
function queueStudyEvent(event: Omit<AnswerEvent, 't'>): void {
  if (!uid) return;
  pending.push({ ...Object.fromEntries(Object.entries(event).filter(([, v]) => v !== undefined)), t: Date.now() } as AnswerEvent);
  timer ??= window.setTimeout(flush, FLUSH_MS);
}

/** Records one answer without blocking the interaction. */
export function logAnswer(event: Omit<AnswerEvent, 't' | 'activity'>): void {
  queueStudyEvent(event);
}

/** Records a flashcard flip as study activity without counting it as an answer. */
export function logStudyActivity(source: StudySource = 'cards'): void {
  queueStudyEvent({ s: source, ok: true, activity: true });
}

export function flush(): void {
  window.clearTimeout(timer);
  timer = undefined;
  if (!uid || !pending.length) return;
  const batch = pending;
  const owner = uid;
  pending = [];
  const byDay = new Map<string, AnswerEvent[]>();
  for (const e of batch) byDay.set(dayKey(e.t), [...(byDay.get(dayKey(e.t)) ?? []), e]);
  for (const [day, events] of byDay) {
    setDoc(doc(db, 'users', owner, 'studyEvents', day), { events: arrayUnion(...events) }, { merge: true }).catch((err) => {
      console.error('Failed to save study events', err);
      if (uid !== owner) return;
      pending.push(...events); // arrayUnion is idempotent, so a retry cannot duplicate
      timer ??= window.setTimeout(flush, FLUSH_MS);
    });
  }
}

// Leaving the page or the route must not strand buffered answers.
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush());
window.addEventListener('pagehide', flush);
window.addEventListener('hashchange', flush);

let legacyCache: { uid: string; events: Promise<AnswerEvent[]> } | null = null;

/**
 * Quiz answers from before events were logged, rebuilt from the progress docs the menu already reads.
 * Each stored answer keeps only its latest timestamp, so this is an approximation of older history.
 */
function legacyEvents(owner: string): Promise<AnswerEvent[]> {
  if (legacyCache?.uid === owner) return legacyCache.events;
  const events = getDocs(collection(db, 'users', owner, 'progress')).then((snap) => {
    const out: AnswerEvent[] = [];
    for (const item of snap.docs) {
      const data = item.data();
      const chapter = Number(item.id);
      // saveChapterProgress mirrors the active attempt into `answers`, so read that only when there are no attempts.
      const sets: unknown[] = Array.isArray(data.attempts) && data.attempts.length ? data.attempts.map((a: { answers?: unknown }) => a?.answers) : [data.answers];
      for (const answers of sets) {
        if (!answers || typeof answers !== 'object') continue;
        for (const [k, rec] of Object.entries(answers as Record<string, { updatedAt?: unknown; correct?: unknown; wordAnalysisPartial?: unknown }>)) {
          if (typeof rec?.updatedAt === 'number' && !Array.isArray(rec.wordAnalysisPartial)) out.push({ t: rec.updatedAt, s: 'quiz', ok: Boolean(rec.correct), c: chapter, k });
        }
      }
    }
    return out;
  });
  legacyCache = { uid: owner, events };
  events.catch(() => { legacyCache = null; });
  return events;
}

/**
 * Live feed of every answer event: calls `onChange` with the full list now and again whenever any
 * device writes new events. Returns the unsubscribe; call it when leaving the page.
 */
export function watchStudyEvents(onChange: (events: AnswerEvent[]) => void): () => void {
  const owner = uid;
  if (!owner) return () => {};
  flush();
  const logged = new Map<string, AnswerEvent[]>();
  let legacy: AnswerEvent[] = [];
  let stopped = false;
  let emitTimer: number | undefined;
  const emit = (): void => {
    if (stopped) return;
    const all = [...logged.values()].flat();
    const start = all.reduce((min, e) => Math.min(min, e.t), Infinity);
    onChange([...legacy.filter((e) => e.t < start), ...all].filter((e) => String(e.s) !== 'game'));
  };
  const scheduleEmit = (): void => {
    emitTimer ??= window.setTimeout(() => { emitTimer = undefined; emit(); }, 200);
  };
  const stopSnapshot = onSnapshot(
    collection(db, 'users', owner, 'studyEvents'),
    (snap) => {
      for (const change of snap.docChanges()) {
        if (change.type === 'removed') logged.delete(change.doc.id);
        else logged.set(change.doc.id, (change.doc.data().events as AnswerEvent[] | undefined) ?? []);
      }
      scheduleEmit();
    },
    (err) => console.error('Study events listener failed', err),
  );
  legacyEvents(owner).then((events) => { legacy = events; scheduleEmit(); }).catch((err) => console.error('Failed to load quiz history', err));
  return () => {
    stopped = true;
    window.clearTimeout(emitTimer);
    stopSnapshot();
  };
}
