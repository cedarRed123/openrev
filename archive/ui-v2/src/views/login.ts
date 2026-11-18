/**
 * Sign-in screen. One button: Google in production, the local emulator account on a dev server
 * (isUsingFirebaseEmulators). A failed or refused sign-in re-renders with the message.
 */
import { AccessDeniedError, signIn } from '../auth';
import { escapeHtml } from '../dom';
import { isUsingFirebaseEmulators } from '../firebaseApp';
import { iconBook, iconBolt, iconCards } from '../icons';
import './login.css';

export function renderLogin(root: HTMLElement, error?: string | null, denied = false): void {
  root.innerHTML = `
    <main class="login">
      <section class="card card--deep login-hero" aria-labelledby="login-title">
        <span class="cell cell-a" aria-hidden="true"></span><span class="cell cell-b" aria-hidden="true"></span>
        <a class="login-brand" href="#/" aria-label="Final Review"><span class="brand-mark">fr<span>.</span></span><span>final review</span></a>
        <h1 id="login-title">Greek &amp; Latin Roots</h1>
        <p class="login-sub">Final Review quizzes, chapter by chapter.</p>
        <ul class="login-points" aria-hidden="true">
          <li>${iconBook}<span>Chapters</span></li><li>${iconCards}<span>Flashcards</span></li><li>${iconBolt}<span>Daily review</span></li>
        </ul>
      </section>
      <section class="card login-card" aria-label="Sign in">
        <h2>Sign in</h2>
        <p class="muted">This is a private study app. Sign in with the owner's account to continue.</p>
        ${error ? `<p class="note note--bad" role="alert"><span>${denied ? '' : 'Sign-in failed: '}${escapeHtml(error)}</span></p>` : ''}
        <button type="button" id="google-signin" class="btn btn--primary btn--lg btn--block">${isUsingFirebaseEmulators ? 'Sign in locally' : 'Sign in with Google'}</button>
      </section>
    </main>`;
  root.querySelector('#google-signin')!.addEventListener('click', () => {
    signIn().catch((err) => {
      console.error(err);
      const message = err instanceof Error ? err.message : String(err);
      renderLogin(root, message, err instanceof AccessDeniedError);
    });
  });
}
