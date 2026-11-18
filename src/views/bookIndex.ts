import type { User } from 'firebase/auth';
import { type BookManifest, bookDataCheckedAt, loadBookManifest, refreshBookData } from '../book/store';
import { escapeHtml } from '../dom';
import { iconArrowRight, iconBook, iconCards, iconList, iconSearch } from '../icons';
import { flaps } from '../ui/flaps';
import { chapters } from '../quizzes';
import './bookIndex.css';

/**
 * Status page for the book index. The OCR text, question links, vocabulary and page scans ship with the
 * app (see scripts/build-book-data.mjs), so there is nothing to import: every deploy updates the book,
 * the browser re-checks once a day, and "Refresh now" checks immediately.
 */
export async function renderBookIndex(root: HTMLElement, _user: User, _folderId: string | null): Promise<void> {
  root.innerHTML = `
    <div class="view bi-view">
      <header class="sign">
        <div>
          <p class="sign-where">Textbook</p>
          <h1>Book index</h1>
          <p>The textbook text, question links and page scans come with the app.</p>
        </div>
        <div class="sign-actions"><a href="#/" class="backlink">${iconArrowRight}Home</a></div>
      </header>
      <div class="grid grid--stretch">
        <section class="panel col-8 bi-status" aria-label="Book index status">
          <div class="panel-head"><h2>What is in your copy</h2></div>
          <div id="book-status"><div class="ghost bi-ghost" role="status"><span class="visually-hidden">Checking the book index…</span></div></div>
        </section>
        <section class="panel panel--sign col-4 bi-refresh">
          <h2>Check for updates</h2>
          <p class="dim">
            Nothing needs to be imported or uploaded: when the book index changes in the repository, the next
            deploy publishes it. Your browser re-checks for a newer version once a day. Use the button to check now.
          </p>
          <button id="book-refresh" class="button button--signal button--large" type="button">Refresh now</button>
          <p id="book-message" class="help" role="status" aria-live="polite"></p>
        </section>
      </div>
    </div>
  `;

  const status = root.querySelector<HTMLDivElement>('#book-status')!;
  const button = root.querySelector<HTMLButtonElement>('#book-refresh')!;
  const message = root.querySelector<HTMLParagraphElement>('#book-message')!;

  const linkedFor = async (manifest: BookManifest): Promise<string> => {
    const medChapters = chapters.filter((c) => c.chapter < 100);
    const covered = medChapters.filter((c) => manifest.chapters.includes(c.chapter)).length;
    return `${covered} of ${medChapters.length} quiz chapters have linked passages`;
  };

  const show = async (manifest: BookManifest | null): Promise<void> => {
    if (!manifest) {
      status.innerHTML = `<div class="callout callout--bad" role="alert">The book index could not be loaded. Check your connection and try again.</div>`;
      return;
    }
    const checked = bookDataCheckedAt();
    status.innerHTML = `
      <div class="bi-grid">
        <div class="figure">${flaps(manifest.textPages, 'md')}<small>${iconBook} Pages of book text</small><span class="help">${manifest.bookTerms} mined word elements</span></div>
        <div class="figure">${flaps(manifest.linkedQuestions, 'md')}<small>${iconList} Question links</small><span class="help">${escapeHtml(await linkedFor(manifest))}</span></div>
        <div class="figure">${flaps(manifest.pageImages, 'md')}<small>${iconCards} Page scans</small><span class="help">pages available to view</span></div>
      </div>
      <ul class="board bi-facts">
        <li class="board-row"><span class="board-main">Version<small>${escapeHtml(manifest.version)}, built ${escapeHtml(new Date(manifest.generatedAt).toLocaleString())}</small></span></li>
        <li class="board-row"><span class="board-main">Last checked<small>${checked ? escapeHtml(new Date(checked).toLocaleString()) : 'just now'}</small></span></li>
      </ul>
      <a class="button button--go bi-search" href="#/read-book">${iconSearch} Read the book</a>`;
  };

  await show(await loadBookManifest());

  button.addEventListener('click', async () => {
    button.disabled = true;
    message.className = 'help';
    message.textContent = 'Checking…';
    try {
      const { manifest, changed } = await refreshBookData();
      await show(manifest);
      if (!manifest) {
        message.className = 'help bi-bad';
        message.textContent = 'Could not reach the server. The copy already on this device is still in use.';
      } else {
        message.className = 'help bi-good';
        message.textContent = changed ? 'Updated to the newest book index.' : 'Already up to date.';
      }
    } finally {
      button.disabled = false;
    }
  });
}
