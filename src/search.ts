/** Pure matching for the launcher (Ctrl+K). No DOM, no Vite imports: scripts/check-search.mjs runs it under plain Node. */

export type SearchGroup = 'Continue' | 'Pages' | 'Chapters' | 'Terms';

export interface SearchItem {
  group: SearchGroup;
  label: string;
  detail?: string;
  href: string;
  /** Extra words that should match (chapter number, term meaning). */
  keys?: string;
  /** Optional SVG markup for the row; the launcher falls back to the group icon. */
  icon?: string;
}

/** Most results shown per group while typing. */
export const MAX_PER_GROUP = 8;

const words = (text: string): string[] => text.toLowerCase().split(/[^\p{L}\p{N}.]+/u).filter(Boolean);

/** Lower is better: 0 whole word, 1 word prefix, 2 anywhere. -1 when the token is absent. */
function tokenScore(hay: string, hayWords: string[], token: string): number {
  if (hayWords.includes(token)) return 0;
  if (hayWords.some((w) => w.startsWith(token))) return 1;
  return hay.includes(token) ? 2 : -1;
}

/**
 * Items matching every space-separated token of `query` (case-insensitive), best first within each group, at most
 * `cap` per group. An empty query returns every Pages item and nothing else.
 */
export function searchItems(items: readonly SearchItem[], query: string, cap = MAX_PER_GROUP): SearchItem[] {
  const tokens = words(query);
  if (!tokens.length) return items.filter((i) => i.group === 'Pages');
  const scored: { item: SearchItem; score: number; order: number }[] = [];
  items.forEach((item, order) => {
    const hay = `${item.label} ${item.keys ?? ''} ${item.detail ?? ''}`.toLowerCase();
    const hayWords = words(hay);
    let score = 0;
    for (const token of tokens) {
      const s = tokenScore(hay, hayWords, token);
      if (s < 0) return;
      score += s;
    }
    scored.push({ item, score, order });
  });
  scored.sort((a, b) => a.score - b.score || a.order - b.order);
  const taken: Record<string, number> = {};
  const out = scored.filter(({ item }) => (taken[item.group] = (taken[item.group] ?? 0) + 1) <= cap).map((s) => s.item);
  const rank = (g: SearchGroup): number => ['Pages', 'Chapters', 'Terms'].indexOf(g);
  return out.sort((a, b) => rank(a.group) - rank(b.group)); // stable: best-first order survives inside a group
}
