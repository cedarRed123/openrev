import './ui/ui.css';
import { initTheme } from './theme';
import { initBackdrop } from './ui/backdrop';
import { applyPrefs } from './ui/prefs';
import { watchPrivateMedia } from './privateFiles';
import { releaseRequestParam } from './releaseUpdate';

// Plain /privacy and /terms addresses (for Google's consent screen) open the hash routes.
if (location.pathname === '/privacy' || location.pathname === '/terms') history.replaceState(null, '', `/#${location.pathname}`);
const url = new URL(location.href);
if (url.searchParams.has(releaseRequestParam)) {
  url.searchParams.delete(releaseRequestParam);
  history.replaceState(history.state, '', url);
}
if (window.webkit?.messageHandlers?.frevAuth) document.documentElement.classList.add('frev-wrapper');
initTheme();
applyPrefs();
initBackdrop();
watchPrivateMedia();
// The iPhone app's Safari sign-in sheet opens /native-auth; it never starts the full app.
const start = location.pathname === '/native-auth'
  ? import('./nativeAuth').then((m) => m.runNativeAuth())
  : import('./app');
void start.catch((err: unknown) => {
  console.error('Failed to start app', err);
  const app = document.querySelector<HTMLElement>('#app')!;
  app.innerHTML = '<div class="center-screen"><div class="card empty" role="alert"><strong>Could not start the app.</strong><span>Please reload to try again.</span><button type="button" class="btn btn--primary">Reload</button></div></div>';
  app.querySelector('button')!.addEventListener('click', () => location.reload());
});
