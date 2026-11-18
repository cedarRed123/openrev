import './ui/ui.css';
import { initTheme } from './theme';
import { initBackdrop } from './ui/backdrop';
import { applyPrefs } from './ui/prefs';

initTheme();
applyPrefs();
initBackdrop();
void import('./app').catch((err: unknown) => {
  console.error('Failed to start app', err);
  const app = document.querySelector<HTMLElement>('#app')!;
  app.innerHTML = '<div class="center-screen"><div class="card empty" role="alert"><strong>Could not start the app.</strong><span>Please reload to try again.</span><button type="button" class="btn btn--primary">Reload</button></div></div>';
  app.querySelector('button')!.addEventListener('click', () => location.reload());
});
