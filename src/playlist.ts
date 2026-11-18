import { escapeHtml } from './dom';
import { iconCheck } from './icons';
import { SCHEDULE } from './data/schedule';
import { chapterLabel, chapters, totalQuestions } from './quizzes';
import type { ChapterProgressSummary, Folder, FolderTool } from './types';

export type PlaylistItem = {
  id: string;
  kind: 'chapter' | 'tool';
  title: string;
  label: string;
  href: string;
  importance: number;
  chapter?: number;
  tool?: FolderTool;
};

/** Base order follows the book's study sequence, with exam-focused material first. */
const CHAPTER_IMPORTANCE: Record<number, number> = {
  0.5: 120,
  1: 118,
  2: 116,
  3: 114,
  0.6: 112,
  0.7: 110,
  0: 106,
  0.1: 104,
  0.2: 102,
  0.3: 100,
  4: 86,
  5: 84,
  // Every test's "History & Important Figures" and "Cram Review" chapters rank
  // above that test's plain chapters — cram sheets are meant to be revisited
  // right before the test, so they get first priority once a test is close.
  // Coverage-gap quizzes: book material the Final Review sheets do not test.
  1.75: 60,
  2.75: 60,
  3.75: 60,
  4.75: 60,
  5.75: 60,
  6.75: 60,
  7.75: 60,
  8.75: 60,
  9.75: 60,
  10.75: 60,
  11.75: 60,
  12.75: 60,
  13.75: 60,
  14.75: 60,
  15.75: 60,
  5.7: 68,
  5.8: 65,
  5.9: 70,
  5.95: 72,
  7.8: 65,
  7.9: 70,
  7.95: 72,
  9.95: 72,
  9.8: 65,
  9.9: 70,
  11.8: 65,
  11.9: 70,
  11.96: 72,
  11.97: 70,
  14.8: 65,
  14.9: 70,
  15.8: 65,
  15.9: 70,
};

const TOOL_META: Record<FolderTool, { label: string; title: string; href: (folderId: string) => string; importance: number }> = {
  declensions: { label: 'Declension lab', title: 'Reproduce Latin declensions', href: () => '#/declensions', importance: 111 },
  counting: { label: 'Counting lab', title: 'Read Greek, Latin and Roman number forms', href: () => '#/counting', importance: 110 },
  soap: { label: 'SOAP notes lab', title: 'Read clinical progress notes', href: () => '#/soap', importance: 112 },
  wordbank: { label: 'Word bank flashcards', title: 'Review roots and combining forms', href: (id) => `#/wordbank/${encodeURIComponent(id)}`, importance: 109 },
  grammar: { label: 'Grammar guide', title: 'Review cases, gender and number', href: () => '#/grammar', importance: 105 },
  transliteration: { label: 'Medical term lab', title: 'Build and interpret medical terms', href: () => '#/transliteration', importance: 96 },
};

function chapterItem(num: number): PlaylistItem | null {
  const chapter = chapters.find((entry) => entry.chapter === num);
  if (!chapter) return null;
  return {
    id: `chapter:${num}`,
    kind: 'chapter',
    chapter: num,
    title: chapter.title,
    label: chapterLabel(chapter, num),
    href: `#/quiz/${num}`,
    importance: CHAPTER_IMPORTANCE[num] ?? 50,
  };
}

/** Build one deterministic queue for a folder. Empty folders still get no fake items. */
export function folderPlaylist(
  folder: Folder | null,
  summaries?: Record<number, ChapterProgressSummary>,
  allChapterNumbers: number[] = chapters.map((chapter) => chapter.chapter),
): PlaylistItem[] {
  const chapterNumbers = folder ? folder.chapters : allChapterNumbers;
  const items = chapterNumbers.map(chapterItem).filter((item): item is PlaylistItem => Boolean(item));
  if (folder) {
    for (const tool of folder.tools ?? []) {
      const meta = TOOL_META[tool];
      if (!meta) continue;
      items.push({ id: `tool:${tool}`, kind: 'tool', tool, title: meta.title, label: meta.label, href: meta.href(folder.id), importance: meta.importance });
    }
  }
  // Earliest test first; tools lead, chapters the schedule doesn't name trail.
  const testRank = (item: PlaylistItem): number => {
    if (item.kind === 'tool') return -1;
    const unit = SCHEDULE.find((u) => u.quizChapters.includes(item.chapter!));
    return unit ? unit.test : SCHEDULE.length + 1;
  };
  return items.sort((a, b) => {
    const byTest = testRank(a) - testRank(b);
    if (byTest) return byTest;
    const progressDelta = (item: PlaylistItem): number => {
      if (item.kind !== 'chapter' || item.chapter === undefined || !summaries?.[item.chapter]) return 0;
      const summary = summaries[item.chapter]!;
      const total = totalQuestions(chapters.find((chapter) => chapter.chapter === item.chapter)!);
      if (!total || summary.answeredCount >= total) return -12;
      return Math.round((1 - summary.correctCount / Math.max(1, total)) * 12);
    };
    return (b.importance + progressDelta(b)) - (a.importance + progressDelta(a));
  });
}

/**
 * Puts checked-off items after everything still outstanding, without disturbing
 * the relative order within either group — so ticking one off just slides it
 * down instead of reshuffling the whole queue.
 */
export function sortPlaylistForDisplay(items: PlaylistItem[], done: ReadonlySet<string>): PlaylistItem[] {
  const pending = items.filter((item) => !done.has(item.id));
  const finished = items.filter((item) => done.has(item.id));
  return [...pending, ...finished];
}

export function playlistListHtml(
  items: PlaylistItem[],
  currentId?: string,
  limit?: number,
  done: ReadonlySet<string> = new Set(),
): string {
  const ordered = sortPlaylistForDisplay(items, done);
  const shown = typeof limit === 'number' ? ordered.slice(0, limit) : ordered;
  return shown.length
    ? `<ol class="playlist-list">${shown.map((item, index) => {
        const isDone = done.has(item.id);
        return `
        <li class="playlist-item${item.id === currentId ? ' is-current' : ''}${isDone ? ' is-done' : ''}">
          <button
            type="button"
            class="playlist-check"
            data-playlist-toggle="${escapeHtml(item.id)}"
            aria-pressed="${isDone}"
            title="${isDone ? 'Mark not done (undo)' : 'Mark done'}"
            aria-label="${isDone ? 'Mark not done' : 'Mark done'}"
          >${iconCheck}</button>
          <a href="${escapeHtml(item.href)}" class="playlist-link">
            <span class="playlist-position">${isDone ? '' : index + 1}</span>
            <span class="playlist-copy"><strong>${escapeHtml(item.label)}</strong><span>${escapeHtml(item.title)}</span></span>
            ${item.id === currentId ? '<span class="playlist-current">Current</span>' : ''}
          </a>
        </li>`;
      }).join('')}</ol>`
    : '<p class="help">No study items are assigned to this folder yet.</p>';
}

export function playlistItemIndex(items: PlaylistItem[], id: string): number {
  return items.findIndex((item) => item.id === id);
}
