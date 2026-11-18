export type ThemeMode = 'auto' | 'light' | 'dark';

const THEME_KEY = 'frev-theme-mode';
/** Night starts at 6:30 PM local time. */
const NIGHT_START_HOUR = 18;
const NIGHT_START_MINUTE = 30;
/** Re-evaluate the auto theme periodically so it flips without a reload. */
const CHECK_INTERVAL_MS = 60_000;

let intervalId: number | undefined;
const listeners = new Set<() => void>();

export function getThemeMode(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'auto') return raw;
  } catch {
    /* private mode etc. */
  }
  return 'auto';
}

export function setThemeMode(mode: ThemeMode): void {
  try {
    localStorage.setItem(THEME_KEY, mode);
  } catch {
    /* ignore */
  }
  applyTheme();
  listeners.forEach((cb) => cb());
}

export function onThemeChange(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function isNightNow(now: Date = new Date()): boolean {
  const minutes = now.getHours() * 60 + now.getMinutes();
  return minutes >= NIGHT_START_HOUR * 60 + NIGHT_START_MINUTE;
}

export function effectiveTheme(): 'light' | 'dark' {
  const mode = getThemeMode();
  if (mode === 'dark') return 'dark';
  if (mode === 'light') return 'light';
  return isNightNow() ? 'dark' : 'light';
}

/** Matches `--field` in ui/ui.css; tints the mobile browser bars (iOS Safari toolbar above the keyboard). */
const THEME_COLOR = { light: '#d3e8da', dark: '#020a06' } as const;

export function applyTheme(): void {
  const theme = effectiveTheme();
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
}

export function initTheme(): void {
  applyTheme();
  if (intervalId !== undefined) window.clearInterval(intervalId);
  intervalId = window.setInterval(() => {
    const before = document.documentElement.dataset.theme;
    applyTheme();
    if (document.documentElement.dataset.theme !== before) {
      listeners.forEach((cb) => cb());
    }
  }, CHECK_INTERVAL_MS);
}
