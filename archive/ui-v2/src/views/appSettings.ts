/**
 * Settings (#/app-settings): the colour palette (auto, day, night) and the look-and-feel switches:
 * animated background, reduced motion and the game layer (streaks and celebration marks).
 * Each switch applies the moment it is flipped and is remembered on this device.
 */
import { escapeHtml } from '../dom';
import { iconGear, iconMoon, iconSliders, iconSun } from '../icons';
import { getThemeMode, isNightNow, setThemeMode, type ThemeMode } from '../theme';
import { backdropEnabled, setBackdrop } from '../ui/backdrop';
import { getPref, setPref } from '../ui/prefs';
import './appSettings.css';

interface ModeOption { value: ThemeMode; label: string; description: string; icon: string }

const MODES: ModeOption[] = [
  { value: 'auto', label: 'Auto', description: 'Day palette by day; switches to the night palette automatically after 6:30 PM.', icon: iconSliders },
  { value: 'light', label: 'Always day', description: 'Keep the light palette at all times.', icon: iconSun },
  { value: 'dark', label: 'Always night', description: 'Keep the dark forest-green palette at all times.', icon: iconMoon },
];

function statusLine(mode: ThemeMode): string {
  if (mode === 'light') return 'Day palette is on and will stay on.';
  if (mode === 'dark') return 'Night palette is on and will stay on.';
  return isNightNow()
    ? 'Auto mode: it is past 6:30 PM, so the night palette is active right now.'
    : 'Auto mode: the day palette is active now; it will switch at 6:30 PM.';
}

export function renderAppSettings(root: HTMLElement): void {
  const mode = getThemeMode();
  root.innerHTML = `
    <div class="page page--narrow settings">
      <header class="page-head"><div><p class="eyebrow">${iconGear}<span>Preferences</span></p><h1 id="app-settings-title">Settings</h1><p>How Final Review looks and moves on this device.</p></div></header>
      <section class="card" aria-labelledby="appearance-title">
        <div class="card-title"><h2 id="appearance-title">Appearance</h2></div>
        <div class="theme-options" role="radiogroup" aria-labelledby="appearance-title">
          ${MODES.map((m) => `
            <label class="theme-option${m.value === mode ? ' is-active' : ''}" data-mode="${m.value}">
              <input type="radio" name="theme-mode" value="${m.value}"${m.value === mode ? ' checked' : ''} />
              <span class="row-icon">${m.icon}</span>
              <span class="theme-option-label">${escapeHtml(m.label)}</span>
              <span class="theme-option-desc">${escapeHtml(m.description)}</span>
            </label>`).join('')}
        </div>
        <p class="hint" id="theme-status" aria-live="polite">${statusLine(mode)}</p>
      </section>
      <section class="card" aria-labelledby="motion-title">
        <div class="card-title"><h2 id="motion-title">Motion and extras</h2></div>
        <div class="stack" style="--s: 18px">
          <label class="switch"><input type="checkbox" id="pref-backdrop"${backdropEnabled() ? ' checked' : ''} /><span>Animated background<small class="hint block">The drifting, dividing cells behind the page. Turn off to save battery.</small></span></label>
          <label class="switch"><input type="checkbox" id="pref-reduced"${getPref('motion') === 'reduced' ? ' checked' : ''} /><span>Reduce motion<small class="hint block">Stops animations and transitions, and keeps the background still. Your system's reduced-motion setting is always respected.</small></span></label>
          <label class="switch"><input type="checkbox" id="pref-game"${getPref('game') !== 'off' ? ' checked' : ''} /><span>Game layer<small class="hint block">Streaks and celebration marks. Your study data is kept either way.</small></span></label>
        </div>
      </section>
    </div>`;

  root.querySelectorAll<HTMLInputElement>('input[name="theme-mode"]').forEach((input) => {
    input.addEventListener('change', () => {
      const selected = input.value as ThemeMode;
      setThemeMode(selected);
      root.querySelectorAll<HTMLElement>('.theme-option').forEach((el) => el.classList.toggle('is-active', el.dataset.mode === selected));
      root.querySelector('#theme-status')!.textContent = statusLine(selected);
    });
  });
  root.querySelector<HTMLInputElement>('#pref-backdrop')!.addEventListener('change', (e) => setBackdrop((e.target as HTMLInputElement).checked));
  root.querySelector<HTMLInputElement>('#pref-reduced')!.addEventListener('change', (e) => setPref('motion', (e.target as HTMLInputElement).checked ? 'reduced' : 'full'));
  root.querySelector<HTMLInputElement>('#pref-game')!.addEventListener('change', (e) => setPref('game', (e.target as HTMLInputElement).checked ? 'on' : 'off'));
}
