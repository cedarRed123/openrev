import './style.css';
import './theme.css';
import { initTheme } from './theme';

initTheme();
void import('./app').catch((err: unknown) => {
  console.error('Failed to start app', err);
  const app = document.querySelector<HTMLElement>('#app')!;
  app.innerHTML = '<div class="auth-screen"><p role="alert">Could not start the app. Please reload to try again.</p><button type="button">Reload</button></div>';
  app.querySelector('button')!.addEventListener('click', () => location.reload());
});

