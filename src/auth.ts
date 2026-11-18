import {
  GoogleAuthProvider,
  type User,
  onAuthStateChanged,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { isUsingFirebaseEmulators } from './firebaseApp';
import { auth, googleProvider } from './firebaseAuth';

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

type NativeAuthBridge = { postMessage(message: string): void };
declare global {
  interface Window {
    webkit?: { messageHandlers?: { frevAuth?: NativeAuthBridge } };
    __frevNativeAuth?: { resolve(idToken: string): void; reject(message: string): void };
  }
}

/**
 * Inside the iPhone app, sign-in runs in Safari's own sign-in sheet (so saved passwords and
 * passkeys work) and the app passes back the Google ID token.
 */
async function signInThroughApp(bridge: NativeAuthBridge): Promise<User> {
  const idToken = await new Promise<string>((resolve, reject) => {
    window.__frevNativeAuth = {
      resolve,
      reject: (message) => reject(new Error(message)),
    };
    bridge.postMessage('google');
  }).finally(() => { delete window.__frevNativeAuth; });
  const credential = GoogleAuthProvider.credential(idToken);
  return (await signInWithCredential(auth, credential)).user;
}

export async function signIn(): Promise<User> {
  const bridge = window.webkit?.messageHandlers?.frevAuth;
  return isUsingFirebaseEmulators
    ? signInForEmulator()
    : bridge
      ? signInThroughApp(bridge)
      : (await signInWithPopup(auth, googleProvider)).user;
}

export function signOutUser() {
  return signOut(auth);
}

export function watchAuth(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}
