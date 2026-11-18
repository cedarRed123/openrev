import { collection, doc, getDoc, onSnapshot, serverTimestamp, setDoc, type DocumentData } from 'firebase/firestore';
import { db } from './firebase';
import type { AnswerRecord, ChapterProgressData, ChapterProgressSummary, QuizAttempt } from './types';

function progressRef(uid: string, chapter: number) {
  return doc(db, 'users', uid, 'progress', String(chapter));
}

/** Firestore rejects `undefined`, so drop those keys before writing. */
function withoutUndefined<T extends Record<string, unknown>>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;
}

function toStoredRecord(record: AnswerRecord): AnswerRecord {
  const stored = withoutUndefined({ ...record });
  if (stored.explanation) stored.explanation = withoutUndefined({ ...stored.explanation });
  return stored;
}

function sanitizeAttempt(raw: any, fallbackNumber: number): QuizAttempt {
  const answers: Record<string, AnswerRecord> = {};
  if (raw && raw.answers && typeof raw.answers === 'object') {
    for (const [k, v] of Object.entries(raw.answers)) {
      if (v && typeof v === 'object') {
        answers[k] = toStoredRecord(v as AnswerRecord);
      }
    }
  }
  return {
    id: typeof raw?.id === 'string' && raw.id ? raw.id : `attempt-${fallbackNumber}`,
    number: typeof raw?.number === 'number' ? raw.number : fallbackNumber,
    createdAt: typeof raw?.createdAt === 'number' ? raw.createdAt : Date.now(),
    updatedAt: typeof raw?.updatedAt === 'number' ? raw.updatedAt : Date.now(),
    answers,
  };
}

export function createNewAttempt(existingAttempts: QuizAttempt[]): QuizAttempt {
  const nextNum =
    (existingAttempts.length > 0
      ? Math.max(...existingAttempts.map((a) => a.number || 0))
      : 0) + 1;
  const now = Date.now();
  return {
    id: `attempt-${nextNum}-${now.toString(36)}`,
    number: nextNum,
    createdAt: now,
    updatedAt: now,
    answers: {},
  };
}

export async function loadChapterProgress(uid: string, chapter: number): Promise<ChapterProgressData> {
  const snap = await getDoc(progressRef(uid, chapter));
  if (!snap.exists()) {
    const initial = createNewAttempt([]);
    initial.number = 1;
    initial.id = 'attempt-1';
    return {
      chapter,
      currentAttemptId: initial.id,
      attempts: [initial],
    };
  }

  const data = snap.data();
  let attempts: QuizAttempt[] = [];

  if (Array.isArray(data.attempts) && data.attempts.length > 0) {
    attempts = data.attempts.map((a, idx) => sanitizeAttempt(a, idx + 1));
  } else if (data.answers && typeof data.answers === 'object') {
    // Backwards-compatibility for existing single-attempt records
    const legacyAnswers: Record<string, AnswerRecord> = {};
    for (const [k, v] of Object.entries(data.answers)) {
      if (v && typeof v === 'object') {
        legacyAnswers[k] = toStoredRecord(v as AnswerRecord);
      }
    }
    attempts = [
      {
        id: 'attempt-1',
        number: 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        answers: legacyAnswers,
      },
    ];
  } else {
    const initial = createNewAttempt([]);
    initial.number = 1;
    initial.id = 'attempt-1';
    attempts = [initial];
  }

  attempts.sort((a, b) => a.number - b.number);

  const currentAttemptId =
    typeof data.currentAttemptId === 'string' && attempts.some((a) => a.id === data.currentAttemptId)
      ? data.currentAttemptId
      : attempts[attempts.length - 1].id;

  return {
    chapter,
    currentAttemptId,
    attempts,
  };
}

export async function saveChapterProgress(
  uid: string,
  chapter: number,
  progress: ChapterProgressData,
): Promise<void> {
  const ref = progressRef(uid, chapter);
  const activeAttempt =
    progress.attempts.find((a) => a.id === progress.currentAttemptId) ?? progress.attempts[0];

  const storedAttempts = progress.attempts.map((att) => ({
    id: att.id,
    number: att.number,
    createdAt: att.createdAt,
    updatedAt: att.updatedAt,
    answers: Object.fromEntries(
      Object.entries(att.answers).map(([k, rec]) => [k, toStoredRecord(rec)]),
    ),
  }));

  await setDoc(
    ref,
    {
      chapter,
      currentAttemptId: progress.currentAttemptId,
      attempts: storedAttempts,
      answers: activeAttempt
        ? Object.fromEntries(
            Object.entries(activeAttempt.answers).map(([k, rec]) => [k, toStoredRecord(rec)]),
          )
        : {},
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function loadProgress(uid: string, chapter: number): Promise<Record<string, AnswerRecord>> {
  const prog = await loadChapterProgress(uid, chapter);
  const activeAttempt =
    prog.attempts.find((a) => a.id === prog.currentAttemptId) ?? prog.attempts[0];
  return activeAttempt ? activeAttempt.answers : {};
}

export async function saveAnswer(
  uid: string,
  chapter: number,
  attemptId: string,
  questionKey: string,
  record: AnswerRecord,
  progressData: ChapterProgressData,
): Promise<void> {
  const attempt = progressData.attempts.find((a) => a.id === attemptId);
  if (attempt) {
    attempt.answers[questionKey] = toStoredRecord(record);
    attempt.updatedAt = Date.now();
  }
  await saveChapterProgress(uid, chapter, progressData);
}

/** Streams per-chapter answered/correct counts: fires with the current data, then again whenever any
 *  chapter's progress changes (this device or another). Returns the unsubscribe. */
export function watchProgressSummaries(
  uid: string,
  chapterNumbers: number[],
  onChange: (summaries: Record<number, ChapterProgressSummary>) => void,
  onError?: (err: unknown) => void, // the listener stops for good on an error, so a screen waiting on it must hear about it
): () => void {
  const requested = new Set(chapterNumbers.map(String));
  return onSnapshot(
    collection(db, 'users', uid, 'progress'),
    (snap) => onChange(summarizeProgress(chapterNumbers, new Map(snap.docs.filter((item) => requested.has(item.id)).map((item) => [item.id, item.data()])))),
    (err) => { console.error('Progress listener failed', err); onError?.(err); },
  );
}

function summarizeProgress(chapterNumbers: number[], byChapter: Map<string, DocumentData>): Record<number, ChapterProgressSummary> {
  const entries = chapterNumbers.map((chapter) => {
      const data = byChapter.get(String(chapter));
      const prog = data
        ? (() => {
            const attempts = Array.isArray(data.attempts) && data.attempts.length
              ? data.attempts.map((attempt: unknown, index: number) => sanitizeAttempt(attempt, index + 1))
              : [];
            attempts.sort((a, b) => a.number - b.number);
            const active = attempts.find((attempt) => attempt.id === data.currentAttemptId) ?? attempts.at(-1);
            return active?.answers ?? (data.answers && typeof data.answers === 'object' ? data.answers as Record<string, AnswerRecord> : {});
          })()
        : {};
      // A shared word-analysis group saves its slots while the group is being
      // assembled. Drafts are not answers until the group has been checked.
      const values = Object.values(prog).filter((record) => !Array.isArray(record.wordAnalysisPartial));
      const summary: ChapterProgressSummary = {
        answeredCount: values.length,
        correctCount: values.filter((a) => a.correct).length,
      };
      return [chapter, summary] as const;
    });
  return Object.fromEntries(entries) as Record<number, ChapterProgressSummary>;
}
