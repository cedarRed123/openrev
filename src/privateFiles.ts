import { getBlob, getStorage, ref } from 'firebase/storage';
import { isOwner } from './access';
import { firebaseApp, isUsingFirebaseEmulators } from './firebaseApp';
import { auth } from './firebaseAuth';

/**
 * Owner-only files (textbook scans, book index, course files). They are not in Hosting: they live
 * under `private/` in Storage, where storage.rules lets only the verified owner read them, so a guessed
 * URL returns nothing. Against the emulators there is no Storage, so the dev server serves them
 * from disk instead (vite.config.ts).
 */
const storage = getStorage(firebaseApp);
const cache = new Map<string, Promise<Blob | null>>();
const urls = new Map<string, Promise<string | null>>();

/**
 * A path under `private/`, e.g. `book-pages/1_6.webp`, or null when the account may not read it or the
 * file is missing. Hits are kept for the session (`fresh` re-reads); misses are retried next time.
 */
export function getPrivateBlob(path: string, fresh = false): Promise<Blob | null> {
  let pending = fresh ? undefined : cache.get(path);
  if (!pending) {
    pending = auth.authStateReady().then(async () => {
      if (!isOwner(auth.currentUser)) return null;
      try {
        return isUsingFirebaseEmulators
          ? await fetch(`/__private/${path}`).then((res) => (res.ok ? res.blob() : null))
          : await getBlob(ref(storage, `private/${path}`));
      } catch {
        return null;
      }
    });
    cache.set(path, pending);
    void pending.then((blob) => { if (!blob && cache.get(path) === pending) cache.delete(path); });
  }
  return pending;
}

/** An object URL for a private file; the same URL is reused for the whole session. */
export function privateUrl(path: string): Promise<string | null> {
  let pending = urls.get(path);
  if (!pending) {
    pending = getPrivateBlob(path).then((blob) => (blob ? URL.createObjectURL(blob) : null));
    urls.set(path, pending);
    void pending.then((url) => { if (!url && urls.get(path) === pending) urls.delete(path); });
  }
  return pending;
}

const PRIVATE = /^\/?((?:book-pages|course-files)\/[^?#]+)/;
const privatePath = (value: string | null): string | null => {
  const match = value && PRIVATE.exec(value);
  return match ? decodeURIComponent(match[1]) : null;
};

function hydrate(img: HTMLImageElement): void {
  const path = privatePath(img.getAttribute('src'));
  if (!path) return;
  img.removeAttribute('src');
  void privateUrl(path).then((url) => { if (url) img.src = url; });
}

/**
 * Screens write `<img src="course-files/…">` and `<a href="course-files/…">` as plain markup. This swaps
 * those for authenticated object URLs as they appear, so no screen needs to know the files are private.
 */
export function watchPrivateMedia(): void {
  const scan = (node: Node): void => {
    if (!(node instanceof Element)) return;
    if (node instanceof HTMLImageElement) hydrate(node);
    node.querySelectorAll('img').forEach(hydrate);
  };
  new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'attributes') scan(record.target);
      else record.addedNodes.forEach(scan);
    }
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });
  document.addEventListener('click', (event) => {
    const link = (event.target as Element).closest?.('a');
    const path = privatePath(link?.getAttribute('href') ?? null);
    if (!link || !path) return;
    event.preventDefault();
    const tab = window.open('', '_blank'); // opened now so the popup blocker sees the click
    void privateUrl(path).then((url) => { if (url && tab) tab.location.href = url; else tab?.close(); });
  });
}
