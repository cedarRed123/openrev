import {
  type User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { ACCESS_DENIED_MESSAGE, isAllowedUser } from './access';
import { isUsingFirebaseEmulators } from './firebaseApp';
import { auth, googleProvider } from './firebaseAuth';

export class AccessDeniedError extends Error {
  constructor() {
    super(ACCESS_DENIED_MESSAGE);
    this.name = 'AccessDeniedError';
  }
}

/**
 * Against the emulators there is no Google popup to sign in with, so a local
 * test account stands in. Both halves come from the environment — never from the
 * source — and the whole path is gated on the emulator flag, so it cannot run
 * against production.
 */
async function signInForEmulator(): Promise<User> {
  const email = import.meta.env.VITE_DEV_EMAIL;
  const password = import.meta.env.VITE_DEV_PASSWORD;
  if (!email || !password) {
    throw new Error('Set VITE_DEV_EMAIL and VITE_DEV_PASSWORD to sign in against the emulators.');
  }
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user;
}

export async function signIn(): Promise<User> {
  const user = isUsingFirebaseEmulators
    ? await signInForEmulator()
    : (await signInWithPopup(auth, googleProvider)).user;
  if (!isAllowedUser(user)) {
    await signOut(auth);
    throw new AccessDeniedError();
  }
  return user;
}

export function signOutUser() {
  return signOut(auth);
}

/**
 * Reports the signed-in user only when they are on the access list. Anyone else is
 * signed straight back out and surfaced as `null`, so no route can render for them.
 */
export function watchAuth(callback: (user: User | null, denied: boolean) => void) {
  return onAuthStateChanged(auth, (user) => {
    if (user && !isAllowedUser(user)) {
      signOut(auth).catch((err) => console.error('Failed to sign out disallowed account', err));
      callback(null, true);
      return;
    }
    callback(user, false);
  });
}
