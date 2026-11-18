import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import type { AiSettings } from './settings';

function userRef(uid: string) {
  return doc(db, 'users', uid);
}

export async function loadRemoteAiSettings(uid: string): Promise<AiSettings | null> {
  const snap = await getDoc(userRef(uid));
  if (!snap.exists()) return null;
  return (snap.data().aiSettings as AiSettings | undefined) ?? null;
}

export async function saveRemoteAiSettings(uid: string, settings: AiSettings): Promise<void> {
  await setDoc(userRef(uid), { aiSettings: settings }, { merge: true });
}
