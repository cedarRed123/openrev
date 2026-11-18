/**
 * Settings (#/app-settings): the colour palette (auto, day, night), the background (on, still or off) and
 * the motion and game-layer switches (streaks and celebration marks).
 * It opens as an overlay (app.ts): each choice shows at once as a preview, Save keeps it on this device,
 * Discard puts back what was there (`keepPrefs`).
 */
import { auth } from '../firebaseAuth';
import { escapeHtml } from '../dom';
import { iconGear } from '../icons';
import { getThemeMode, isNightNow, setThemeMode, type ThemeMode } from '../theme';
import { getBackdropMode, setBackdropMode, type BackdropMode } from '../ui/backdrop';
import { beginDraft, endDraft } from '../ui/draft';
import { getPref, setPref } from '../ui/prefs';
import './appSettings.css';

const MODES: { value: ThemeMode; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'light', label: 'Always day' },
  { value: 'dark', label: 'Always night' },
];

const BACKDROPS: { value: BackdropMode; label: string; description: string }[] = [
  { value: 'on', label: 'On', description: 'Word parts drift behind the page and join into terms.' },
  { value: 'reduced', label: 'Still', description: 'The boards stay in place and show their words without moving. Saves battery.' },
  { value: 'off', label: 'Off', description: 'A plain green background with nothing behind the page.' },
];

function statusLine(mode: ThemeMode): string {
  if (mode === 'light') return 'Day palette is on and will stay on.';
  if (mode === 'dark') return 'Night palette is on and will stay on.';
  return isNightNow()
    ? 'Auto mode: it is past 6:30 PM, so the night palette is active right now.'
    : 'Auto mode: the day palette is active now; it will switch at 6:30 PM.';
}

/**
 * Starts a draft (`ui/draft.ts`): from here the choices preview on screen without being saved.
 * Returns how to finish: `true` saves them (Save), `false` puts back what was there (Discard).
 */
export function keepPrefs(): (keep: boolean) => void {
  const theme = getThemeMode(), backdrop = getBackdropMode(), motion = getPref('motion'), game = getPref('game');
  beginDraft();
  return (keep) => {
    endDraft(keep);
    if (!keep) { setThemeMode(theme); setBackdropMode(backdrop); setPref('motion', motion); setPref('game', game); }
  };
}

export function renderAppSettings(root: HTMLElement): void {
  const mode = getThemeMode();
  const backdrop = getBackdropMode();
  root.innerHTML = `
    <div class="view view--narrow settings">
      <header class="sign"><div><p class="sign-where">${iconGear}<span>Preferences</span></p><h1 id="app-settings-title">Settings</h1><p>How orev looks and moves on this device.</p></div></header>
      <section class="panel set-panel" aria-labelledby="appearance-title">
        <h2 id="appearance-title">Theme</h2>
        <div class="tabs" id="theme-tabs" role="group" aria-labelledby="appearance-title">
          ${MODES.map((m) => `<button type="button" data-mode="${m.value}" aria-pressed="${m.value === mode}">${escapeHtml(m.label)}</button>`).join('')}
        </div>
        <p class="help" id="theme-status" aria-live="polite">${statusLine(mode)}</p>
      </section>
      <section class="panel set-panel" aria-labelledby="backdrop-title">
        <h2 id="backdrop-title">Background</h2>
        <div class="tabs" id="backdrop-tabs" role="group" aria-labelledby="backdrop-title">
          ${BACKDROPS.map((b) => `<button type="button" data-backdrop="${b.value}" aria-pressed="${b.value === backdrop}">${escapeHtml(b.label)}</button>`).join('')}
        </div>
        <p class="help" id="backdrop-status" aria-live="polite">${escapeHtml(BACKDROPS.find((b) => b.value === backdrop)!.description)}</p>
      </section>
      <section class="panel set-panel" aria-labelledby="motion-title">
        <h2 id="motion-title">Motion and extras</h2>
        <label class="toggle"><span>Reduce motion<small class="help set-block">Stops animations and transitions, and keeps the background still. Your system's reduced-motion setting is always respected.</small></span><input type="checkbox" id="pref-reduced"${getPref('motion') === 'reduced' ? ' checked' : ''} /></label>
        <label class="toggle"><span>Game layer<small class="help set-block">Streaks and celebration marks. Your study data is kept either way.</small></span><input type="checkbox" id="pref-game"${getPref('game') !== 'off' ? ' checked' : ''} /></label>
      </section>
      <section class="panel set-panel" aria-labelledby="data-title">
        <h2 id="data-title">Your data</h2>
        <p class="help">Your progress is stored under your Google account in Firebase. You can permanently delete it and your orev account here. This cannot be undone. See the <a href="#/privacy">Privacy Policy</a> and <a href="#/terms">Terms of Use</a>.</p>
        <button type="button" class="button" id="delete-account">Delete my account and data</button>
        <p class="help" id="delete-status" role="status" aria-live="polite"></p>
      </section>
    </div>`;

  root.querySelector<HTMLButtonElement>('#delete-account')!.addEventListener('click', async (event) => {
    const button = event.currentTarget as HTMLButtonElement;
    const status = root.querySelector<HTMLElement>('#delete-status')!;
    const user = auth.currentUser;
    if (!user || !window.confirm('Permanently delete all your orev data and your orev account? This cannot be undone.')) return;
    button.disabled = true;
    status.textContent = 'Deleting…';
    try {
      const { deleteAccountAndData } = await import('../accountData');
      await deleteAccountAndData(user);
      status.textContent = 'Deleted.';
      location.hash = '#/';
    } catch (err) {
      console.error(err);
      const recent = (err as { code?: string }).code === 'auth/requires-recent-login';
      status.textContent = recent ? 'Your data is deleted. Sign out, sign in again, then press Delete once more to remove the account itself.' : 'Could not delete everything. Try again.';
      button.disabled = false;
    }
  });

  const press = (group: string, attr: string, value: string): void =>
    root.querySelectorAll<HTMLElement>(`${group} button`).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[attr] === value)));
  root.querySelectorAll<HTMLElement>('[data-mode]').forEach((b) => b.addEventListener('click', () => {
    const selected = b.dataset.mode as ThemeMode;
    setThemeMode(selected);
    press('#theme-tabs', 'mode', selected);
    root.querySelector('#theme-status')!.textContent = statusLine(selected);
  }));
  root.querySelectorAll<HTMLElement>('[data-backdrop]').forEach((b) => b.addEventListener('click', () => {
    const selected = b.dataset.backdrop as BackdropMode;
    setBackdropMode(selected);
    press('#backdrop-tabs', 'backdrop', selected);
    root.querySelector('#backdrop-status')!.textContent = BACKDROPS.find((x) => x.value === selected)!.description;
  }));
  root.querySelector<HTMLInputElement>('#pref-reduced')!.addEventListener('change', (e) => setPref('motion', (e.target as HTMLInputElement).checked ? 'reduced' : 'full'));
  root.querySelector<HTMLInputElement>('#pref-game')!.addEventListener('change', (e) => setPref('game', (e.target as HTMLInputElement).checked ? 'on' : 'off'));
}
