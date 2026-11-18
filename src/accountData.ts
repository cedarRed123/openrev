import { type User, deleteUser } from 'firebase/auth';
import { collection, deleteDoc, doc, getDocs } from 'firebase/firestore';
import { db } from './firebase';

/** Every collection the app writes under `users/{uid}`. */
const COLLECTIONS = ['chats', 'coach', 'progress', 'srs', 'studyEvents', 'testGrades', 'wordbank'];

/**
 * Permanently deletes the account's Firestore data, then the sign-in account. Throws `auth/requires-recent-login`
 * if Google wants a fresh sign-in first; the data is already gone by then, so signing in again and retrying finishes the job.
 */
export async function deleteAccountAndData(user: User): Promise<void> {
  for (const name of COLLECTIONS) {
    const snap = await getDocs(collection(db, 'users', user.uid, name));
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  }
  await deleteDoc(doc(db, 'users', user.uid));
  await deleteUser(user);
  clearLocalData();
}

/** Removes what this browser kept for the app (preferences, caches, last positions). */
function clearLocalData(): void {
  for (const store of [localStorage, sessionStorage]) {
    try {
      for (const key of Object.keys(store)) if (key.startsWith('frev-') || key.startsWith('bookData:')) store.removeItem(key);
    } catch { /* storage blocked: nothing to clear */ }
  }
}
