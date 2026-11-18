import { AccessDeniedError, signIn } from '../auth';
import { escapeHtml } from '../dom';
import { isUsingFirebaseEmulators } from '../firebaseApp';

export function renderLogin(root: HTMLElement, error?: string | null, denied = false): void {
  root.innerHTML = `
    <div class="auth-layout">
      <div class="auth-screen">
      <a class="study-brand" href="#/"><span class="brand-mark">fr<span>.</span></span><span>final review</span></a>
      <h1>Greek &amp; Latin Roots</h1>
      <p class="subtitle">Final Review quizzes, chapter by chapter.</p>
      <p>This is a private study app — sign in with the owner's account to continue.</p>
      ${error ? `<p class="auth-error">${denied ? '' : 'Sign-in failed: '}${escapeHtml(error)}</p>` : ''}
      <button id="google-signin" class="btn btn-primary">${isUsingFirebaseEmulators ? 'Sign in locally' : 'Sign in with Google'}</button>
      </div>
    </div>
  `;
  root.querySelector('#google-signin')!.addEventListener('click', () => {
    signIn().catch((err) => {
      console.error(err);
      const message = err instanceof Error ? err.message : String(err);
      renderLogin(root, message, err instanceof AccessDeniedError);
    });
  });
}
