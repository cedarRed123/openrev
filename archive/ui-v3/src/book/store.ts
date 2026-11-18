/** A paragraph's box on the scanned page, normalised to 0..1. */
export type BBox = [number, number, number, number];

/** Where in the scanned book a paragraph lives. */
export interface BookLocation {
  chunk: number;
  page: number;
  para: number;
  bbox?: BBox;
}

export interface BookMatch extends BookLocation {
  /** First couple of sentences of the matched paragraph, shown on the card. */
  preview: string;
  score: number;
}

export interface BookParagraph {
  text: string;
  bbox: BBox;
}

export interface BookPage {
  chunk: number;
  page: number;
  paragraphs: BookParagraph[];
}

/**
 * All question -> paragraph matches for one quiz chapter. A question usually has
 * several relevant passages, best first.
 */
export type ChapterMatches = Record<string, BookMatch[]>;

/**
 * The book index ships with the app: scripts/build-book-data.mjs splits book-index-full.json into
 * static files under /book-data/ on every build, and the page scans live under /book-pages/. A deploy
 * therefore updates the book for everyone, with nothing to import. The browser keeps the data fresh by
 * re-reading the tiny manifest at most once a day (or on demand from the Book index page); every data
 * URL carries the manifest version, so a new version never serves stale files.
 */
export interface BookManifest {
  version: string;
  generatedAt: string;
  textPages: number;
  linkedQuestions: number;
  bookTerms: number;
  pageImages: number;
  chunks: number[];
  chapters: number[];
}

const BASE = `${import.meta.env.BASE_URL}book-data/`;
const PAGES_BASE = `${import.meta.env.BASE_URL}book-pages/`;
const STORED_KEY = 'bookData:manifest';
const DAY_MS = 24 * 60 * 60 * 1000;

interface StoredManifest {
  manifest: BookManifest;
  checkedAt: number;
}

function readStored(): StoredManifest | null {
  try {
    const raw = localStorage.getItem(STORED_KEY);
    const parsed = raw ? (JSON.parse(raw) as StoredManifest) : null;
    return parsed?.manifest?.version ? parsed : null;
  } catch {
    return null;
  }
}

function writeStored(value: StoredManifest): void {
  try {
    localStorage.setItem(STORED_KEY, JSON.stringify(value));
  } catch { /* private mode: the manifest is simply re-read next time */ }
}

const matchCache = new Map<string, Promise<ChapterMatches | null>>();
const chunkCache = new Map<number, Promise<Map<number, BookPage> | null>>();
const imageCache = new Map<string, Promise<string | null>>();
let manifestPromise: Promise<BookManifest | null> | null = null;

/** Drops cached book data, e.g. after a refresh finds a new version. */
export function clearBookCaches(): void {
  matchCache.clear();
  chunkCache.clear();
  imageCache.clear();
}

async function fetchManifest(): Promise<BookManifest | null> {
  try {
    const res = await fetch(`${BASE}manifest.json`, { cache: 'no-cache' });
    if (!res.ok) return null;
    const manifest = (await res.json()) as BookManifest;
    return manifest?.version ? manifest : null;
  } catch {
    return null;
  }
}

async function resolveManifest(force: boolean): Promise<{ manifest: BookManifest | null; changed: boolean }> {
  const stored = readStored();
  if (!force && stored && Date.now() - stored.checkedAt < DAY_MS) {
    return { manifest: stored.manifest, changed: false };
  }
  const fresh = await fetchManifest();
  if (!fresh) return { manifest: stored?.manifest ?? null, changed: false }; // offline: keep what we have
  writeStored({ manifest: fresh, checkedAt: Date.now() });
  const changed = stored?.manifest.version !== fresh.version;
  if (changed) clearBookCaches();
  return { manifest: fresh, changed };
}

/** The current book manifest; re-read from the server at most once a day. */
export function loadBookManifest(): Promise<BookManifest | null> {
  manifestPromise ??= resolveManifest(false).then((r) => r.manifest);
  return manifestPromise;
}

/** Call at startup so the daily version check happens in the background. */
export function syncBookDataIfStale(): void {
  void loadBookManifest();
}

/** Manual refresh: re-read the manifest now and drop cached data when the version moved. */
export async function refreshBookData(): Promise<{ manifest: BookManifest | null; changed: boolean; checkedAt: number }> {
  const result = await resolveManifest(true);
  manifestPromise = Promise.resolve(result.manifest);
  return { ...result, checkedAt: readStored()?.checkedAt ?? Date.now() };
}

/** When the manifest was last confirmed against the server. */
export function bookDataCheckedAt(): number | null {
  return readStored()?.checkedAt ?? null;
}

async function fetchData<T>(rel: string): Promise<T | null> {
  const manifest = await loadBookManifest();
  if (!manifest) return null;
  try {
    const res = await fetch(`${BASE}${rel}?v=${manifest.version}`);
    if (!res.ok) return null;
    // Hosting rewrites unknown paths to the app shell, which must not be parsed as data.
    if (!(res.headers.get('content-type') ?? '').includes('json')) return null;
    return (await res.json()) as T;
  } catch (err) {
    console.error(`Failed to load book data ${rel}`, err);
    return null;
  }
}

/**
 * Matches for a chapter, or null when the chapter has none (for example a course that is not
 * taught from this book). `folderId` is kept for callers that still pass it; the book is global.
 */
export async function loadChapterMatches(_folderId: string, chapter: number): Promise<ChapterMatches | null> {
  let pending = matchCache.get(String(chapter));
  if (!pending) {
    pending = fetchData<{ matches: ChapterMatches }>(`matches/${chapter}.json`).then((data) => data?.matches ?? null);
    matchCache.set(String(chapter), pending);
  }
  return pending;
}

export async function loadBookPage(_folderId: string, chunk: number, page: number): Promise<BookPage | null> {
  let pending = chunkCache.get(chunk);
  if (!pending) {
    pending = fetchData<BookPage[]>(`pages/${chunk}.json`).then((pages) =>
      pages ? new Map(pages.map((p) => [p.page, p])) : null,
    );
    chunkCache.set(chunk, pending);
  }
  return (await pending)?.get(page) ?? null;
}

/** The scanned page's URL, or null when that scan is not shipped. */
export async function loadPageImage(_folderId: string, chunk: number, page: number): Promise<string | null> {
  const id = `${chunk}_${page}`;
  let pending = imageCache.get(id);
  if (!pending) {
    const url = `${PAGES_BASE}${id}.webp`;
    pending = (async () => {
      try {
        const res = await fetch(url, { method: 'HEAD' });
        return res.ok && (res.headers.get('content-type') ?? '').startsWith('image/') ? url : null;
      } catch {
        return null;
      }
    })();
    imageCache.set(id, pending);
  }
  return pending;
}
