import { escapeHtml } from '../dom';

/**
 * Split-flap digits: the app's way of showing a number that matters (what is due, days to a test, a score).
 * Each character is a small dark tile with a seam; the tiles fall into place once when they appear.
 * Screen readers get the plain value through `label` (or the value itself).
 */
export function flaps(value: number | string, size: 'lg' | 'md' | 'sm' = 'lg', label?: string): string {
  const text = typeof value === 'number' ? value.toLocaleString() : value;
  return `<span class="flaps${size === 'lg' ? '' : ` flaps--${size}`}" role="img" aria-label="${escapeHtml(label ?? text)}">${[...text].map((ch, i) => `<span style="--i:${i}" aria-hidden="true">${escapeHtml(ch)}</span>`).join('')}</span>`;
}
