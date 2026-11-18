/**
 * Look-and-feel preferences the learner controls in Settings. Each one is a localStorage key that is
 * mirrored onto <html> as a data attribute, so the stylesheet does the work (see the end of ui.css).
 *   frev-motion   'full' | 'reduced'  -> data-motion   (reduced: no animation, backdrop holds still)
 *   frev-game     'on' | 'off'        -> data-game     (off: hides everything marked .game-only)
 *   frev-backdrop 'on' | 'off'        -> owned by backdrop.ts (off: the canvas is removed)
 */
import { setBackdrop } from './backdrop';
import { readStored, writeStored } from './draft';

export type Pref = 'motion' | 'game';
const DEFAULT: Record<Pref, string> = { motion: 'full', game: 'on' };

export function getPref(pref: Pref): string {
  return readStored(`frev-${pref}`) ?? DEFAULT[pref];
}

export function setPref(pref: Pref, value: string): void {
  writeStored(`frev-${pref}`, value);
  document.documentElement.dataset[pref] = value;
  if (pref === 'motion') setBackdrop(undefined); // restart so the backdrop picks up the new motion setting
}

export function applyPrefs(): void {
  for (const pref of ['motion', 'game'] as const) document.documentElement.dataset[pref] = getPref(pref);
}
