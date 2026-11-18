/**
 * Click a section figure to see it large in an overlay. The picture grows out of the thumbnail
 * and shrinks back into it on close (Escape, the close button, or a click anywhere).
 */
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

let dialog: HTMLDialogElement | null = null;
let source: HTMLImageElement | null = null;
let closing = false;

function ensureDialog(): HTMLDialogElement {
  if (dialog) return dialog;
  dialog = document.createElement('dialog');
  dialog.className = 'fig-zoom';
  dialog.setAttribute('aria-label', 'Enlarged figure');
  dialog.innerHTML = `
    <button type="button" class="fig-zoom-close button button--small" aria-label="Close enlarged figure">Close</button>
    <figure class="fig-zoom-frame"><img alt="" /><figcaption></figcaption></figure>`;
  dialog.addEventListener('click', () => void closeZoom());
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); void closeZoom(); });
  document.body.append(dialog);
  return dialog;
}

/** Transform that puts the big image exactly over the thumbnail. */
function fromThumb(big: HTMLImageElement, thumb: HTMLImageElement): string {
  const a = thumb.getBoundingClientRect();
  const b = big.getBoundingClientRect();
  if (!a.width || !b.width) return 'scale(0.9)';
  const dx = a.left + a.width / 2 - (b.left + b.width / 2);
  const dy = a.top + a.height / 2 - (b.top + b.height / 2);
  return `translate(${dx}px, ${dy}px) scale(${a.width / b.width}, ${a.height / b.height})`;
}

export function openZoom(thumb: HTMLImageElement): void {
  const d = ensureDialog();
  if (d.open) return;
  source = thumb;
  const big = d.querySelector('img')!;
  big.src = thumb.currentSrc || thumb.src;
  big.alt = thumb.alt;
  d.querySelector('figcaption')!.textContent = thumb.closest('figure')?.querySelector('figcaption')?.textContent ?? '';
  d.showModal();
  d.querySelector<HTMLButtonElement>('.fig-zoom-close')!.focus();
  if (reduced()) return;
  const run = () => {
    big.animate([{ transform: fromThumb(big, thumb), opacity: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 340, easing: EASE });
    d.animate([{ backgroundColor: 'rgb(4, 9, 14 / 0)' }, { backgroundColor: 'rgb(4, 9, 14 / 0.82)' }], { duration: 260, easing: 'ease-out' });
  };
  if (big.complete) run(); else big.addEventListener('load', run, { once: true });
}

export async function closeZoom(): Promise<void> {
  const d = dialog;
  if (!d?.open || closing) return;
  closing = true;
  const big = d.querySelector('img')!;
  if (!reduced()) {
    const visible = source?.isConnected && source.getBoundingClientRect().width > 0;
    const to = visible ? fromThumb(big, source!) : 'scale(0.85)';
    await Promise.all([
      big.animate([{ transform: 'none', opacity: 1 }, { transform: to, opacity: visible ? 0.6 : 0 }], { duration: 240, easing: EASE, fill: 'forwards' }).finished,
      d.animate([{ backgroundColor: 'rgb(4, 9, 14 / 0.82)' }, { backgroundColor: 'rgb(4, 9, 14 / 0)' }], { duration: 240, easing: 'ease-in', fill: 'forwards' }).finished,
    ]).catch(() => undefined);
  }
  d.close();
  d.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  closing = false;
  if (source?.isConnected) source.closest<HTMLElement>('.fig-thumb')?.focus();
  source = null;
}

document.addEventListener('click', (event) => {
  const btn = (event.target as Element | null)?.closest<HTMLElement>('.fig-thumb');
  const img = btn?.querySelector('img');
  if (img) openZoom(img);
});
