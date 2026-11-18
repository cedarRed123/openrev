import { type BookLocation, loadBookPage, loadPageImage } from '../book/store';
import { escapeHtml } from '../dom';
import { iconBook, iconChevron, iconClose } from '../icons';
import { routeSignal } from '../routeScope';
import './bookPanel.css';

export interface WileyBook {
  id: string;
  title: string;
  subtitle: string;
  isbn: string;
}

export const WILEY_BOOKS: WileyBook[] = [
  {
    id: 'greek-latin-medical-terminology',
    title: 'Greek and Latin Roots of Medical and Scientific Terminologies',
    subtitle: 'Medical terminology',
    isbn: '9781118358559',
  },
];

const WILEY_PAGE_KEY = 'frev-wiley-page:';

export function wileyPageUrl(book: WileyBook, page: number): string {
  return `https://read.wiley.com/books/${book.isbn}/page/${Math.max(1, Math.trunc(page))}/section/top-of-page`;
}

export function lastWileyPage(bookId: string): number {
  const page = Number(localStorage.getItem(`${WILEY_PAGE_KEY}${bookId}`));
  return Number.isInteger(page) && page > 0 ? page : 1;
}

export function saveWileyPage(bookId: string, page: number): void {
  localStorage.setItem(`${WILEY_PAGE_KEY}${bookId}`, String(Math.max(1, Math.trunc(page))));
}

export interface BookPanelOptions {
  /** Folder (class) whose book this passage lives in. */
  folderId: string;
  /** Every relevant passage for the question, best match first. */
  locations: BookLocation[];
  /** Which of `locations` to open on. Defaults to the first. */
  index?: number;
  /** Citation line shown in the header, e.g. `Chapter 5 · PHARMACEUTICAL LATIN`. */
  citation: string;
  /** Optional licensed Wiley title to open at the same page. */
  wileyBook?: WileyBook;
}

type ViewMode = 'scan' | 'text' | 'wiley';

const VIEW_KEY = 'frev-quiz-book-view';

let closeOpenPanel: (() => void) | null = null;

/** Opens the book at a specific paragraph, highlighted in either view. */
export function openBookPanel(options: BookPanelOptions): void {
  closeOpenPanel?.();

  const locations = options.locations;
  if (!locations.length) return;
  let passage = Math.min(Math.max(options.index ?? 0, 0), locations.length - 1);
  let active: BookLocation = locations[passage]!;
  let chunk = active.chunk;
  let landingPage = active.page;
  let targetPara = active.para;
  let page = landingPage;
  let mode: ViewMode = localStorage.getItem(VIEW_KEY) === 'text' ? 'text' : 'scan';

  // A drawer that slides in from the right: one opaque slab over a solid scrim.
  const overlay = document.createElement('div');
  overlay.className = 'bp';
  overlay.innerHTML = `
    <div class="bp-scrim"></div>
    <aside class="bp-drawer" role="dialog" aria-modal="true" aria-labelledby="book-title">
      <header class="drawer-head bp-head">
        <span class="bp-icon">${iconBook}</span>
        <div class="bp-title">
          <p class="bp-where">In the book</p>
          <h2 id="book-title">${escapeHtml(options.citation)}</h2>
        </div>
        <button type="button" class="button button--quiet button--icon bp-close" aria-label="Close book">${iconClose}</button>
      </header>
      <div class="bp-tools">
        <div class="tabs bp-view-toggle" role="group" aria-label="View">
          <button type="button" data-mode="scan">Scan</button>
          <button type="button" data-mode="text">Text</button>
          ${options.wileyBook ? '<button type="button" data-mode="wiley">Go there in book</button>' : ''}
        </div>
        ${
          locations.length > 1
            ? `<nav class="bp-passages" aria-label="Relevant passages">
                 ${locations
                   .map(
                     (loc, i) =>
                       `<button type="button" class="tag" data-passage="${i}" title="Part ${loc.chunk}, page ${loc.page}">${i + 1}. p.${loc.page}</button>`,
                   )
                   .join('')}
               </nav>`
            : ''
        }
      </div>
      <div class="bp-body" tabindex="0"></div>
      <footer class="bp-foot">
        <button type="button" class="button bp-prev">${iconChevron}<span>Previous</span></button>
        <span class="bp-locator" aria-live="polite"></span>
        <button type="button" class="button bp-next"><span>Next</span>${iconChevron}</button>
      </footer>
    </aside>
  `;
  document.body.appendChild(overlay);
  document.body.classList.add('book-open');
  overlay.querySelector<HTMLElement>('.bp-close')!.focus();

  const body = overlay.querySelector<HTMLDivElement>('.bp-body')!;
  const locator = overlay.querySelector<HTMLSpanElement>('.bp-locator')!;
  const prevBtn = overlay.querySelector<HTMLButtonElement>('.bp-prev')!;
  const nextBtn = overlay.querySelector<HTMLButtonElement>('.bp-next')!;
  const toggle = overlay.querySelector<HTMLDivElement>('.bp-view-toggle')!;

  const sig = routeSignal();
  function close(): void {
    sig.removeEventListener('abort', close);
    document.removeEventListener('keydown', onKeydown);
    document.body.classList.remove('book-open');
    overlay.remove();
    closeOpenPanel = null;
  }
  closeOpenPanel = close;
  sig.addEventListener('abort', close); // the panel lives on <body>, so it must not outlive its route

  function onKeydown(e: KeyboardEvent): void {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') void show(page - 1);
    else if (e.key === 'ArrowRight') void show(page + 1);
  }
  document.addEventListener('keydown', onKeydown);
  overlay.querySelector('.bp-scrim')!.addEventListener('click', close);
  overlay.querySelector('.bp-close')!.addEventListener('click', close);
  prevBtn.addEventListener('click', () => void show(page - 1));
  nextBtn.addEventListener('click', () => void show(page + 1));

  toggle.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-mode]');
    if (!btn) return;
    mode = btn.dataset.mode as ViewMode;
    localStorage.setItem(VIEW_KEY, mode);
    void show(page);
  });

  const chips = overlay.querySelector<HTMLElement>('.bp-passages');
  chips?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-passage]');
    if (!btn) return;
    goToPassage(Number(btn.dataset.passage));
  });

  /** Jumps to another of the question's relevant passages, re-anchoring the highlight. */
  function goToPassage(index: number): void {
    passage = index;
    active = locations[passage]!;
    chunk = active.chunk;
    landingPage = active.page;
    targetPara = active.para;
    syncPassages();
    void show(landingPage);
  }

  function syncPassages(): void {
    for (const btn of chips?.querySelectorAll<HTMLElement>('[data-passage]') ?? []) {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.passage) === passage));
    }
  }

  function locatorText(): string {
    const where = `Part ${chunk} · page ${page}`;
    return locations.length > 1 ? `${where} · passage ${passage + 1} of ${locations.length}` : where;
  }

  function syncToggle(): void {
    for (const btn of toggle.querySelectorAll<HTMLElement>('[data-mode]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.mode === mode));
    }
  }

  /** Only the page we were sent to gets the highlight. */
  const highlightIndex = (p: number): number | null => (p === landingPage ? targetPara : null);

  async function renderScan(p: number): Promise<boolean> {
    const [url, data] = await Promise.all([
      loadPageImage(options.folderId, chunk, p),
      loadBookPage(options.folderId, chunk, p),
    ]);
    if (!url) return false;
    const idx = highlightIndex(p);
    const bbox = idx !== null ? (active.bbox ?? data?.paragraphs[idx]?.bbox) : undefined;
    const marker = bbox
      ? `<div class="bp-marker" style="left:${bbox[0] * 100}%;top:${bbox[1] * 100}%;width:${(bbox[2] - bbox[0]) * 100}%;height:${(bbox[3] - bbox[1]) * 100}%"></div>`
      : '';
    body.innerHTML = `<div class="bp-scan">
        <img src="${url}" alt="Scanned page ${p}" decoding="async" />
        ${marker}
      </div>`;
    const markerEl = body.querySelector<HTMLElement>('.bp-marker');
    if (markerEl) {
      // Wait for layout so the marker's offset is real before scrolling to it.
      requestAnimationFrame(() => markerEl.scrollIntoView({ block: 'center' }));
    } else {
      body.scrollTop = 0;
    }
    return true;
  }

  async function renderText(p: number): Promise<boolean> {
    const data = await loadBookPage(options.folderId, chunk, p);
    if (!data) return false;
    const idx = highlightIndex(p);
    body.innerHTML = data.paragraphs.length
      ? data.paragraphs
          .map((para, i) => {
            const isTarget = i === idx;
            return `<p class="bp-para${isTarget ? ' is-target' : ''}"${isTarget ? ' data-target="1"' : ''}>${escapeHtml(para.text)}</p>`;
          })
          .join('')
      : `<p class="bp-empty">This page is mostly figures — no text was recognised on it.</p>`;
    const target = body.querySelector<HTMLElement>('[data-target="1"]');
    if (target) target.scrollIntoView({ block: 'center' });
    else body.scrollTop = 0;
    return true;
  }

  async function show(nextPage: number): Promise<void> {
    if (nextPage < 1) return;
    body.innerHTML = `<p class="bp-empty" role="status">Loading page…</p>`;
    syncToggle();

    if (mode === 'wiley' && options.wileyBook) {
      page = nextPage;
      saveWileyPage(options.wileyBook.id, page);
      const url = wileyPageUrl(options.wileyBook, page);
      body.innerHTML = `<div class="bp-empty"><p>Open page ${page} in your licensed Wiley Reader copy.</p><p><a class="button button--go" href="${url}" target="_blank" rel="noopener noreferrer">Open Wiley Reader</a></p></div>`;
      locator.textContent = `Wiley Reader · page ${page}`;
      prevBtn.disabled = page <= 1;
      return;
    }

    const ok = mode === 'scan' ? await renderScan(nextPage) : await renderText(nextPage);
    if (!ok) {
      // Fall back to text if this page's scan is not shipped, so the panel is
      // never simply empty.
      if (mode === 'scan' && (await renderText(nextPage))) {
        page = nextPage;
        locator.textContent = `${locatorText()} · scan not available`;
        prevBtn.disabled = page <= 1;
        return;
      }
      if (nextPage !== page) {
        body.innerHTML = `<p class="bp-empty">No further pages in this part of the book.</p>`;
      } else {
        body.innerHTML = `<p class="bp-empty">This page is not in the book index.</p>`;
      }
      locator.textContent = locatorText();
      return;
    }
    page = nextPage;
    locator.textContent = locatorText();
    prevBtn.disabled = page <= 1;
  }

  syncPassages();
  void show(page);
}
