import { encode } from '@toon-format/toon';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { type ChatMsg, chatComplete } from './ai/chat';
import { db } from './firebase';
import { chapterByNumber, chapterLabel } from './quizzes';
import { getAiSettings } from './settings';
import { type StudyStats, dayKey } from './studyStats';
import type { ChatMessageRecord } from './types';

/** The study coach's memory: the visible conversation plus a rolling summary of everything older. */
export interface CoachThread {
  messages: ChatMessageRecord[];
  memory: string;
}

/** Turns kept verbatim; beyond this the oldest half is folded into `memory`. */
const MAX_MESSAGES = 30;
const FOLD_COUNT = 20;

const coachRef = (uid: string) => doc(db, 'users', uid, 'coach', 'main');

export async function loadCoach(uid: string): Promise<CoachThread> {
  const data = (await getDoc(coachRef(uid))).data();
  return {
    messages: Array.isArray(data?.messages) ? (data.messages as ChatMessageRecord[]) : [],
    memory: typeof data?.memory === 'string' ? data.memory : '',
  };
}

export async function saveCoach(uid: string, thread: CoachThread): Promise<void> {
  await setDoc(coachRef(uid), { messages: thread.messages, memory: thread.memory, updatedAt: serverTimestamp() });
}

const pct = (ok: number, n: number): number => (n ? Math.round((ok / n) * 100) : 0);
const minutes = (ms: number): number => Math.round(ms / 6000) / 10;

function questionPrompt(chapter: number, key: string): string {
  for (const section of chapterByNumber(chapter)?.sections ?? []) {
    const q = section.questions.find((item) => `${section.id}__${item.number}` === key);
    if (q) return q.prompt.replace(/\s+/g, ' ').slice(0, 70);
  }
  return key;
}

/** Compact TOON digest of the analytics: numbers the model can quote, never raw events. `scope` names the class being viewed. */
export function statsDigest(stats: StudyStats, scope: string, now = Date.now()): string {
  const t = stats.totals;
  const dayBucket = (offset: number) => {
    const b = stats.byDay[dayKey(now - offset * 864e5)];
    return { minutes: minutes(b?.ms ?? 0), answers: b?.n ?? 0, correct: b?.ok ?? 0 };
  };
  const week = (from: number) => {
    const sum = { minutes: 0, answers: 0, correct: 0 };
    for (let i = from; i < from + 7; i++) {
      const d = dayBucket(i);
      sum.minutes += d.minutes;
      sum.answers += d.answers;
      sum.correct += d.correct;
    }
    return { minutes: Math.round(sum.minutes * 10) / 10, answers: sum.answers, accuracyPct: pct(sum.correct, sum.answers) };
  };
  const hours = Array.from({ length: 24 }, (_, hour) => {
    let n = 0;
    let ok = 0;
    for (let d = 0; d < 7; d++) {
      n += stats.byHour.n[d]![hour]!;
      ok += stats.byHour.ok[d]![hour]!;
    }
    return { hour, answers: n, accuracyPct: pct(ok, n) };
  });
  return encode({
    scope,
    totals: {
      hoursStudied: Math.round((t.ms / 3_600_000) * 10) / 10,
      sessions: t.sessions,
      avgSessionMinutes: t.sessions ? minutes(t.ms / t.sessions) : 0,
      answers: t.n,
      accuracyPct: pct(t.ok, t.n),
      secondsPerAnswer: Math.round(t.msPerAnswer / 100) / 10,
      activeDays: t.activeDays,
      currentStreakDays: t.streak,
      bestStreakDays: t.bestStreak,
    },
    today: dayBucket(0),
    last7Days: week(0),
    previous7Days: week(7),
    last14Days: Array.from({ length: 14 }, (_, i) => ({ day: dayKey(now - (13 - i) * 864e5), ...dayBucket(13 - i) })),
    sources: Object.entries(stats.bySource).map(([source, b]) => ({ source, minutes: minutes(b.ms), answers: b.n, accuracyPct: pct(b.ok, b.n) })),
    weakestChapters: Object.entries(stats.byChapter)
      .filter(([, b]) => b.n >= 5)
      .sort(([, a], [, b]) => a.ok / a.n - b.ok / b.n)
      .slice(0, 8)
      .map(([c, b]) => ({ chapter: chapterLabel(chapterByNumber(Number(c)), Number(c)), title: chapterByNumber(Number(c))?.title.slice(0, 40) ?? '', answers: b.n, accuracyPct: pct(b.ok, b.n) })),
    mostMissed: stats.hardest.slice(0, 5).map((h) => ({ question: h.c !== undefined ? questionPrompt(h.c, h.k) : `${h.s} ${h.k}`, attempts: h.n, misses: h.miss })),
    busiestHours: hours.filter((h) => h.answers).sort((a, b) => b.answers - a.answers).slice(0, 3),
    sessionActiveNow: stats.live ? { answers: stats.live.n, minutes: minutes(stats.live.ms) } : null,
  });
}

const SYSTEM_PROMPT =
  'You are a warm, direct study coach for a student learning medical terminology (Greek and Latin word roots) and related coursework. ' +
  'You are given the student\'s study analytics as a TOON digest (a compact table format; "name[n]{cols}:" introduces n rows). ' +
  'Study time only counts stretches where consecutive answers were at most 5 minutes apart; a lone answer counts as 0 minutes. ' +
  'Base every claim on the digest and the conversation. Quote exact numbers, never invent data, and say plainly when there is too little data to conclude anything. ' +
  'Be specific and actionable: name weak chapters or most-missed questions, notice trends (this week vs last week, streaks, time of day, speed vs accuracy), and end feedback with 1-3 concrete next steps. ' +
  'Keep replies short (under 200 words unless asked for more), use short bullet lists, and answer follow-up questions directly.';

/** What the model sees: instructions, long-term memory, fresh numbers, then the recent conversation. */
export function coachConversation(thread: CoachThread, digest: string): ChatMsg[] {
  const memory = thread.memory ? `\n\nWhat you remember from earlier conversations with this student:\n${thread.memory}` : '';
  return [
    { role: 'system', content: `${SYSTEM_PROMPT}${memory}\n\nCurrent analytics digest:\n${digest}` },
    ...thread.messages.map((m): ChatMsg => ({ role: m.role, content: m.content })),
  ];
}

/**
 * Keeps the thread bounded: once it outgrows MAX_MESSAGES the oldest FOLD_COUNT messages are merged
 * into `memory`. Best effort — on any AI failure the thread is returned untouched and retried later.
 */
export async function foldMemory(thread: CoachThread): Promise<CoachThread> {
  const settings = getAiSettings();
  if (thread.messages.length <= MAX_MESSAGES || settings.provider === 'none') return thread;
  const old = thread.messages.slice(0, FOLD_COUNT);
  const transcript = old.map((m) => `${m.role === 'user' ? 'Student' : 'Coach'}: ${m.content}`).join('\n\n');
  try {
    const { text } = await chatComplete(
      settings,
      [
        {
          role: 'system',
          content:
            'Update a study coach\'s long-term memory about one student. Merge the existing notes with the new conversation into at most 150 words of bullet points: goals and exams, preferences, recurring weak spots, advice already given and whether the student followed it, and commitments. Drop small talk and numbers that will go stale (current stats are provided separately). Output only the notes.',
        },
        { role: 'user', content: `Existing notes:\n${thread.memory || '(none)'}\n\nConversation to fold in:\n${transcript}` },
      ],
      { temperature: 0.2, maxTokens: 400, freshConversation: true },
    );
    return { messages: thread.messages.slice(FOLD_COUNT), memory: text.trim() };
  } catch (err) {
    console.error('Coach memory fold failed; will retry later', err);
    return thread;
  }
}
