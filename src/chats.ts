import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import type { ChatMessageRecord } from './types';

/** One follow-up thread per question per attempt, keyed so it is isolated and stable across reloads. */
export function threadId(chapter: number, attemptId: string, questionKey: string): string {
  return `${chapter}__${attemptId}__${questionKey}`;
}

function threadRef(uid: string, chapter: number, attemptId: string, questionKey: string) {
  return doc(db, 'users', uid, 'chats', threadId(chapter, attemptId, questionKey));
}

export async function loadThread(
  uid: string,
  chapter: number,
  attemptId: string,
  questionKey: string,
): Promise<ChatMessageRecord[]> {
  const snap = await getDoc(threadRef(uid, chapter, attemptId, questionKey));
  if (snap.exists()) {
    return (snap.data().messages as ChatMessageRecord[]) ?? [];
  }
  // Do not inherit a pre-attempt thread here. A question's first attempt must
  // start clean, while this attempt's own history remains available on reload.
  return [];
}

export async function saveThread(
  uid: string,
  chapter: number,
  attemptId: string,
  questionKey: string,
  messages: ChatMessageRecord[],
): Promise<void> {
  await setDoc(threadRef(uid, chapter, attemptId, questionKey), {
    chapter,
    attemptId,
    questionKey,
    messages,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteThread(
  uid: string,
  chapter: number,
  attemptId: string,
  questionKey: string,
): Promise<void> {
  await deleteDoc(threadRef(uid, chapter, attemptId, questionKey));
}

export function newMessageId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
