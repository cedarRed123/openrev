import type { User } from 'firebase/auth';
import { type BookManifest, bookDataCheckedAt, loadBookManifest, refreshBookData } from '../book/store';
import { escapeHtml } from '../dom';
import { iconBook, iconCards, iconList, iconSearch } from '../icons';
import { chapters } from '../quizzes';
import './bookIndex.css';

/**
 * Status page for the book index. The OCR text, question links, vocabulary and page scans ship with the
 * app (see scripts/build-book-data.mjs), so there is nothing to import: every deploy updates the book,
 * the browser re-checks once a day, and "Refresh now" checks immediately.
 */
export async function renderBookIndex(root: HTMLElement, _user: User, _folderId: string | null): Promise<void> {
  root.innerHTML = `
    <div class="page bi-page">
      <header class="page-head">
        <div>
          <p class="eyebrow">Textbook</p>
          <h1>Book index</h1>
          <p>The textbook text, question links and page scans come with the app.</p>
        </div>
        <a href="#/" class="btn btn--ghost">&larr; Home</a>
      </header>
      <div class="bento">
        <section class="card card--deep span-8 bi-status" aria-label="Book index status">
          <div class="card-title"><h2>What is in your copy</h2></div>
          <div id="book-status"><div class="skeleton bi-skeleton" role="status"><span class="sr-only">Checking the book index…</span></div></div>
        </section>
        <section class="card span-4 bi-refresh">
          <h2>Check for updates</h2>
          <p class="hint">
            Nothing needs to be imported or uploaded: when the book index changes in the repository, the next
            deploy publishes it. Your browser re-checks for a newer version once a day. Use the button to check now.
          </p>
          <button id="book-refresh" class="btn btn--primary btn--lg" type="button">Refresh now</button>
          <p id="book-message" class="hint" role="status" aria-live="polite"></p>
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
      status.innerHTML = `<p class="note note--bad" role="alert">The book index could not be loaded. Check your connection and try again.</p>`;
      return;
    }
    const checked = bookDataCheckedAt();
    status.innerHTML = `
      <div class="bi-grid">
        <div class="stat"><span class="num num--md">${manifest.textPages}</span><span class="muted">${iconBook} Pages of book text</span><small class="muted">${manifest.bookTerms} mined word elements</small></div>
        <div class="stat"><span class="num num--md">${manifest.linkedQuestions}</span><span class="muted">${iconList} Question links</span><small class="muted">${escapeHtml(await linkedFor(manifest))}</small></div>
        <div class="stat"><span class="num num--md">${manifest.pageImages}</span><span class="muted">${iconCards} Page scans</span><small class="muted">pages available to view</small></div>
      </div>
      <ul class="rows bi-facts">
        <li class="row"><span class="row-main">Version<small class="muted">${escapeHtml(manifest.version)} · built ${escapeHtml(new Date(manifest.generatedAt).toLocaleString())}</small></span></li>
        <li class="row"><span class="row-main">Last checked<small class="muted">${checked ? escapeHtml(new Date(checked).toLocaleString()) : 'just now'}</small></span></li>
      </ul>
      <a class="btn btn--lime bi-search" href="#/read-book">${iconSearch} Read the book</a>`;
  };

  await show(await loadBookManifest());

  button.addEventListener('click', async () => {
    button.disabled = true;
    message.className = 'hint';
    message.textContent = 'Checking…';
    try {
      const { manifest, changed } = await refreshBookData();
      await show(manifest);
      if (!manifest) {
        message.className = 'hint bi-bad';
        message.textContent = 'Could not reach the server. The copy already on this device is still in use.';
      } else {
        message.className = 'hint bi-good';
        message.textContent = changed ? 'Updated to the newest book index.' : 'Already up to date.';
      }
    } finally {
      button.disabled = false;
    }
  });
}
