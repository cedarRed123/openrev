import { getPrivateBlob, privateUrl } from '../privateFiles';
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
 * The book index is owner-only: scripts/build-book-data.mjs splits book-index-full.json into files
 * that scripts/upload-private.mjs puts under `private/book-data/` in Storage on every deploy, next to
 * the page scans in `private/book-pages/`. Nothing is imported per account. The browser keeps the data fresh by
 * re-reading the tiny manifest at most once a day (or on demand from the Book index page); a new manifest
 * version drops the in-memory caches.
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
    const blob = await getPrivateBlob('book-data/manifest.json', true);
    if (!blob) return null;
    const manifest = JSON.parse(await blob.text()) as BookManifest;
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
  manifestPromise ??= resolveManifest(false).then((r) => {
    if (!r.manifest) manifestPromise = null; // signed out, offline or not the owner: ask again next time
    return r.manifest;
  });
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
    const blob = await getPrivateBlob(`book-data/${rel}`);
    return blob ? (JSON.parse(await blob.text()) as T) : null;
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

/** The scanned page's object URL, or null when that scan is missing or the account is not the owner. */
export async function loadPageImage(_folderId: string, chunk: number, page: number): Promise<string | null> {
  const id = `${chunk}_${page}`;
  let pending = imageCache.get(id);
  if (!pending) {
    pending = privateUrl(`book-pages/${id}.webp`);
    imageCache.set(id, pending);
  }
  return pending;
}
