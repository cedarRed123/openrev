/**
 * Where the look-and-feel preferences (theme, backdrop, motion, game layer) are read and written.
 * Normally that is localStorage. While Settings is open a draft is in force: writes stay in memory, so a
 * preview changes what is on screen but not what is saved. A reload or a closed tab therefore loses the
 * preview and nothing else. `endDraft(true)` (Save) writes the draft to localStorage; `endDraft(false)` forgets it.
 */
let draft: Map<string, string> | null = null;

export function readStored(key: string): string | null {
  const drafted = draft?.get(key);
  if (drafted !== undefined) return drafted;
  try { return localStorage.getItem(key); } catch { return null; /* private mode etc. */ }
}

export function writeStored(key: string, value: string): void {
  if (draft) { draft.set(key, value); return; }
  try { localStorage.setItem(key, value); } catch { /* storage unavailable: applies for this page only */ }
}

export function beginDraft(): void {
  draft = new Map();
}

export function endDraft(keep: boolean): void {
  const pending = draft;
  draft = null;
  if (keep) pending?.forEach((value, key) => writeStored(key, value));
}
