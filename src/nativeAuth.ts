import { GoogleAuthProvider, getRedirectResult, signInWithRedirect, signOut } from 'firebase/auth';
import { auth, googleProvider } from './firebaseAuth';

/**
 * Page the iPhone app opens in Safari's sign-in sheet (ASWebAuthenticationSession) at
 * /native-auth. It signs in with Google by redirect, so Safari's saved passwords and passkeys
 * work, then hands the Google ID token back to the app through the `frev-auth://` callback,
 * which the system delivers to that sign-in session alone. The app signs the web view in with
 * them; this Safari copy signs straight back out so nothing stays signed in here.
 */
const CALLBACK = 'frev-auth://callback';

function finish(params: Record<string, string>): void {
  location.replace(`${CALLBACK}#${new URLSearchParams(params).toString()}`);
}

export async function runNativeAuth(): Promise<void> {
  document.querySelector<HTMLElement>('#app')!.innerHTML = '<div class="middle"><p>Signing in with Google…</p></div>';
  try {
    const result = await getRedirectResult(auth);
    if (!result) {
      await signInWithRedirect(auth, googleProvider);
      return;
    }
    const credential = GoogleAuthProvider.credentialFromResult(result);
    await signOut(auth);
    if (!credential?.idToken) {
      finish({ error: 'Google did not return a sign-in token.' });
      return;
    }
    finish({ id_token: credential.idToken });
  } catch (err) {
    finish({ error: err instanceof Error ? err.message : 'Sign-in failed.' });
  }
}
