import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { isCourseChapter } from './quizzes';
import type { Folder, FolderSort, FolderTool } from './types';

export const DEFAULT_FOLDER_NAME = 'Med Terms';
export const UNFILED_ID = '__unfiled__';

/** The med-terminology textbook belongs to any folder that holds its chapters; course folders have none. */
export function folderUsesMedBook(folder: Folder): boolean {
  return folder.name.toLowerCase() === DEFAULT_FOLDER_NAME.toLowerCase() || folder.chapters.some((c) => !isCourseChapter(c));
}

export { isCourseChapter };

export interface FolderState {
  folders: Folder[];
  sort: FolderSort;
  /** Playlist item ids the user has checked off (`chapter:4`, `tool:wordbank`). */
  done: string[];
  /** Chapters marked as completed by the user. */
  completedChapters: number[];
}

function userRef(uid: string) {
  return doc(db, 'users', uid);
}

export function newFolderId(): string {
  return `f-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

const ALL_TOOLS: FolderTool[] = ['grammar', 'wordbank', 'transliteration', 'declensions', 'counting', 'soap'];

export function createFolder(name: string, order: number, tools: FolderTool[] = []): Folder {
  const now = Date.now();
  return {
    id: newFolderId(),
    name,
    chapters: [],
    tools,
    order,
    hidden: false,
    collapsed: false,
    createdAt: now,
    updatedAt: now,
  };
}

/** Guards against half-written or hand-edited docs so the menu can always render. */
function normalize(raw: unknown, index: number): Folder | null {
  if (!raw || typeof raw !== 'object') return null;
  const f = raw as Partial<Folder>;
  if (typeof f.id !== 'string' || typeof f.name !== 'string') return null;
  const now = Date.now();
  return {
    id: f.id,
    name: f.name,
    chapters: Array.isArray(f.chapters) ? f.chapters.filter((c) => typeof c === 'number') : [],
    tools: Array.isArray(f.tools)
      ? (f.tools.filter((t) => ALL_TOOLS.includes(t as FolderTool)) as FolderTool[])
      : [],
    order: typeof f.order === 'number' ? f.order : index,
    hidden: f.hidden === true,
    collapsed: f.collapsed === true,
    createdAt: typeof f.createdAt === 'number' ? f.createdAt : now,
    updatedAt: typeof f.updatedAt === 'number' ? f.updatedAt : now,
  };
}

const SORTS: FolderSort[] = ['manual', 'name-asc', 'name-desc', 'created-desc', 'created-asc'];

/**
 * Reads the saved folders, seeding a single "Med Terms" folder holding every
 * chapter the first time a user opens the menu.
 */
export async function loadFolderState(uid: string, allChapters: number[]): Promise<FolderState> {
  const snap = await getDoc(userRef(uid));
  const data = snap.exists() ? snap.data() : undefined;
  const rawFolders = data?.folders;
  const rawSort = data?.folderSort;
  const sort: FolderSort = SORTS.includes(rawSort) ? rawSort : 'manual';
  const done: string[] = Array.isArray(data?.playlistDone)
    ? data.playlistDone.filter((id: unknown): id is string => typeof id === 'string')
    : [];
  const completedChapters: number[] = Array.isArray(data?.completedChapters)
    ? data.completedChapters.filter((c: unknown): c is number => typeof c === 'number')
    : [];

  if (Array.isArray(rawFolders) && rawFolders.length) {
    const folders = rawFolders
      .map((f, i) => normalize(f, i))
      .filter((f): f is Folder => f !== null)
      .sort((a, b) => a.order - b.order);
    if (folders.length) {
      const version = typeof data?.foundationsVersion === 'number' ? data.foundationsVersion : 0;
      let changed = false;

      // Drop chapters that no longer exist in the build (a retired drill like
      // the old complete-vocabulary chapter, say). Otherwise a folder keeps
      // carrying a dead number forever — it can't render a card, but it still
      // inflates the folder's chapter count and can strand pages other groups.
      const allChaptersSet = new Set(allChapters);
      for (const f of folders) {
        const kept = f.chapters.filter((c) => allChaptersSet.has(c));
        if (kept.length !== f.chapters.length) {
          f.chapters = kept;
          f.updatedAt = Date.now();
          changed = true;
        }
      }

      // The study-guide chapters (history, word formation, prescription abbreviations,
      // etc.) and the four study tools are meant to always be reachable from Med
      // Terms. Earlier versions of this migration only ran once each, version-gated,
      // and at least one of them never actually stuck for some accounts — so this
      // check no longer trusts the version number alone. Every load, it verifies
      // the real state (is each chapter filed anywhere? is each tool present?) and
      // repairs anything missing, rather than assuming a past migration succeeded.
      const studyChapters: number[] = [
        0, 0.1, 0.2, 0.3, 0.5, 0.6, 0.7, 1,
        5.7, 5.8, 5.9, 5.95, 6.1, 6.2, 7.1, 7.8, 7.9, 7.95, 9.8, 9.9, 9.95, 11.8, 11.9, 11.96, 11.97, 14.8, 14.9, 14.95, 14.96, 15.8, 15.9,
        1.75, 2.75, 3.75, 4.75, 5.75, 6.75, 7.75, 8.75, 9.75, 10.75, 11.75, 12.75, 13.75, 14.75, 15.75,
      ];
      const studyTools: FolderTool[] = ['transliteration', 'declensions', 'counting', 'grammar', 'wordbank', 'soap'];
      const missingChapters = studyChapters.filter(
        (c) => allChapters.includes(c) && !folders.some((f) => f.chapters.includes(c)),
      );
      let med = folders.find((f) => f.name.toLowerCase() === DEFAULT_FOLDER_NAME.toLowerCase());
      const missingTools = studyTools.filter((t) => !med || !hasTool(med, t));
      if (missingChapters.length || missingTools.length) {
        if (!med) { med = createFolder(DEFAULT_FOLDER_NAME, folders.length); folders.push(med); }
        med.chapters = [...new Set([...med.chapters, ...missingChapters])].sort((a, b) => a - b);
        med.tools = [...new Set([...(med.tools ?? []), ...missingTools])];
        changed = true;
      }

      // Remove the retired course folder only when it has no remaining content.
      for (let i = folders.length - 1; i >= 0; i--) {
        const folder = folders[i]!;
        if (folder.name === 'KIN 352 Sport Pedagogy' && !folder.chapters.length && !folder.tools?.length) {
          folders.splice(i, 1);
          changed = true;
        }
      }

      if (version < 2 || changed) {
        await setDoc(userRef(uid), { folders, foundationsVersion: 2 }, { merge: true });
      }
      return { folders, sort, done, completedChapters };
    }
  }

  // The seeded medical-terminology folder gets every study tool.
  const seeded = createFolder(DEFAULT_FOLDER_NAME, 0, [...ALL_TOOLS]);
  seeded.chapters = allChapters.filter((c) => !isCourseChapter(c));
  const fresh = [seeded];

  await setDoc(userRef(uid), { folders: fresh, foundationsVersion: 2 }, { merge: true });
  return { folders: fresh, sort, done, completedChapters };
}

export async function saveFolders(uid: string, folders: Folder[]): Promise<void> {
  await setDoc(userRef(uid), { folders }, { merge: true });
}

export async function saveFolderSort(uid: string, sort: FolderSort): Promise<void> {
  await setDoc(userRef(uid), { folderSort: sort }, { merge: true });
}

/** Persists which "Next up" playlist items the user has checked off. */
export async function savePlaylistDone(uid: string, done: string[]): Promise<void> {
  await setDoc(userRef(uid), { playlistDone: done }, { merge: true });
}

/** Persists which chapters the user has marked as complete. */
export async function saveCompletedChapters(uid: string, completed: number[]): Promise<void> {
  await setDoc(userRef(uid), { completedChapters: completed }, { merge: true });
}

export function sortFolders(folders: Folder[], sort: FolderSort): Folder[] {
  const copy = [...folders];
  switch (sort) {
    case 'name-asc':
      return copy.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
    case 'name-desc':
      return copy.sort((a, b) => b.name.localeCompare(a.name, undefined, { sensitivity: 'base' }));
    case 'created-desc':
      return copy.sort((a, b) => b.createdAt - a.createdAt);
    case 'created-asc':
      return copy.sort((a, b) => a.createdAt - b.createdAt);
    case 'manual':
      return copy.sort((a, b) => a.order - b.order);
  }
}

/** Chapters that exist in the app but are not filed anywhere. */
export function unfiledChapters(folders: Folder[], allChapters: number[]): number[] {
  const filed = new Set(folders.flatMap((f) => f.chapters));
  return allChapters.filter((c) => !filed.has(c));
}

/** Removes a chapter from every folder, then files it under `targetId` if given. */
export function moveChapter(folders: Folder[], chapter: number, targetId: string | null): void {
  const now = Date.now();
  for (const folder of folders) {
    const index = folder.chapters.indexOf(chapter);
    if (index !== -1) {
      folder.chapters.splice(index, 1);
      folder.updatedAt = now;
    }
  }
  if (!targetId || targetId === UNFILED_ID) return;
  const target = folders.find((f) => f.id === targetId);
  if (!target) return;
  target.chapters.push(chapter);
  target.chapters.sort((a, b) => a - b);
  target.updatedAt = now;
}

/** Applies a drag result and renumbers `order` so manual mode is stable. */
export function reorderFolders(folders: Folder[], draggedId: string, beforeId: string | null): void {
  const from = folders.findIndex((f) => f.id === draggedId);
  if (from === -1) return;
  const [dragged] = folders.splice(from, 1);
  const to = beforeId ? folders.findIndex((f) => f.id === beforeId) : folders.length;
  folders.splice(to === -1 ? folders.length : to, 0, dragged!);
  folders.forEach((f, i) => {
    f.order = i;
  });
}

/** The folder a chapter is filed under, or null when it is unfiled. */
export function folderForChapter(folders: Folder[], chapter: number): Folder | null {
  return folders.find((f) => f.chapters.includes(chapter)) ?? null;
}

export function hasTool(folder: Folder, tool: FolderTool): boolean {
  return (folder.tools ?? []).includes(tool);
}

export function toggleTool(folder: Folder, tool: FolderTool): void {
  const tools = new Set(folder.tools ?? []);
  if (tools.has(tool)) tools.delete(tool);
  else tools.add(tool);
  folder.tools = [...tools];
  folder.updatedAt = Date.now();
}

export { ALL_TOOLS };
