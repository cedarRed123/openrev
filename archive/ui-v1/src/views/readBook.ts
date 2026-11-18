import { escapeHtml } from '../dom';
import { lastWileyPage, saveWileyPage, WILEY_BOOKS, wileyPageUrl } from './bookPanel';

/** A lightweight launcher for the user's licensed Wiley Reader titles. */
export function renderReadBook(root: HTMLElement, requestedBookId: string | null, requestedPage: number | null): void {
  const book = WILEY_BOOKS.find((item) => item.id === requestedBookId) ?? WILEY_BOOKS[0];
  if (!book) {
    root.innerHTML = '<section class="settings-screen"><h1>Read book</h1><p>No books are configured yet.</p></section>';
    return;
  }

  const initialPage = requestedPage ?? lastWileyPage(book.id);
  root.innerHTML = `
    <section class="settings-screen" aria-labelledby="read-book-title">
      <a href="#/" class="back-link">&larr; Home</a>
      <p class="eyebrow">Licensed reader</p>
      <h1 id="read-book-title">Read book</h1>
      <h2>${escapeHtml(book.title)}</h2>
      <p>${escapeHtml(book.subtitle)}</p>
      <label for="wiley-page">Page</label>
      <input id="wiley-page" type="number" min="1" step="1" value="${initialPage}" inputmode="numeric" />
      <p class="hint">The book opens on Wiley Reader, where your access and reading position stay with your Wiley account.</p>
      <a class="btn btn-primary" id="open-wiley-book" href="${wileyPageUrl(book, initialPage)}" target="_blank" rel="noopener noreferrer">Open page ${initialPage} in Wiley Reader</a>
    </section>
  `;

  const input = root.querySelector<HTMLInputElement>('#wiley-page')!;
  const link = root.querySelector<HTMLAnchorElement>('#open-wiley-book')!;
  const sync = (): void => {
    const page = Math.max(1, Math.trunc(Number(input.value) || 1));
    input.value = String(page);
    saveWileyPage(book.id, page);
    link.href = wileyPageUrl(book, page);
    link.textContent = `Open page ${page} in Wiley Reader`;
    history.replaceState(null, '', `#/read-book/${encodeURIComponent(book.id)}/${page}`);
  };
  input.addEventListener('change', sync);
  link.addEventListener('click', sync);
}
