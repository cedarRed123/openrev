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
          <a class="login-brand study-brand" href="#/" aria-label="orev"><span class="brand-mark">or<span>.</span></span><span>orev<small>YOUR STUDY SPACE</small></span></a>
          <h1 id="login-title">Greek &amp; Latin Roots</h1>
          <p>orev quizzes, chapter by chapter.</p>
          <ul class="login-points" aria-hidden="true">
            <li>${iconBook}<span>Chapters</span></li><li>${iconCards}<span>Flashcards</span></li><li>${iconBolt}<span>Daily review</span></li>
          </ul>
        </section>
        <section class="panel login-panel" aria-label="Sign in">
          <h2>Sign in</h2>
          <p class="dim">Sign in with your Google account to save your progress. Only you can see it.</p>
          ${error ? `<p class="callout callout--bad" role="alert"><span>Sign-in failed: ${escapeHtml(error)}</span></p>` : ''}
          <p class="help">By signing in you accept the <a href="#/terms">Terms of Use</a> and <a href="#/privacy">Privacy Policy</a>. orev is a free, unmaintained hobby project provided as is, with no support.</p>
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
