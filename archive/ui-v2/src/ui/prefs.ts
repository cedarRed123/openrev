/**
 * Look-and-feel preferences the learner controls in Settings. Each one is a localStorage key that is
 * mirrored onto <html> as a data attribute, so the stylesheet does the work (see the end of ui.css).
 *   frev-motion   'full' | 'reduced'  -> data-motion   (reduced: no animation, backdrop holds still)
 *   frev-game     'on' | 'off'        -> data-game     (off: hides everything marked .game-only)
 *   frev-backdrop 'on' | 'off'        -> owned by backdrop.ts (off: the canvas is removed)
 */
import { setBackdrop } from './backdrop';

export type Pref = 'motion' | 'game';
const DEFAULT: Record<Pref, string> = { motion: 'full', game: 'on' };

export function getPref(pref: Pref): string {
  try { return localStorage.getItem(`frev-${pref}`) ?? DEFAULT[pref]; } catch { return DEFAULT[pref]; }
}

export function setPref(pref: Pref, value: string): void {
  try { localStorage.setItem(`frev-${pref}`, value); } catch { /* storage unavailable: applies for this page only */ }
  document.documentElement.dataset[pref] = value;
  if (pref === 'motion') setBackdrop(undefined); // restart so the backdrop picks up the new motion setting
}

export function applyPrefs(): void {
  for (const pref of ['motion', 'game'] as const) document.documentElement.dataset[pref] = getPref(pref);
}
