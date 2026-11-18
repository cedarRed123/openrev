import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { parseCard, ratingOf, reviewCard, type SrsCard, type SrsMap } from './scheduler';
import type { AnswerEvent } from './studyStats';
import { getStudyUser, logAnswer } from './studyStore';

/**
 * Persistence for every study mode's SrsCard, sharded into `users/{uid}/srs/{shard}` so each document
 * stays far under Firestore's 1 MiB and a write touches one small doc. `firestore.rules` already grants
 * the owner `users/{uid}/{allPaths=**}`, so this needs no rules change.
 *
 *  `${chapter}__${sectionId}__${number}`  quiz question and game item (one id)  -> shard `${chapter}`
 *  `t:${term}|${meaning}`                 word-bank term (global, not per folder) -> `terms0`..`terms7`
 *  `f:${lessonId}/${drillId}`             foundations drill                        -> `foundations`
 *
 * Shards load once per session and stay in memory; every mode shares that copy, so a term answered
 * in Learn is already reviewed when the word bank asks.
 */
const TERM_SHARDS = 8;
const FLUSH_MS = 2000;

function hash(s: string): number {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function shardOf(id: string): string {
  if (id.startsWith('t:')) return `terms${hash(id) % TERM_SHARDS}`;
  if (id.startsWith('f:')) return 'foundations';
  return id.split('__')[0]!;
}

const shards = new Map<string, Promise<SrsMap>>();

function loadShard(uid: string, shard: string): Promise<SrsMap> {
  const key = `${uid}/${shard}`;
  let loaded = shards.get(key);
  if (!loaded) {
    loaded = getDoc(doc(db, 'users', uid, 'srs', shard)).then((snap) => {
      const map: SrsMap = {};
      const raw = snap.data()?.records;
      if (raw && typeof raw === 'object') {
        for (const [id, value] of Object.entries(raw)) {
          const card = parseCard(value);
          if (card) map[id] = card;
        }
      }
      return map;
    });
    // A failed load must not be remembered: retry next time, and never schedule against an empty stand-in.
    loaded.catch(() => shards.delete(key));
    shards.set(key, loaded);
  }
  return loaded;
}

/**
 * Merged copy of the named shards. A shard that fails to load contributes nothing, so display code
 * degrades to empty. Code that WRITES derived cards (migrations) must pass `strict`: an unloaded shard
 * looks like missing cards, and writing over them would destroy real review history.
 */
async function loadCards(uid: string, names: string[], strict = false): Promise<SrsMap> {
  const maps = await Promise.all(
    names.map((name) =>
      loadShard(uid, name).catch((error) => {
        if (strict) throw error;
        console.error('Failed to load SRS cards', name, error);
        return {} as SrsMap;
      }),
    ),
  );
  return Object.assign({}, ...maps) as SrsMap;
}

/** Quiz and game cards for these chapters. */
export const loadSrsForChapters = (uid: string, chapters: number[], strict = false): Promise<SrsMap> =>
  loadCards(uid, chapters.map(String), strict);

/** Every word-bank term card. */
export const loadTermCards = (uid: string, strict = false): Promise<SrsMap> =>
  loadCards(uid, Array.from({ length: TERM_SHARDS }, (_, i) => `terms${i}`), strict);

export const loadFoundationCards = (uid: string, strict = false): Promise<SrsMap> => loadCards(uid, ['foundations'], strict);

/**
 * Writes cards now, grouped by shard so each document is touched once. Also updates the in-memory
 * shards, so callers that scheduled outside `answerCard` (the game) stay visible to every mode.
 */
export async function saveSrsBatch(uid: string, cards: SrsMap): Promise<void> {
  const byShard = new Map<string, SrsMap>();
  for (const [id, card] of Object.entries(cards)) {
    const shard = shardOf(id);
    byShard.set(shard, { ...byShard.get(shard), [id]: card });
  }
  await Promise.all(
    [...byShard].map(async ([shard, records]) => {
      const cached = shards.get(`${uid}/${shard}`);
      if (cached) Object.assign(await cached.catch(() => ({})), records);
      await setDoc(doc(db, 'users', uid, 'srs', shard), { records, updatedAt: serverTimestamp() }, { merge: true });
    }),
  );
}

let pending: { uid: string; cards: SrsMap } = { uid: '', cards: {} };
let timer: number | undefined;

function queue(uid: string, id: string, card: SrsCard): void {
  if (pending.uid && pending.uid !== uid) flushSrs();
  pending.uid = uid;
  pending.cards[id] = card;
  timer ??= window.setTimeout(flushSrs, FLUSH_MS);
}

let saving: Promise<void> = Promise.resolve();

/** Starts the save at once. The promise settles when every flush so far has; it never rejects (a failed save is requeued). */
export function flushSrs(): Promise<void> {
  window.clearTimeout(timer);
  timer = undefined;
  const { uid, cards } = pending;
  if (!uid || !Object.keys(cards).length) return saving;
  pending = { uid: '', cards: {} };
  const save = saveSrsBatch(uid, cards).catch((error) => {
    console.error('Failed to save SRS cards', error);
    if (pending.uid && pending.uid !== uid) return;
    pending = { uid, cards: { ...cards, ...pending.cards } }; // newer reviews of the same card win
    timer ??= window.setTimeout(flushSrs, FLUSH_MS);
  });
  saving = Promise.all([saving, save]).then(() => undefined);
  return saving;
}

/**
 * Daily review's load: saves what is pending, then re-reads these chapters so a tab left open never
 * serves cards another device has already reviewed. Throws when a save is still unacknowledged
 * (its cards would be overwritten by the reload) or a shard cannot be read.
 */
export async function refreshSrsForChapters(uid: string, chapters: number[]): Promise<SrsMap> {
  await flushSrs();
  if (pending.uid === uid && Object.keys(pending.cards).length) throw new Error('Unsaved reviews');
  for (const chapter of chapters) shards.delete(`${uid}/${chapter}`);
  return loadSrsForChapters(uid, chapters, true);
}

// Flush when the route changes or the tab is hidden. On a hard tab close the async write may not finish,
// so at most FLUSH_MS of reviews can be lost there.
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flushSrs());
window.addEventListener('pagehide', flushSrs);
window.addEventListener('hashchange', flushSrs);

/**
 * The one call every study mode makes per answer: rates it, advances the card, queues the write, and
 * logs the answer event (with card id, rating and latency) that stats and any later optimizer read.
 * Schedules for the signed-in study user (`getStudyUser`); signed out, it only logs. `event` is what the caller used to pass to `logAnswer`, minus `ok`. `ms` is retrieval latency where
 * the mode can measure it. Returns the new card, or undefined when the shard could not be loaded, in
 * which case the answer is still logged but nothing is scheduled (an empty stand-in would overwrite
 * real history).
 */
export async function answerCard(
  id: string,
  correct: boolean,
  event: Omit<AnswerEvent, 't' | 'ok' | 'i' | 'r'> & { elaborated?: boolean },
): Promise<SrsCard | undefined> {
  const { elaborated, ...rest } = event;
  const uid = getStudyUser();
  const now = Date.now();
  const rating = ratingOf(correct, rest.ms, elaborated);
  logAnswer({ ...rest, ms: rest.ms === undefined ? undefined : Math.round(rest.ms), ok: correct, i: id, r: rating });
  if (!uid) return undefined;
  try {
    const shard = await loadShard(uid, shardOf(id));
    const next = reviewCard(shard[id], rating, now);
    shard[id] = next;
    queue(uid, id, next);
    return next;
  } catch (error) {
    console.error('Failed to schedule card', id, error);
    return undefined;
  }
}
