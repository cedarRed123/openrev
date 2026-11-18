import type { User } from 'firebase/auth';
import { signOutUser } from '../auth';
import { escapeHtml } from '../dom';
import {
  UNFILED_ID,
  createFolder,
  hasTool,
  loadFolderState,
  reorderFolders,
  saveCompletedChapters,
  savePlaylistDone,
  saveFolderSort,
  saveFolders,
  sortFolders,
  toggleTool,
  unfiledChapters,
} from '../folders';
import {
  iconBook,
  iconChevron,
  iconEdit,
  iconGrip,
  iconList,
  iconPlus,
  iconTrash,
} from '../icons';
import { dueCounts } from '../forecast';
import { watchProgressSummaries } from '../progress';
import { folderPlaylist, playlistListHtml, sortPlaylistForDisplay } from '../playlist';
import { chapterLabel, chapters, HISTORY_QUIZ_IDS, loadReviewChapters, reviewChapters, totalQuestions } from '../quizzes';
import { buildReviewQueue, endOfLocalDay } from '../reviewQueue';
import { loadFoundationCards, loadSrsForChapters, loadTermCards } from '../srsStore';
import { dayKey } from '../studyStats';
import { loadGrades } from '../testGrades';
import {
  CROSS_CUTTING_CHAPTERS,
  UNTESTED_CHAPTERS,
  SCHEDULE,
  bookChapterDueDates,
  bookChapterLabel,
  formatTestDate,
  nextTest,
  pageSpan,
  quizDueDate,
  testForChapter,
  testsExpired,
} from '../data/schedule';
import { FLASHCARDS, loadFlashcards } from '../book/terms';
import { termCardId } from '../scheduler';
import type { ChapterProgressSummary, Folder, FolderSort, FolderTool } from '../types';
import { onRouteEnd, routeSignal } from '../routeScope';

const TOOL_META: Record<FolderTool, { label: string; blurb: string; href: (id: string) => string }> = {
  transliteration: {
    label: 'Medical term lab',
    blurb: 'Build and interpret medical, diagnostic, surgical, and chemical terms',
    href: () => '#/transliteration',
  },
  declensions: {
    label: 'Declension lab',
    blurb: 'Declensions 1–5, nominative vs. genitive, gender and number',
    href: () => '#/declensions',
  },
  counting: {
    label: 'Counting lab',
    blurb: 'Greek, Latin and Roman number forms used in medicine and chemistry',
    href: () => '#/counting',
  },
  soap: {
    label: 'SOAP notes lab',
    blurb: 'Learn to read clinical progress notes and identify exam findings',
    href: () => '#/soap',
  },
  grammar: {
    label: 'Grammar guide',
    blurb: 'Cases, gender, declensions and plural rules',
    href: () => '#/grammar',
  },
  wordbank: {
    label: 'Word bank',
    blurb: 'Every root and combining form, with flashcards',
    href: (id) => `#/wordbank/${encodeURIComponent(id)}`,
  },
};

const COLLAPSED_TEST_GROUPS_KEY = 'frev-quiz-collapsed-test-groups';

function loadCollapsedTestGroups(): Set<string> {
  try {
    const raw = localStorage.getItem(COLLAPSED_TEST_GROUPS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []);
  } catch {
    return new Set();
  }
}

const SORT_LABELS: Record<FolderSort, string> = {
  manual: 'Manual order',
  'name-asc': 'Name (A–Z)',
  'name-desc': 'Name (Z–A)',
  'created-desc': 'Newest first',
  'created-asc': 'Oldest first',
};

/** Matches the ring's `--progress` transition in style.css (1.4s, ease-out quart). */
const COUNT_MS = 1400;

function countTo(el: HTMLElement, to: number): void {
  const from = Number(el.dataset.shown ?? 0);
  cancelAnimationFrame(Number(el.dataset.frame));
  const show = (n: number): void => {
    el.dataset.shown = String(n);
    el.textContent = n.toLocaleString();
  };
  if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) return show(to);
  const start = performance.now();
  const step = (now: number): void => {
    const t = Math.min(1, (now - start) / COUNT_MS);
    show(Math.round(from + (to - from) * (1 - (1 - t) ** 4)));
    if (t < 1) el.dataset.frame = String(requestAnimationFrame(step));
  };
  el.dataset.frame = String(requestAnimationFrame(step));
}

export async function renderMenu(root: HTMLElement, user: User): Promise<void> {
  const signal = routeSignal();
  root.innerHTML = `<div class="menu-screen"><p class="loading">Loading your progress…</p></div>`;

  const chapterNumbers = chapters.map((c) => c.chapter);
  const testChapterNumbers = reviewChapters.map((c) => c.chapter);
  // Progress streams live: the first snapshot renders the page, later ones (a quiz answered on
  // another device) refresh the overview and the library in place.
  let summaries: Record<number, ChapterProgressSummary> = {};
  let onProgress = (): void => {};
  const firstProgress = new Promise<void>((resolve) => {
    const stop = watchProgressSummaries(user.uid, chapterNumbers, (next) => {
      summaries = next;
      resolve();
      onProgress();
    });
    onRouteEnd(stop, signal);
  });
  const [, state, grades] = await Promise.all([
    firstProgress,
    loadFolderState(user.uid, chapterNumbers),
    loadGrades(user.uid).catch(() => ({}) as Record<number, number>), // the menu never waits on a failed extra
  ]);

  let folders = state.folders;
  let sort = state.sort;
  let renamingId: string | null = null;
  let draggedId: string | null = null;
  const playlistDone = new Set(state.done);
  const COMPLETED_KEY = `frev-quiz-completed-${user.uid}`;
  const loadLocalCompleted = (): number[] => {
    try {
      const raw = localStorage.getItem(COMPLETED_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((v): v is number => typeof v === 'number') : [];
    } catch {
      return [];
    }
  };
  const completedChapters = new Set<number>([
    ...(state.completedChapters ?? []),
    ...loadLocalCompleted(),
  ]);
  const expandedPlaylists = new Set<string>();
  const collapsedTestGroups = loadCollapsedTestGroups();
  const total = chapters.reduce((sum, chapter) => sum + totalQuestions(chapter), 0);
  const overviewTotals = () => {
    const answered = chapterNumbers.reduce((sum, num) => {
      if (completedChapters.has(num)) {
        const chapter = chapters.find((c) => c.chapter === num);
        return sum + (chapter ? totalQuestions(chapter) : 0);
      }
      return sum + (summaries[num]?.answeredCount ?? 0);
    }, 0);
    const correct = chapterNumbers.reduce((sum, num) => sum + (summaries[num]?.correctCount ?? 0), 0);
    return { answered, correct, percent: total ? Math.round(answered / total * 100) : 0 };
  };

  const persistPlaylistDone = () => {
    savePlaylistDone(user.uid, [...playlistDone]).catch((err) => console.error('Failed to save playlist progress', err));
  };
  const persistCompletedChapters = () => {
    const list = [...completedChapters];
    try {
      localStorage.setItem(COMPLETED_KEY, JSON.stringify(list));
    } catch {
      // ignore
    }
    saveCompletedChapters(user.uid, list).catch((err) => console.error('Failed to save completed chapters', err));
  };
  const persistCollapsedTestGroups = () => {
    localStorage.setItem(COLLAPSED_TEST_GROUPS_KEY, JSON.stringify([...collapsedTestGroups]));
  };

  /** One-click way back in: the chapter last opened if unfinished, else the top pending "Next up" item. */
  function continueTarget(): { href: string; label: string; detail: string } | null {
    const chapterCta = (num: number) => {
      const chapter = chapters.find((c) => c.chapter === num);
      if (!chapter || HISTORY_QUIZ_IDS.has(num) || completedChapters.has(num)) return null;
      const chapterTotal = totalQuestions(chapter);
      const done = summaries[num]?.answeredCount ?? 0;
      if (done >= chapterTotal) return null;
      return {
        href: `#/quiz/${num}`,
        label: `${chapterLabel(chapter, num)} — ${chapter.title}`,
        detail: `${done}/${chapterTotal} answered`,
      };
    };
    let last: string | null = null;
    try {
      last = localStorage.getItem(`frev-last-chapter-${user.uid}`);
    } catch {
      // ignore
    }
    const resumed = last === null ? null : chapterCta(Number(last));
    if (resumed) return resumed;
    for (const folder of sortFolders(folders, sort)) {
      const items = sortPlaylistForDisplay(folderPlaylist(folder, summaries, testChapterNumbers), playlistDone);
      for (const item of items) {
        if (playlistDone.has(item.id)) continue;
        if (item.chapter === undefined) return { href: item.href, label: `${item.label} — ${item.title}`, detail: 'Study tool' };
        const cta = chapterCta(item.chapter);
        if (cta) return cta;
      }
    }
    return null;
  }
  const cont = continueTarget();
  // Local date, not nextTest(): that takes the UTC date and is off by one in the evening.
  const today = dayKey(Date.now());
  const test = SCHEDULE.find((t) => t.date >= today);
  const days = test ? (Date.parse(test.date) - Date.parse(today)) / 86_400_000 : 0;
  const countdown = !test ? '' : days === 0 ? `Med Terms Test ${test.test} is today` : `Med Terms Test ${test.test} in ${days} day${days === 1 ? '' : 's'}`;

  root.innerHTML = `
    <div class="menu-screen">
      <section class="plan" aria-label="Study plan">
        <div class="plan-main">
          <h1>Study plan</h1>
          ${countdown ? `<p class="plan-exam"><mark>${escapeHtml(countdown)}</mark></p>` : ''}
          <p class="plan-due" id="due-today" hidden></p>
          <div class="plan-actions">
            ${cont
              ? `<a id="continue-cta" class="btn btn-primary continue-cta" href="${escapeHtml(cont.href)}"><span class="continue-cta-kicker">Continue studying</span><strong>${escapeHtml(cont.label)}</strong><span>${escapeHtml(cont.detail)}</span></a>`
              : ''}
            <p class="plan-review" id="today-review">Checking what is due…</p>
          </div>
        </div>
        <div class="hero-progress">
          <div class="progress-orbit" id="progress-orbit" role="img"><span><strong><span data-count="percent">0</span><small>%</small></strong><span>answered</span></span></div>
          <p id="progress-caption"></p>
        </div>
      </section>
      <header class="menu-header">
        <p class="subtitle">Signed in as ${escapeHtml(user.displayName ?? user.email ?? 'you')}</p>
        <div class="menu-actions">
          <a href="#/settings" class="btn btn-ghost">AI settings</a>
          <a href="#/book-index" class="btn btn-ghost">Book index</a>
          <button id="sign-out" class="btn btn-ghost">Sign out</button>
        </div>
      </header>
      <div class="study-stats" aria-label="Your study statistics">
        <div><span class="stat-icon">${iconBook}</span><span><strong data-count="chapters">0</strong><span>Chapters to explore</span></span></div>
        <div><span class="stat-icon">${iconEdit}</span><span><strong data-count="answered">0</strong><span>Questions answered</span></span></div>
        <div><span class="stat-icon">${iconPlus}</span><span><strong data-count="correct">0</strong><span>Correct answers</span></span></div>
      </div>
      <section class="todo" id="todo" aria-label="To do" hidden></section>
      <div class="library-heading" id="study-library"><h2>Your library</h2></div>
      <div class="folder-toolbar">
        <label class="toolbar-field">
          <span>Sort</span>
          <select id="folder-sort">
            ${(Object.keys(SORT_LABELS) as FolderSort[])
              .map(
                (value) =>
                  `<option value="${value}"${value === sort ? ' selected' : ''}>${SORT_LABELS[value]}</option>`,
              )
              .join('')}
          </select>
        </label>
        <button id="new-folder" class="btn btn-ghost btn-icon-text">${iconPlus}<span>New folder</span></button>
      </div>
      <div class="folder-list"></div>
    </div>
  `;

  const list = root.querySelector<HTMLDivElement>('.folder-list')!;
  const todo = root.querySelector<HTMLElement>('#todo')!;
  const orbit = root.querySelector<HTMLElement>('#progress-orbit')!;
  const caption = root.querySelector<HTMLElement>('#progress-caption')!;

  /** Sweeps the ring and counts the numbers from what is shown to the current totals. */
  function updateOverview(): void {
    const { answered, correct, percent } = overviewTotals();
    getComputedStyle(orbit).getPropertyValue('--progress'); // settle the old value so the ring transitions from it
    orbit.style.setProperty('--progress', `${percent}%`);
    orbit.setAttribute('aria-label', `${percent}% of questions answered`);
    caption.textContent = `${answered.toLocaleString()} of ${total.toLocaleString()} questions`;
    const counts: Record<string, number> = { percent, chapters: chapters.length, answered, correct };
    for (const el of root.querySelectorAll<HTMLElement>('[data-count]')) countTo(el, counts[el.dataset.count!] ?? 0);
  }
  const sortSelect = root.querySelector<HTMLSelectElement>('#folder-sort')!;

  const persistFolders = () => {
    saveFolders(user.uid, folders).catch((err) => console.error('Failed to save folders', err));
  };
  const persistSort = () => {
    saveFolderSort(user.uid, sort).catch((err) => console.error('Failed to save folder sort', err));
  };

  function folderStats(chapterList: number[]): { answered: number; total: number } {
    let answered = 0;
    let total = 0;
    for (const num of chapterList) {
      if (HISTORY_QUIZ_IDS.has(num)) continue;
      const chapter = chapters.find((c) => c.chapter === num);
      if (!chapter) continue;
      const chapterTotal = totalQuestions(chapter);
      total += chapterTotal;
      if (completedChapters.has(num)) {
        answered += chapterTotal;
      } else {
        answered += summaries[num]?.answeredCount ?? 0;
      }
    }
    return { answered, total };
  }

  function chapterCardHtml(num: number): string {
    if (HISTORY_QUIZ_IDS.has(num)) return '';
    const chapter = chapters.find((c) => c.chapter === num);
    if (!chapter) return '';
    const total = totalQuestions(chapter);
    const summary: ChapterProgressSummary | undefined = summaries[num];
    const done = summary?.answeredCount ?? 0;
    const correct = summary?.correctCount ?? 0;
    const pct = total ? Math.round((done / total) * 100) : 0;
    const isComplete = completedChapters.has(num);
    // Hide progress bar when chapter is marked complete
    const showProgressBar = !isComplete;
    return `
      <div class="chapter-cell${isComplete ? ' is-completed' : ''}">
        <div class="chapter-cell-top">
          <span class="chapter-card-num">${chapterLabel(chapter, num)}</span>
          <label class="chapter-check-label" title="${isComplete ? 'Mark section as incomplete' : 'Mark section as complete'}">
            <input
              type="checkbox"
              class="chapter-checkbox"
              data-chapter="${num}"
              ${isComplete ? 'checked' : ''}
              aria-label="Mark ${chapterLabel(chapter, num)} as complete"
            />
          </label>
        </div>
        <a class="chapter-card" href="#/quiz/${num}">
          <div class="chapter-card-title">${escapeHtml(chapter.title)}</div>
          ${showProgressBar
            ? `<div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>`
            : ''
          }
          <div class="chapter-card-stats">${done}/${total} answered · ${correct} correct</div>
        </a>
      </div>
    `;
  }

  /**
   * Splits a folder's chapters into the tests that cover them, following the
   * course reading schedule. Anything the schedule doesn't name (a chapter the
   * user filed into a folder of their own, say) falls into a trailing group so
   * it can never go missing from the menu.
   */
  function testGroups(folder: Folder): {
    key: string;
    heading: string | null;
    meta: string;
    /** HTML: the entered grade, or a link to enter it once test day arrives. */
    grade?: string;
    chapters: number[];
    isNext: boolean;
  }[] {
    const remaining = new Set(folder.chapters.filter((num) => !HISTORY_QUIZ_IDS.has(num)));
    const upcoming = nextTest();
    const today = dayKey(Date.now());
    const groups = [];

    for (const unit of SCHEDULE) {
      const mine = unit.quizChapters.filter((c) => remaining.has(c));
      for (const c of mine) remaining.delete(c);
      if (!mine.length) continue;
      const span = pageSpan(unit);
      groups.push({
        key: `test-${unit.test}`,
        heading: `Test ${unit.test}`,
        meta: `${formatTestDate(unit.date)} · ${bookChapterLabel(unit)}${span ? ` · pp. ${span[0]}–${span[1]}` : ''}`,
        grade:
          grades[unit.test] != null
            ? `<span class="test-group-grade">Scored ${grades[unit.test]}%</span>`
            : unit.date <= today
              ? `<a class="test-group-grade" href="#/stats">Enter your grade</a>`
              : undefined,
        chapters: mine,
        isNext: unit.test === upcoming.test,
      });
    }

    const untested = UNTESTED_CHAPTERS.filter((c) => remaining.has(c));
    for (const c of untested) remaining.delete(c);
    if (untested.length) {
      groups.push({
        key: 'untested',
        heading: 'Untested',
        meta: 'Optional material · not currently assigned to a test',
        chapters: untested,
        isNext: false,
      });
    }

    const crossCutting = CROSS_CUTTING_CHAPTERS.filter((c) => remaining.has(c));
    for (const c of crossCutting) remaining.delete(c);
    if (crossCutting.length) {
      groups.push({
        key: 'all-tests',
        heading: 'Every test',
        meta: 'Vocabulary that spans the whole course',
        chapters: crossCutting,
        isNext: false,
      });
    }

    const leftover = folder.chapters.filter((c) => remaining.has(c));
    if (leftover.length) {
      groups.push({
        key: 'other',
        // A folder with nothing on the schedule renders as a plain grid, exactly
        // as it did before there were test groups.
        heading: groups.length ? 'Not on the schedule' : null,
        meta: '',
        chapters: leftover,
        isNext: false,
      });
    }
    return groups;
  }

  function testGroupHtml(folder: Folder): string {
    const groups = testGroups(folder);
    if (!groups.length) {
      return `<p class="folder-empty">${folder.chapters.some((num) => HISTORY_QUIZ_IDS.has(num)) ? 'History chapters are in the History section.' : 'No chapters here yet — move one in from another folder.'}</p>`;
    }
    return groups
      .map((g) => {
        const stats = folderStats(g.chapters);
        const pct = stats.total ? Math.round((stats.answered / stats.total) * 100) : 0;
        const allDone = g.chapters.length > 0 && g.chapters.every((n) => completedChapters.has(n));
        const showGroupProgressBar = !allDone;
        const grid = `<div class="chapter-grid">${g.chapters
          .map((n) => chapterCardHtml(n))
          .join('')}</div>`;
        if (!g.heading) return grid;
        const groupKey = `${folder.id}:${g.key}`;
        const collapsed = collapsedTestGroups.has(groupKey);
        return `
          <section class="test-group${g.isNext ? ' is-next' : ''}${collapsed ? ' is-collapsed' : ''}${allDone ? ' is-completed' : ''}">
            <header class="test-group-head">
              <div class="test-group-head-row">
                <button
                  type="button"
                  class="test-group-toggle"
                  data-act="toggle-test-group"
                  data-id="${folder.id}"
                  data-group="${escapeHtml(g.key)}"
                  aria-expanded="${!collapsed}"
                  title="${collapsed ? 'Expand' : 'Minimize'} ${escapeHtml(g.heading)}"
                >
                  <span class="test-group-chevron">${iconChevron}</span>
                  <div class="test-group-title">
                    <h3>${escapeHtml(g.heading)}</h3>
                    ${g.isNext ? '<span class="test-badge">Up next</span>' : ''}
                  </div>
                </button>
                <label class="test-group-check-label" title="Mark all chapters in ${escapeHtml(g.heading)} as complete">
                  <input
                    type="checkbox"
                    class="test-group-checkbox"
                    data-folder-id="${folder.id}"
                    data-group="${escapeHtml(g.key)}"
                    data-chapters="${g.chapters.join(',')}"
                    ${allDone ? 'checked' : ''}
                    aria-label="Mark all chapters in ${escapeHtml(g.heading)} as complete"
                  />
                  <span>Mark complete</span>
                </label>
              </div>
              ${g.meta ? `<p class="test-group-meta">${escapeHtml(g.meta)}${g.grade ? ` · ${g.grade}` : ''}</p>` : ''}
              ${showGroupProgressBar
                ? `<div class="test-group-progress">
                  <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
                  <span class="test-group-stats">${stats.answered}/${stats.total}</span>
                </div>`
                : ''
              }
            </header>
            <div class="test-group-body">${grid}</div>
          </section>
        `;
      })
      .join('');
  }

  function toolCardsHtml(folder: Folder): string {
    const tools = (Object.keys(TOOL_META) as FolderTool[]).filter((t) => hasTool(folder, t) && t !== 'grammar' && t !== 'wordbank');
    if (!tools.length) return '';
    return `<div class="tool-grid">${tools
      .map((t) => {
        const meta = TOOL_META[t];
        return `<a class="tool-card" href="${meta.href(folder.id)}">
            <span class="tool-card-icon" aria-hidden="true">${t === 'transliteration' ? 'α' : t === 'declensions' ? 'Aa' : t === 'counting' ? 'ⅠⅡⅢ' : t === 'grammar' ? iconBook : iconList}</span>
            <span class="tool-card-title">${escapeHtml(meta.label)}</span>
            <span class="tool-card-blurb">${escapeHtml(meta.blurb)}</span>
          </a>`;
      })
      .join('')}</div>`;
  }

  function playlistCardHtml(folder: Folder): string {
    const items = folderPlaylist(folder, summaries, testChapterNumbers);
    const expanded = expandedPlaylists.has(folder.id);
    const limit = expanded ? undefined : 6;
    return `<div class="playlist-card" data-folder-id="${folder.id}">
      <div class="playlist-card-head"><div><h3>Next up</h3><p>Most useful study items before your test</p></div><span class="playlist-badge">${items.length} items</span></div>
      ${playlistListHtml(items, undefined, limit, playlistDone)}
      ${items.length > 6
        ? `<button type="button" class="hint playlist-more playlist-toggle-all" data-act="toggle-playlist" data-id="${folder.id}">
            ${expanded ? 'Show fewer' : `Showing the first 6 in priority order · show all ${items.length}`}
            <span class="playlist-toggle-arrow${expanded ? ' is-open' : ''}">${iconChevron}</span>
          </button>`
        : ''}
    </div>`;
  }

  function folderHtml(folder: Folder): string {
    const visibleChapters = folder.chapters.filter((num) => !HISTORY_QUIZ_IDS.has(num));
    const stats = folderStats(visibleChapters);
    const classes = [
      'folder',
      folder.collapsed ? 'is-collapsed' : '',
    ]
      .filter(Boolean)
      .join(' ');
    const nameCell =
      renamingId === folder.id
        ? `<input class="folder-rename-input" value="${escapeHtml(folder.name)}" aria-label="Folder name" />`
        : `<button type="button" class="folder-toggle" data-act="toggle" data-id="${folder.id}" aria-expanded="${!folder.collapsed}">
             <span class="folder-chevron">${iconChevron}</span>
             <span class="folder-name">${escapeHtml(folder.name)}</span>
           </button>`;
    return `
      <section class="${classes}" data-folder-id="${folder.id}" draggable="true">
        <header class="folder-header">
          <span class="folder-grip" title="Drag to reorder" aria-hidden="true">${iconGrip}</span>
          ${nameCell}
          <span class="folder-count">${visibleChapters.length} chapter${visibleChapters.length === 1 ? '' : 's'} · ${stats.answered}/${stats.total} answered</span>
          <div class="folder-actions">
            <a class="icon-btn" href="#/book-index/${encodeURIComponent(folder.id)}" title="Book for this folder" aria-label="Book for this folder">${iconList}</a>
            <button type="button" class="icon-btn" data-act="tools" data-id="${folder.id}" title="Study tools" aria-label="Study tools">${iconPlus}</button>
            <button type="button" class="icon-btn" data-act="rename" data-id="${folder.id}" title="Rename folder" aria-label="Rename folder">${iconEdit}</button>
            <button type="button" class="icon-btn" data-act="delete" data-id="${folder.id}" title="Delete folder" aria-label="Delete folder">${iconTrash}</button>
          </div>
        </header>
        <div class="folder-body">
          ${toolCardsHtml(folder)}
          ${playlistCardHtml(folder)}
          <div class="folder-coursework">${testGroupHtml(folder)}</div>
        </div>
      </section>
    `;
  }

  function unfiledHtml(unfiled: number[]): string {
    return `
      <section class="folder is-unfiled" data-folder-id="${UNFILED_ID}">
        <header class="folder-header">
          <span class="folder-grip is-inert" aria-hidden="true">${iconGrip}</span>
          <button type="button" class="folder-toggle" data-act="toggle-unfiled" aria-expanded="true">
            <span class="folder-chevron">${iconChevron}</span>
            <span class="folder-name">Unfiled</span>
          </button>
          <span class="folder-count">${unfiled.length} chapter${unfiled.length === 1 ? '' : 's'}</span>
        </header>
        <div class="folder-body">
          <div class="chapter-grid">${unfiled.map((n) => chapterCardHtml(n)).join('')}</div>
        </div>
      </section>
    `;
  }

  /**
   * Incomplete quizzes that have an artificial due date (`quizDueDate`), plus each book chapter's
   * History and Terminology pages (due its last reading day), soonest first. Quizzes read the same
   * `completedChapters` as the library checkboxes, so ticking either one updates both; reading pages
   * are ticked into `playlistDone` as `history:N` / `terminology:N` and move to a collapsed
   * "Completed readings" list, where unticking restores them (quizzes untick from the library).
   * Only completing an item removes it: a passed date leaves it here, overdue.
   */
  function renderTodo(): void {
    const quizzes = chapters
      .filter((c) => !HISTORY_QUIZ_IDS.has(c.chapter))
      .flatMap((c) => {
        // Quiz deadlines come from the reading schedule.
        const test = testForChapter(c.chapter);
        const due = quizDueDate(c.chapter);
        return due && !completedChapters.has(c.chapter)
          ? [{ attr: `data-chapter="${c.chapter}"`, href: `#/quiz/${c.chapter}`, label: `${chapterLabel(c)}: ${c.title}`, tag: test ? `Test ${test.test}` : 'Study', due }]
          : [];
      });
    const readings = bookChapterDueDates().flatMap(({ chapter, test, due, label }) =>
      (['history', 'terminology'] as const).map((view) => ({
        attr: `data-done="${view}:${chapter}"`,
        href: `#/${view}/${chapter}`,
        label: `${label} — ${view === 'history' ? 'History' : 'Terminology'}`,
        tag: `Test ${test}`,
        due,
        done: playlistDone.has(`${view}:${chapter}`),
      })),
    );
    // Stable sort: equal dates keep quizzes, then History before Terminology.
    const items = [...quizzes, ...readings.filter((r) => !r.done)].sort((a, b) => a.due.localeCompare(b.due));
    const completed = readings.filter((r) => r.done);
    const row = ({ attr, href, label, tag, due }: (typeof items)[number], done = false) => `
      <li class="todo-item">
        <input type="checkbox" class="todo-checkbox" ${attr}${done ? ' checked' : ''} aria-label="Mark ${escapeHtml(label)} as ${done ? 'not ' : ''}complete" />
        <a href="${href}">${escapeHtml(label)}</a>
        <span class="todo-meta">${tag} · Complete by ${formatTestDate(due)}</span>
      </li>`;
    const rows = (part: typeof items, done = false) => `<ul class="todo-list">${part.map((item) => row(item, done)).join('')}</ul>`;
    const shown = 5;
    const isOpen = (cls: string) => (todo.querySelector(`details.${cls}`)?.hasAttribute('open') ? ' open' : '');
    todo.hidden = !items.length && !completed.length;
    todo.innerHTML = `<h2>To Do</h2>${rows(items.slice(0, shown))}${
      items.length > shown ? `<details class="todo-more"${isOpen('todo-more')}><summary>Show ${items.length - shown} more</summary>${rows(items.slice(shown))}</details>` : ''
    }${
      completed.length ? `<details class="todo-done"${isOpen('todo-done')}><summary>Completed readings (${completed.length})</summary>${rows(completed, true)}</details>` : ''
    }`;
  }

  function renderList(): void {
    updateOverview();
    const ordered = sortFolders(folders, sort);
    const visible = ordered;
    const unfiled = unfiledChapters(folders, testChapterNumbers);

    let html = visible.map(folderHtml).join('');
    if (unfiled.length) html += unfiledHtml(unfiled);
    if (!visible.length && !unfiled.length) {
      html += `<p class="folder-empty-all">No folders yet — create one to get started.</p>`;
    }
    list.innerHTML = html;
    renderTodo();

    for (const box of list.querySelectorAll<HTMLInputElement>('.test-group-checkbox')) {
      const raw = (box.dataset.chapters ?? '')
        .split(',')
        .map(Number)
        .filter((n) => !isNaN(n));
      const all = raw.length > 0 && raw.every((c) => completedChapters.has(c));
      const some = raw.some((c) => completedChapters.has(c));
      box.checked = all;
      box.indeterminate = some && !all;
    }

    const renameInput = list.querySelector<HTMLInputElement>('.folder-rename-input');
    if (renameInput) {
      renameInput.focus();
      renameInput.select();
    }
  }

  function commitRename(value: string): void {
    const folder = folders.find((f) => f.id === renamingId);
    renamingId = null;
    if (folder) {
      const name = value.trim();
      if (name && name !== folder.name) {
        folder.name = name;
        folder.updatedAt = Date.now();
        persistFolders();
      }
    }
    renderList();
  }

  list.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('.chapter-check-label, .test-group-check-label')) {
      return;
    }

    const checkBtn = (e.target as HTMLElement).closest<HTMLElement>('[data-playlist-toggle]');
    if (checkBtn) {
      e.preventDefault();
      const itemId = checkBtn.dataset.playlistToggle!;
      if (playlistDone.has(itemId)) playlistDone.delete(itemId);
      else playlistDone.add(itemId);
      persistPlaylistDone();
      renderList();
      return;
    }

    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act!;
    const folder = folders.find((f) => f.id === btn.dataset.id);

    if (act === 'toggle-playlist') {
      if (expandedPlaylists.has(btn.dataset.id!)) expandedPlaylists.delete(btn.dataset.id!);
      else expandedPlaylists.add(btn.dataset.id!);
      renderList();
      return;
    }
    if (act === 'toggle-test-group') {
      const groupKey = `${btn.dataset.id}:${btn.dataset.group}`;
      if (collapsedTestGroups.has(groupKey)) collapsedTestGroups.delete(groupKey);
      else collapsedTestGroups.add(groupKey);
      persistCollapsedTestGroups();
      renderList();
      return;
    }
    if (act === 'toggle-unfiled') {
      btn.closest('.folder')!.classList.toggle('is-collapsed');
      btn.setAttribute('aria-expanded', String(!btn.closest('.folder')!.classList.contains('is-collapsed')));
      return;
    }
    if (!folder) return;

    if (act === 'toggle') {
      folder.collapsed = !folder.collapsed;
      folder.updatedAt = Date.now();
      persistFolders();
      renderList();
      return;
    }
    if (act === 'tools') {
      const allTools = Object.keys(TOOL_META) as FolderTool[];
      const current = allTools.filter((t) => hasTool(folder, t));
      const choice = window.prompt(
        `Study tools for “${folder.name}”.
Type a comma-separated list of: ${allTools.join(', ')}`,
        current.join(', '),
      );
      if (choice === null) return;
      const wanted = new Set(
        choice
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter((s): s is FolderTool => (allTools as string[]).includes(s)),
      );
      for (const tool of Object.keys(TOOL_META) as FolderTool[]) {
        if (wanted.has(tool) !== hasTool(folder, tool)) toggleTool(folder, tool);
      }
      persistFolders();
      renderList();
      return;
    }
    if (act === 'rename') {
      renamingId = folder.id;
      renderList();
      return;
    }
    if (act === 'delete') {
      const message = folder.chapters.length
        ? `Delete “${folder.name}”? Its ${folder.chapters.length} chapter(s) move to Unfiled — no quiz progress is lost.`
        : `Delete “${folder.name}”?`;
      if (!window.confirm(message)) return;
      folders = folders.filter((f) => f.id !== folder.id);
      folders.forEach((f, i) => {
        f.order = i;
      });
      persistFolders();
      renderList();
    }
  });

  list.addEventListener('keydown', (e) => {
    const input = (e.target as HTMLElement).closest<HTMLInputElement>('.folder-rename-input');
    if (!input) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      commitRename(input.value);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      renamingId = null;
      renderList();
    }
  });

  list.addEventListener(
    'blur',
    (e) => {
      const input = (e.target as HTMLElement).closest<HTMLInputElement>('.folder-rename-input');
      if (input && renamingId) commitRename(input.value);
    },
    true,
  );

  todo.addEventListener('change', (e) => {
    const box = (e.target as HTMLElement).closest<HTMLInputElement>('.todo-checkbox');
    if (!box) return;
    if (box.dataset.done) {
      if (box.checked) playlistDone.add(box.dataset.done);
      else playlistDone.delete(box.dataset.done);
      persistPlaylistDone();
    } else {
      completedChapters.add(Number(box.dataset.chapter));
      persistCompletedChapters();
    }
    renderList();
  });

  list.addEventListener('change', (e) => {
    const chapterBox = (e.target as HTMLElement).closest<HTMLInputElement>('.chapter-checkbox');
    if (chapterBox) {
      const num = Number(chapterBox.dataset.chapter);
      if (chapterBox.checked) {
        completedChapters.add(num);
      } else {
        completedChapters.delete(num);
      }
      persistCompletedChapters();
      renderList();
      return;
    }

    const testBox = (e.target as HTMLElement).closest<HTMLInputElement>('.test-group-checkbox');
    if (testBox) {
      const rawChapters = (testBox.dataset.chapters ?? '')
        .split(',')
        .map(Number)
        .filter((n) => !isNaN(n));
      if (testBox.checked) {
        for (const c of rawChapters) completedChapters.add(c);
      } else {
        for (const c of rawChapters) completedChapters.delete(c);
      }
      persistCompletedChapters();
      renderList();
      return;
    }
  });

  // --- Manual reordering -------------------------------------------------
  function clearDropMarkers(): void {
    for (const el of list.querySelectorAll('.drop-before, .drop-after')) {
      el.classList.remove('drop-before', 'drop-after');
    }
  }

  list.addEventListener('dragstart', (e) => {
    const section = (e.target as HTMLElement).closest<HTMLElement>('.folder[data-folder-id]');
    if (!section || section.classList.contains('is-unfiled')) return;
    draggedId = section.dataset.folderId!;
    section.classList.add('is-dragging');
    e.dataTransfer?.setData('text/plain', draggedId);
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
  });

  list.addEventListener('dragover', (e) => {
    if (!draggedId) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    const over = (e.target as HTMLElement).closest<HTMLElement>('.folder[data-folder-id]');
    clearDropMarkers();
    if (!over || over.dataset.folderId === draggedId || over.classList.contains('is-unfiled')) return;
    const rect = over.getBoundingClientRect();
    over.classList.add(e.clientY > rect.top + rect.height / 2 ? 'drop-after' : 'drop-before');
  });

  list.addEventListener('drop', (e) => {
    if (!draggedId) return;
    e.preventDefault();
    const over = (e.target as HTMLElement).closest<HTMLElement>('.folder[data-folder-id]');
    const dropAfter = over?.classList.contains('drop-after') ?? false;
    clearDropMarkers();
    if (!over || over.dataset.folderId === draggedId || over.classList.contains('is-unfiled')) {
      draggedId = null;
      return;
    }

    // Freeze whatever order is on screen, then apply the drag to it, so dragging
    // out of a sorted view does not shuffle everything else around.
    folders = sortFolders(folders, sort).map((f, i) => ({ ...f, order: i }));
    if (sort !== 'manual') {
      sort = 'manual';
      sortSelect.value = 'manual';
      persistSort();
    }

    const overId = over.dataset.folderId!;
    let beforeId: string | null = overId;
    if (dropAfter) {
      const index = folders.findIndex((f) => f.id === overId);
      beforeId = folders[index + 1]?.id ?? null;
    }
    reorderFolders(folders, draggedId, beforeId);
    draggedId = null;
    persistFolders();
    renderList();
  });

  list.addEventListener('dragend', () => {
    draggedId = null;
    clearDropMarkers();
    for (const el of list.querySelectorAll('.is-dragging')) el.classList.remove('is-dragging');
  });

  // --- Toolbar -----------------------------------------------------------
  sortSelect.addEventListener('change', () => {
    sort = sortSelect.value as FolderSort;
    persistSort();
    renderList();
  });


  root.querySelector('#new-folder')!.addEventListener('click', () => {
    const folder = createFolder('New folder', folders.length);
    folders.push(folder);
    renamingId = folder.id;
    persistFolders();
    renderList();
  });

  root.querySelector('#sign-out')!.addEventListener('click', () => {
    signOutUser().catch((err) => console.error(err));
  });

  onProgress = () => (renamingId || draggedId ? updateOverview() : renderList());
  renderList();
  root.querySelector<HTMLElement>('#continue-cta')?.focus({ preventScroll: true });
  void import('./quiz'); // warm the chunk so the first click has no load wait

  // The first load is ~50 small Firestore reads, so the menu is already up and the count fills in
  // after. Writes to the nodes captured now, so a menu that has since been replaced (or re-rendered
  // for another user) is never touched. A failed word or drill load leaves the line hidden; a failed
  // chapter load counts as 0 questions there and shows a retry link in the Today card.
  const dueEl = root.querySelector<HTMLElement>('#due-today')!;
  const reviewEl = root.querySelector<HTMLElement>('#today-review')!;
  const at = endOfLocalDay();
  // Both datasets load after first paint: only the chapters with saved cards, and the flashcard set for expired terms.
  const questionsDue = loadSrsForChapters(user.uid, testChapterNumbers, true).then(async (items) => buildReviewQueue(items, await loadReviewChapters(items), at).length);
  void questionsDue.then(
    (n) => {
      reviewEl.innerHTML = n
        ? `<a class="btn btn-primary" href="#/review">Review ${n} question${n === 1 ? '' : 's'}</a>${n > 5 ? ' <a class="btn btn-ghost" href="#/review/5">Just 5</a>' : ''}`
        : 'No quiz questions due today';
    },
    () => {
      reviewEl.innerHTML = 'Could not check due questions. <a href="#/review">Try again</a>';
    },
  );
  void Promise.all([questionsDue.catch(() => 0), loadTermCards(user.uid), loadFoundationCards(user.uid), loadFlashcards()])
    .then(([questions, terms, drills]) => {
      const expiredTerms = new Set(FLASHCARDS.filter((t) => testsExpired(t.tests, at)).map((t) => termCardId(t.term, t.meaning)));
      const live = Object.fromEntries(Object.entries(terms).filter(([id]) => !expiredTerms.has(id)));
      const due = dueCounts({ ...live, ...drills }, at);
      const count = questions + due.terms + due.foundations;
      if (!count) return;
      const kinds: [number, string][] = [[questions, 'question'], [due.terms, 'word'], [due.foundations, 'drill']];
      const split = kinds.filter(([n]) => n).map(([n, kind]) => `${n} ${kind}${n === 1 ? '' : 's'}`).join(', ');
      dueEl.innerHTML = `${count} due today (${split})${due.terms ? ' <a href="#/wordbank">Study due words</a>' : ''}`;
      dueEl.hidden = false;
    })
    .catch(() => {});
}
