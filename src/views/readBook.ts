import { escapeHtml } from '../dom';
import { iconArrowRight, iconBook } from '../icons';
import { lastWileyPage, saveWileyPage, WILEY_BOOKS, wileyPageUrl } from './bookPanel';
import './readBook.css';

/** A lightweight launcher for the user's licensed Wiley Reader titles. */
export function renderReadBook(root: HTMLElement, requestedBookId: string | null, requestedPage: number | null): void {
  const book = WILEY_BOOKS.find((item) => item.id === requestedBookId) ?? WILEY_BOOKS[0];
  if (!book) {
    root.innerHTML = '<div class="view view--narrow"><div class="panel blank"><strong>Read book</strong><span class="dim">No books are configured yet.</span></div></div>';
    return;
  }

  const initialPage = requestedPage ?? lastWileyPage(book.id);
  root.innerHTML = `
    <div class="view rb-view" role="region" aria-labelledby="read-book-title">
      <header class="sign">
        <div>
          <p class="sign-where">Licensed reader</p>
          <h1 id="read-book-title">Read book</h1>
        </div>
        <div class="sign-actions"><a href="#/" class="backlink">${iconArrowRight}Home</a></div>
      </header>
      <div class="grid grid--stretch">
        <section class="panel panel--sign col-7 rb-book">
          <div class="rb-cover" aria-hidden="true">${iconBook}</div>
          <div class="col" style="--s: 8px">
            <p class="sign-where">${escapeHtml(book.subtitle)}</p>
            <h2>${escapeHtml(book.title)}</h2>
            <p class="dim">The book opens on Wiley Reader, where your access and reading position stay with your Wiley account.</p>
          </div>
        </section>
        <section class="panel col-5 rb-open">
          <div class="form-row">
            <label for="wiley-page">Page</label>
            <input id="wiley-page" class="textbox rb-page-input" type="number" min="1" step="1" value="${initialPage}" inputmode="numeric" />
            <span class="help">Your page is remembered on this device.</span>
          </div>
          <a class="button button--signal button--large button--wide" id="open-wiley-book" href="${wileyPageUrl(book, initialPage)}" target="_blank" rel="noopener noreferrer">Open page ${initialPage} in Wiley Reader</a>
          <a class="button button--wide" href="#/book-index">Book index ${iconArrowRight}</a>
        </section>
      </div>
    </div>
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
