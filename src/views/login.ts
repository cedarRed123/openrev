/**
 * Sign-in screen. One button: Google in production, the local emulator account on a dev server
 * (isUsingFirebaseEmulators). A failed or refused sign-in re-renders with the message.
 */
import { signIn } from '../auth';
import { escapeHtml } from '../dom';
import { isUsingFirebaseEmulators } from '../firebaseApp';
import { iconBook, iconBolt, iconCards } from '../icons';
import './login.css';

export function renderLogin(root: HTMLElement, error?: string | null): void {
  root.innerHTML = `
    <main class="middle">
      <div class="login">
        <section class="sign" aria-labelledby="login-title">
          <a class="login-brand study-brand" href="#/" aria-label="Final Review"><span class="brand-mark">fr<span>.</span></span><span>final review<small>YOUR STUDY SPACE</small></span></a>
          <h1 id="login-title">Greek &amp; Latin Roots</h1>
          <p>Final Review quizzes, chapter by chapter.</p>
          <ul class="login-points" aria-hidden="true">
            <li>${iconBook}<span>Chapters</span></li><li>${iconCards}<span>Flashcards</span></li><li>${iconBolt}<span>Daily review</span></li>
          </ul>
        </section>
        <section class="panel login-panel" aria-label="Sign in">
          <h2>Sign in</h2>
          <p class="dim">This is a private study app. Sign in with your Google account. Your progress is yours alone.</p>
          ${error ? `<p class="callout callout--bad" role="alert"><span>Sign-in failed: ${escapeHtml(error)}</span></p>` : ''}
          <button type="button" id="google-signin" class="button button--go button--large button--wide">${isUsingFirebaseEmulators ? 'Sign in locally' : 'Sign in with Google'}</button>
        </section>
      </div>
    </main>`;
  const button = root.querySelector<HTMLButtonElement>('#google-signin')!;
  button.addEventListener('click', () => {
    if (button.disabled) return;
    button.disabled = true;
    signIn().catch((err) => {
      console.error(err);
      const message = err instanceof Error ? err.message : String(err);
      renderLogin(root, message);
    });
  });
}
