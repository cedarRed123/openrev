import { escapeHtml } from '../dom';
import { getThemeMode, isNightNow, setThemeMode, type ThemeMode } from '../theme';

interface ModeOption {
  value: ThemeMode;
  label: string;
  description: string;
}

const MODES: ModeOption[] = [
  {
    value: 'auto',
    label: 'Auto',
    description: 'Day palette by day; switches to the night palette automatically after 6:30 PM.',
  },
  { value: 'light', label: 'Always day', description: 'Keep the light palette at all times.' },
  { value: 'dark', label: 'Always night', description: 'Keep the dark forest-green palette at all times.' },
];

export function renderAppSettings(root: HTMLElement): void {
  const mode = getThemeMode();
  root.innerHTML = `
    <section class="settings-screen" aria-labelledby="app-settings-title">
      <h1 id="app-settings-title">Settings</h1>
      <h2>Appearance</h2>
      <div class="theme-options" role="radiogroup" aria-label="Appearance">
        ${MODES.map(
          (m) => `
          <label class="theme-option${m.value === mode ? ' is-active' : ''}" data-mode="${m.value}">
            <input type="radio" name="theme-mode" value="${m.value}"${m.value === mode ? ' checked' : ''} />
            <span class="theme-option-label">${escapeHtml(m.label)}</span>
            <span class="theme-option-desc">${escapeHtml(m.description)}</span>
          </label>`,
        ).join('')}
      </div>
      <p class="hint" id="theme-status">${statusLine(mode)}</p>
    </section>
  `;

  root.querySelectorAll<HTMLInputElement>('input[name="theme-mode"]').forEach((input) => {
    input.addEventListener('change', () => {
      const selected = input.value as ThemeMode;
      setThemeMode(selected);
      root.querySelectorAll('.theme-option').forEach((el) => {
        el.classList.toggle('is-active', (el as HTMLElement).dataset.mode === selected);
      });
      const status = root.querySelector('#theme-status');
      if (status) status.textContent = statusLine(selected);
    });
  });
}

function statusLine(mode: ThemeMode): string {
  if (mode === 'light') return 'Day palette is on and will stay on.';
  if (mode === 'dark') return 'Night palette is on and will stay on.';
  return isNightNow()
    ? 'Auto mode: it is past 6:30 PM, so the night palette is active right now.'
    : 'Auto mode: the day palette is active now; it will switch at 6:30 PM.';
}
