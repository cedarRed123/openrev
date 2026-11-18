import type { User } from 'firebase/auth';
import { type BookManifest, bookDataCheckedAt, loadBookManifest, refreshBookData } from '../book/store';
import { escapeHtml } from '../dom';
import { chapters } from '../quizzes';

/**
 * Status page for the book index. The OCR text, question links, vocabulary and page scans ship with the
 * app (see scripts/build-book-data.mjs), so there is nothing to import: every deploy updates the book,
 * the browser re-checks once a day, and "Refresh now" checks immediately.
 */
export async function renderBookIndex(root: HTMLElement, _user: User, _folderId: string | null): Promise<void> {
  root.innerHTML = `
    <div class="settings-screen">
      <a href="#/" class="back-link">&larr; Home</a>
      <h1>Book index</h1>
      <p class="subtitle">The textbook text, question links and page scans come with the app.</p>
      <p class="hint">
        Nothing needs to be imported or uploaded: when the book index changes in the repository, the next
        deploy publishes it. Your browser re-checks for a newer version once a day. Use the button to check now.
      </p>
      <div id="book-status"><p class="loading">Checking the book index…</p></div>
      <button id="book-refresh" class="btn btn-primary" type="button">Refresh now</button>
      <p id="book-message" class="hint" role="status" aria-live="polite"></p>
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
      status.innerHTML = `<p class="saved-msg-error">The book index could not be loaded. Check your connection and try again.</p>`;
      return;
    }
    const checked = bookDataCheckedAt();
    status.innerHTML = `
      <ul class="coverage-list">
        <li><span>Version</span><span class="hint">${escapeHtml(manifest.version)} · built ${escapeHtml(new Date(manifest.generatedAt).toLocaleString())}</span></li>
        <li><span>Book text</span><span class="hint">${manifest.textPages} pages · ${manifest.bookTerms} mined word elements</span></li>
        <li><span>Question links</span><span class="hint">${manifest.linkedQuestions} questions · ${escapeHtml(await linkedFor(manifest))}</span></li>
        <li><span>Page scans</span><span class="hint">${manifest.pageImages} pages available to view</span></li>
        <li><span>Last checked</span><span class="hint">${checked ? escapeHtml(new Date(checked).toLocaleString()) : 'just now'}</span></li>
      </ul>`;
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
        message.className = 'hint saved-msg-error';
        message.textContent = 'Could not reach the server. The copy already on this device is still in use.';
      } else {
        message.className = 'hint saved-msg';
        message.textContent = changed ? 'Updated to the newest book index.' : 'Already up to date.';
      }
    } finally {
      button.disabled = false;
    }
  });
}
