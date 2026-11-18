/**
 * Courses (#/library): a sign with the search and sort controls, then one panel per folder. Inside a
 * folder: its study tools, its "Next up" board and a board of chapters (rows with a gauge and a state tag)
 * grouped by the test that covers them.
 * Folders can be renamed, deleted, collapsed, sorted and reordered (drag the grip, or use the arrows).
 * All storage goes through homeData.ts, which keeps the old keys and Firestore paths.
 */
import type { User } from 'firebase/auth';
import { escapeHtml } from '../dom';
import { UNFILED_ID, createFolder, hasTool, reorderFolders, sortFolders, toggleTool, unfiledChapters } from '../folders';
import { iconArrowDown, iconArrowRight, iconArrowUp, iconCheck, iconChevron, iconEdit, iconGrip, iconList, iconPlus, iconSearch, iconSliders, iconTrash } from '../icons';
import { folderPlaylist, sortPlaylistForDisplay } from '../playlist';
import { chapterLabel, chapters, HISTORY_QUIZ_IDS, totalQuestions } from '../quizzes';
import { CROSS_CUTTING_CHAPTERS, SCHEDULE, UNTESTED_CHAPTERS, bookChapterLabel, formatTestDate, nextTest, pageSpan } from '../data/schedule';
import { dayKey } from '../studyStats';
import type { Folder, FolderSort, FolderTool } from '../types';
import { loadCourseState, type CourseState } from './homeData';
import './library.css';

const TOOL_META: Record<FolderTool, { label: string; blurb: string; glyph: string; href: (id: string) => string }> = {
  transliteration: { label: 'Medical term lab', blurb: 'Build and interpret medical, diagnostic, surgical, and chemical terms', glyph: 'α', href: () => '#/transliteration' },
  declensions: { label: 'Declension lab', blurb: 'Declensions 1–5, nominative vs. genitive, gender and number', glyph: 'Aa', href: () => '#/declensions' },
  counting: { label: 'Counting lab', blurb: 'Greek, Latin and Roman number forms used in medicine and chemistry', glyph: 'ⅠⅡⅢ', href: () => '#/counting' },
  soap: { label: 'SOAP notes lab', blurb: 'Learn to read clinical progress notes and identify exam findings', glyph: 'S·O', href: () => '#/soap' },
  grammar: { label: 'Grammar guide', blurb: 'Cases, gender, declensions and plural rules', glyph: 'Gr', href: () => '#/grammar' },
  wordbank: { label: 'Word bank', blurb: 'Every root and combining form, with flashcards', glyph: 'Wb', href: (id) => `#/wordbank/${encodeURIComponent(id)}` },
};

const SORT_LABELS: Record<FolderSort, string> = {
  manual: 'Manual order',
  'name-asc': 'Name (A–Z)',
  'name-desc': 'Name (Z–A)',
  'created-desc': 'Newest first',
  'created-asc': 'Oldest first',
};

const COLLAPSED_TEST_GROUPS_KEY = 'frev-quiz-collapsed-test-groups';
const loadCollapsedTestGroups = (): Set<string> => {
  try {
    const parsed = JSON.parse(localStorage.getItem(COLLAPSED_TEST_GROUPS_KEY) ?? '[]');
    return new Set(Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []);
  } catch { return new Set(); }
};

interface TestGroup { key: string; heading: string | null; meta: string; grade?: string; chapters: number[]; isNext: boolean; past?: boolean }

export async function renderLibrary(root: HTMLElement, user: User): Promise<void> {
  const course: CourseState = await loadCourseState(user);
  if (!root.isConnected) return;

  let renamingId: string | null = null;
  let draggedId: string | null = null;
  let toolsFolderId: string | null = null;
  let query = '';
  const expandedPlaylists = new Set<string>();
  const pastOpen = new Set<string>(); // folders whose "Earlier tests" fold is open, for this visit
  let managingId: string | null = null; // the folder whose reorder, rename and delete controls are showing
  const collapsedTestGroups = loadCollapsedTestGroups();
  const persistCollapsedTestGroups = (): void => {
    try { localStorage.setItem(COLLAPSED_TEST_GROUPS_KEY, JSON.stringify([...collapsedTestGroups])); } catch { /* storage unavailable */ }
  };

  root.innerHTML = `
    <div class="view lib">
      <header class="sign lib-sign">
        <div class="lib-title"><h1>Courses</h1><p id="lib-summary"></p><div class="lead" id="lib-continue"></div></div>
        <div class="sign-actions lib-tools">
          <div class="lib-search">${iconSearch}<label class="visually-hidden" for="lib-filter">Filter chapters</label><input id="lib-filter" class="textbox" type="search" placeholder="Filter chapters" autocomplete="off" /></div>
          <div><label class="visually-hidden" for="folder-sort">Sort folders</label>
            <select id="folder-sort" class="picker">${(Object.keys(SORT_LABELS) as FolderSort[]).map((v) => `<option value="${v}"${v === course.sort ? ' selected' : ''}>${SORT_LABELS[v]}</option>`).join('')}</select></div>
          <button type="button" class="button" id="new-folder">${iconPlus}<span>New folder</span></button>
        </div>
      </header>
      <div class="col lib-list" style="--s: var(--gap)" id="folder-list"></div>
      <dialog class="drawer" id="tools-sheet" aria-labelledby="tools-title">
        <div class="drawer-head"><h2 id="tools-title">Study tools</h2><button type="button" class="button button--quiet button--icon" data-close aria-label="Close">×</button></div>
        <div class="drawer-body col" id="tools-body"></div>
      </dialog>
    </div>`;

  const list = root.querySelector<HTMLElement>('#folder-list')!;
  const sortSelect = root.querySelector<HTMLSelectElement>('#folder-sort')!;
  const sheet = root.querySelector<HTMLDialogElement>('#tools-sheet')!;
  const matches = (num: number): boolean => {
    if (!query) return true;
    const chapter = chapters.find((c) => c.chapter === num);
    return !!chapter && `${chapterLabel(chapter, num)} ${chapter.title}`.toLowerCase().includes(query);
  };

  /** The tests that cover a folder's chapters; anything the schedule does not name trails in a group of its own. */
  function testGroups(folder: Folder): TestGroup[] {
    const remaining = new Set(folder.chapters.filter((n) => !HISTORY_QUIZ_IDS.has(n)));
    const upcoming = nextTest();
    const today = dayKey(Date.now());
    const groups: TestGroup[] = [];
    for (const unit of SCHEDULE) {
      const mine = unit.quizChapters.filter((c) => remaining.has(c));
      mine.forEach((c) => remaining.delete(c));
      if (!mine.length) continue;
      const span = pageSpan(unit);
      const grade = course.grades[unit.test];
      groups.push({
        key: `test-${unit.test}`,
        heading: `Test ${unit.test}`,
        meta: `${formatTestDate(unit.date)}, ${bookChapterLabel(unit)}${span ? `, pp. ${span[0]}–${span[1]}` : ''}`,
        grade: grade != null ? `<span class="tag tag--good">Scored ${grade}%</span>` : unit.date <= today ? '<a class="tag tag--warn" href="#/stats">Enter your grade</a>' : undefined,
        chapters: mine,
        isNext: unit.test === upcoming.test,
        past: unit.date < today && unit.test !== upcoming.test,
      });
    }
    const take = (list: number[], key: string, heading: string, meta: string): void => {
      const got = list.filter((c) => remaining.has(c));
      got.forEach((c) => remaining.delete(c));
      if (got.length) groups.push({ key, heading, meta, chapters: got, isNext: false });
    };
    take(UNTESTED_CHAPTERS, 'untested', 'Untested', 'Optional material, not assigned to a test');
    take(CROSS_CUTTING_CHAPTERS, 'all-tests', 'Every test', 'Vocabulary that spans the whole course');
    const leftover = folder.chapters.filter((c) => remaining.has(c));
    // A folder with nothing on the schedule shows as one plain grid.
    if (leftover.length) groups.push({ key: 'other', heading: groups.length ? 'Not on the schedule' : null, meta: '', chapters: leftover, isNext: false });
    return groups;
  }

  /** One chapter as a board row: label tile, title with answered count and gauge, state tag, "done" switch. */
  function chapterCard(num: number): string {
    const chapter = chapters.find((c) => c.chapter === num);
    if (!chapter || HISTORY_QUIZ_IDS.has(num) || !matches(num)) return '';
    const total = totalQuestions(chapter);
    const s = course.summaries[num];
    const done = s?.answeredCount ?? 0;
    const correct = s?.correctCount ?? 0;
    const complete = course.completed.has(num);
    const pct = total ? Math.round((done / total) * 100) : 0;
    const state = complete ? ['Complete', 'tag--good'] : done >= total && total ? ['Finished', 'tag--good'] : done ? ['In progress', 'tag--info'] : ['Not started', ''];
    return `
      <div class="board-row lib-ch${complete ? ' is-complete' : ''}">
        <span class="board-lead${complete ? ' board-lead--green' : ''}">${escapeHtml(chapterLabel(chapter, num))}</span>
        <a class="board-main lib-ch-link" href="#/quiz/${num}">${escapeHtml(chapter.title)}<small>${done} of ${total} answered, ${correct} correct</small>${complete ? '' : `<span class="gauge" role="img" aria-label="${pct}% answered"><i style="--v:${pct}%"></i></span>`}</a>
        <span class="board-meta"><span class="tag ${state[1]}">${state[0]}</span></span>
        <label class="toggle lib-tick"><span>${complete ? 'Done' : 'Mark done'}</span><input type="checkbox" class="chapter-checkbox" data-chapter="${num}"${complete ? ' checked' : ''} aria-label="Mark ${escapeHtml(chapterLabel(chapter, num))} as complete" /></label>
      </div>`;
  }

  function testGroupHtml(folder: Folder): string {
    const groups = testGroups(folder);
    if (!groups.length) {
      return `<p class="lib-none dim">${folder.chapters.some((n) => HISTORY_QUIZ_IDS.has(n)) ? 'History chapters are in the History section.' : 'No chapters here yet. Move one in from another folder.'}</p>`;
    }
    // What the next test needs comes first; tests already sat fold away under it.
    const groupHtml = (g: TestGroup): string => {
      const cards = g.chapters.map(chapterCard).join('');
      if (!cards && query) return '';
      const grid = `<div class="board lib-chapters">${cards}</div>`;
      if (!g.heading) return grid;
      const stats = course.folderStats(g.chapters);
      const pct = stats.total ? Math.round((stats.answered / stats.total) * 100) : 0;
      const allDone = g.chapters.length > 0 && g.chapters.every((n) => course.completed.has(n));
      const collapsed = collapsedTestGroups.has(`${folder.id}:${g.key}`) && !query;
      return `
        <section class="lib-group${g.isNext ? ' is-next' : ''}${collapsed ? ' is-collapsed' : ''}${allDone ? ' is-complete' : ''}">
          <header class="lib-group-head">
            <button type="button" class="lib-toggle" data-act="toggle-test-group" data-id="${folder.id}" data-group="${escapeHtml(g.key)}" aria-expanded="${!collapsed}">
              <span class="lib-chev">${iconChevron}</span><h3>${escapeHtml(g.heading)}</h3>${g.isNext ? '<span class="tag tag--signal">Up next</span>' : ''}
            </button>
            ${g.grade ?? ''}
            <label class="toggle lib-all"><span>All done</span><input type="checkbox" class="test-group-checkbox" data-chapters="${g.chapters.join(',')}"${allDone ? ' checked' : ''} aria-label="Mark all chapters in ${escapeHtml(g.heading)} as complete" /></label>
          </header>
          ${g.meta ? `<p class="lib-group-meta dim">${escapeHtml(g.meta)}</p>` : ''}
          ${allDone ? '' : `<div class="lib-group-bar"><div class="gauge"><i style="--v:${pct}%"></i></div><span>${stats.answered}/${stats.total}</span></div>`}
          ${collapsed ? '' : grid}
        </section>`;
    };
    const now = groups.filter((g) => !g.past).sort((a, b) => Number(b.isNext) - Number(a.isNext)).map(groupHtml).join('');
    const earlier = groups.filter((g) => g.past);
    const earlierHtml = earlier.map(groupHtml).join('');
    if (!earlierHtml) return now;
    const open = pastOpen.has(folder.id) || !!query || !now;
    return `${now}<details class="fold lib-past" data-past="${folder.id}"${open ? ' open' : ''}><summary><h3>Earlier tests</h3><span class="dim">${earlier.length} test${earlier.length === 1 ? '' : 's'}, ${earlier.reduce((n, g) => n + g.chapters.length, 0)} chapters</span></summary><div class="col lib-coursework">${earlierHtml}</div></details>`;
  }

  function toolCards(folder: Folder): string {
    const tools = (Object.keys(TOOL_META) as FolderTool[]).filter((t) => hasTool(folder, t) && t !== 'grammar' && t !== 'wordbank');
    if (!tools.length) return '';
    return `<div class="board lib-tools-board">${tools.map((t) => `
      <a class="board-row" href="${TOOL_META[t].href(folder.id)}"><span class="board-lead" aria-hidden="true">${TOOL_META[t].glyph}</span><span class="board-main">${escapeHtml(TOOL_META[t].label)}<small>${escapeHtml(TOOL_META[t].blurb)}</small></span>${iconArrowRight}</a>`).join('')}</div>`;
  }

  function nextUp(folder: Folder): string {
    const items = folderPlaylist(folder, course.summaries, course.testChapterNumbers);
    const expanded = expandedPlaylists.has(folder.id);
    const shown = sortPlaylistForDisplay(items, course.playlistDone).slice(0, expanded ? undefined : 6);
    return `
      <section class="lib-next" data-folder-id="${folder.id}">
        <div class="panel-head"><div><h3>Next up</h3><p class="dim">Most useful study items before your test</p></div><span class="tag">${items.length} items</span></div>
        ${shown.length ? `<ol class="board">${shown.map((item, i) => {
          const done = course.playlistDone.has(item.id);
          return `<li class="board-row${done ? ' is-done' : ''}">
            <button type="button" class="button button--icon lib-check${done ? ' button--go' : ''}" data-playlist-toggle="${escapeHtml(item.id)}" aria-pressed="${done}" aria-label="${done ? 'Mark not done' : 'Mark done'}: ${escapeHtml(item.label)}">${done ? iconCheck : String(i + 1)}</button>
            <a class="board-main lib-next-link" href="${escapeHtml(item.href)}">${escapeHtml(item.label)}<small>${escapeHtml(item.title)}</small></a>
            ${done ? '<span class="board-meta">Done</span>' : ''}
          </li>`;
        }).join('')}</ol>` : '<p class="dim">No study items are assigned to this folder yet.</p>'}
        ${items.length > 6 ? `<button type="button" class="button button--small" data-act="toggle-playlist" data-id="${folder.id}">${expanded ? 'Show fewer' : `Show all ${items.length}`}</button>` : ''}
      </section>`;
  }

  const iconButton = (act: string, id: string, label: string, icon: string, disabled = false): string =>
    `<button type="button" class="button button--quiet button--icon lib-act" data-act="${act}" data-id="${id}" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}"${disabled ? ' disabled' : ''}>${icon}</button>`;

  function folderHtml(folder: Folder, index: number, count: number): string {
    const visible = folder.chapters.filter((n) => !HISTORY_QUIZ_IDS.has(n));
    if (query && !visible.some(matches)) return '';
    const stats = course.folderStats(visible);
    const pct = stats.total ? Math.round((stats.answered / stats.total) * 100) : 0;
    const collapsed = folder.collapsed && !query;
    const managing = managingId === folder.id;
    const name = renamingId === folder.id
      ? `<input class="textbox lib-rename" value="${escapeHtml(folder.name)}" aria-label="Folder name" />`
      : `<button type="button" class="lib-toggle" data-act="toggle" data-id="${folder.id}" aria-expanded="${!collapsed}"><span class="lib-chev">${iconChevron}</span><h2>${escapeHtml(folder.name)}</h2></button>`;
    return `
      <section class="panel lib-folder${collapsed ? ' is-collapsed' : ''}" data-folder-id="${folder.id}" aria-label="${escapeHtml(folder.name)}">
        <header class="lib-folder-head">
          ${managing ? `<button type="button" class="lib-grip" draggable="true" data-grip="${folder.id}" aria-label="Drag to reorder ${escapeHtml(folder.name)}" title="Drag to reorder, or use the arrows">${iconGrip}</button>` : ''}
          ${name}
          <span class="tag">${visible.length} chapter${visible.length === 1 ? '' : 's'}</span>
          <span class="lib-pct" aria-label="${pct}% answered">${pct}%</span>
          <div class="line lib-actions" style="--s: 2px">
            ${managing ? `
            ${iconButton('up', folder.id, `Move ${folder.name} up`, iconArrowUp, index === 0)}
            ${iconButton('down', folder.id, `Move ${folder.name} down`, iconArrowDown, index === count - 1)}
            <a class="button button--quiet button--icon lib-act" href="#/book-index/${encodeURIComponent(folder.id)}" aria-label="Book for this folder" title="Book for this folder">${iconList}</a>
            ${iconButton('tools', folder.id, 'Study tools', iconSliders)}
            ${iconButton('rename', folder.id, 'Rename folder', iconEdit)}
            ${iconButton('delete', folder.id, 'Delete folder', iconTrash)}` : ''}
            <button type="button" class="button button--small" data-act="manage" data-id="${folder.id}" aria-expanded="${managing}">${managing ? 'Done' : 'Manage'}</button>
          </div>
        </header>
        <div class="gauge lib-folder-gauge" role="img" aria-label="${pct}% of the folder answered"><i style="--v:${pct}%"></i></div>
        ${collapsed ? '' : `<div class="lib-folder-body"><div class="col lib-coursework">${testGroupHtml(folder)}</div>${query ? '' : nextUp(folder)}${toolCards(folder)}</div>`}
      </section>`;
  }

  function unfiledHtml(unfiled: number[]): string {
    const cards = unfiled.map(chapterCard).join('');
    if (query && !cards) return '';
    return `
      <section class="panel lib-folder is-unfiled" data-folder-id="${UNFILED_ID}" aria-label="Unfiled">
        <header class="lib-folder-head"><h2>Unfiled</h2><span class="tag">${unfiled.length} chapter${unfiled.length === 1 ? '' : 's'}</span></header>
        <div class="lib-folder-body"><div class="board lib-chapters">${cards}</div></div>
      </section>`;
  }

  function paint(): void {
    const ordered = sortFolders(course.folders, course.sort);
    const unfiled = unfiledChapters(course.folders, course.testChapterNumbers);
    let html = ordered.map((f, i) => folderHtml(f, i, ordered.length)).join('');
    if (unfiled.length) html += unfiledHtml(unfiled);
    if (!html.trim()) html = query
      ? `<div class="panel blank"><strong>No chapters match “${escapeHtml(query)}”</strong><span>Try a shorter word.</span></div>`
      : '<div class="panel blank"><strong>No folders yet</strong><span>Create one to get started.</span></div>';
    // ponytail: the repaint replaces every control, so focus goes back to the control at the same position.
    // Exact after collapse or mark-done; a reorder moves rows and restores its own focus afterwards.
    const controls = 'a[href], button, input, select, summary';
    const at = list.contains(document.activeElement) ? [...list.querySelectorAll(controls)].indexOf(document.activeElement!) : -1;
    list.innerHTML = html;
    if (at >= 0) list.querySelectorAll<HTMLElement>(controls)[at]?.focus({ preventScroll: true });
    const o = course.overall();
    root.querySelector('#lib-summary')!.textContent = `${o.answered.toLocaleString()} of ${o.total.toLocaleString()} questions answered across ${chapters.length} chapters.`;
    const cont = course.continueTarget();
    root.querySelector('#lib-continue')!.innerHTML = cont
      ? `<a class="button button--go button--large" href="${escapeHtml(cont.href)}">${o.answered ? 'Continue' : 'Start'} ${escapeHtml(cont.label.split(':')[0]!)}</a><small>${escapeHtml(cont.label.split(':').slice(1).join(':').trim())}${cont.pct ? `, ${cont.pct}% answered` : ''}</small>`
      : '';
    list.querySelectorAll<HTMLDetailsElement>('details[data-past]').forEach((d) => d.addEventListener('toggle', () => {
      if (d.open) pastOpen.add(d.dataset.past!); else pastOpen.delete(d.dataset.past!);
    }));
    for (const box of list.querySelectorAll<HTMLInputElement>('.test-group-checkbox')) {
      const nums = (box.dataset.chapters ?? '').split(',').map(Number).filter((n) => !isNaN(n));
      const all = nums.length > 0 && nums.every((c) => course.completed.has(c));
      box.checked = all;
      box.indeterminate = !all && nums.some((c) => course.completed.has(c));
    }
    const rename = list.querySelector<HTMLInputElement>('.lib-rename');
    if (rename) { rename.focus(); rename.select(); }
  }

  function commitRename(value: string): void {
    const folder = course.folders.find((f) => f.id === renamingId);
    renamingId = null;
    const name = value.trim();
    if (folder && name && name !== folder.name) { folder.name = name; folder.updatedAt = Date.now(); course.persistFolders(); }
    paint();
  }

  /** Freeze the order on screen as "manual" so moving one folder never shuffles the others. */
  function freezeOrder(): void {
    course.folders = sortFolders(course.folders, course.sort).map((f, i) => ({ ...f, order: i }));
    if (course.sort !== 'manual') { course.sort = 'manual'; sortSelect.value = 'manual'; course.persistSort(); }
  }

  function openTools(folder: Folder): void {
    toolsFolderId = folder.id;
    root.querySelector('#tools-title')!.textContent = `Study tools for “${folder.name}”`;
    root.querySelector('#tools-body')!.innerHTML = `
      <p class="dim">Pin extra study tools to this folder. They appear above its chapters.</p>
      ${(Object.keys(TOOL_META) as FolderTool[]).map((t) => `<label class="toggle"><span>${escapeHtml(TOOL_META[t].label)}<small class="help lib-block">${escapeHtml(TOOL_META[t].blurb)}</small></span><input type="checkbox" data-tool="${t}"${hasTool(folder, t) ? ' checked' : ''} /></label>`).join('')}
      <button type="button" class="button button--go" data-close>Done</button>`;
    sheet.showModal();
  }

  sheet.addEventListener('change', (e) => {
    const box = (e.target as HTMLElement).closest<HTMLInputElement>('[data-tool]');
    const folder = course.folders.find((f) => f.id === toolsFolderId);
    if (!box || !folder) return;
    if (box.checked !== hasTool(folder, box.dataset.tool as FolderTool)) toggleTool(folder, box.dataset.tool as FolderTool);
    course.persistFolders();
    paint();
  });
  sheet.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t === sheet || t.closest('[data-close]')) sheet.close();
  });

  list.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (target.closest('.lib-tick, .lib-all, .lib-grip')) return;
    const pl = target.closest<HTMLElement>('[data-playlist-toggle]');
    if (pl) {
      const id = pl.dataset.playlistToggle!;
      if (course.playlistDone.has(id)) course.playlistDone.delete(id); else course.playlistDone.add(id);
      course.persistPlaylistDone();
      paint();
      return;
    }
    const btn = target.closest<HTMLElement>('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act!;
    if (act === 'toggle-playlist') {
      if (expandedPlaylists.has(btn.dataset.id!)) expandedPlaylists.delete(btn.dataset.id!); else expandedPlaylists.add(btn.dataset.id!);
      paint();
      return;
    }
    if (act === 'toggle-test-group') {
      const key = `${btn.dataset.id}:${btn.dataset.group}`;
      if (collapsedTestGroups.has(key)) collapsedTestGroups.delete(key); else collapsedTestGroups.add(key);
      persistCollapsedTestGroups();
      paint();
      return;
    }
    const folder = course.folders.find((f) => f.id === btn.dataset.id);
    if (!folder) return;
    if (act === 'manage') {
      managingId = managingId === folder.id ? null : folder.id;
      paint();
      list.querySelector<HTMLElement>(`[data-act="manage"][data-id="${folder.id}"]`)?.focus();
    }
    else if (act === 'toggle') { folder.collapsed = !folder.collapsed; folder.updatedAt = Date.now(); course.persistFolders(); paint(); }
    else if (act === 'tools') openTools(folder);
    else if (act === 'rename') { renamingId = folder.id; paint(); }
    else if (act === 'up' || act === 'down') {
      freezeOrder();
      const i = course.folders.findIndex((f) => f.id === folder.id);
      const j = act === 'up' ? i - 1 : i + 1;
      if (j < 0 || j >= course.folders.length) return;
      [course.folders[i], course.folders[j]] = [course.folders[j]!, course.folders[i]!];
      course.folders.forEach((f, k) => { f.order = k; });
      course.persistFolders();
      paint();
      list.querySelector<HTMLElement>(`[data-act="${act}"][data-id="${folder.id}"]`)?.focus();
    } else if (act === 'delete') {
      const message = folder.chapters.length
        ? `Delete “${folder.name}”? Its ${folder.chapters.length} chapter(s) move to Unfiled. No quiz progress is lost.`
        : `Delete “${folder.name}”?`;
      if (!window.confirm(message)) return;
      course.folders = course.folders.filter((f) => f.id !== folder.id);
      course.folders.forEach((f, i) => { f.order = i; });
      course.persistFolders();
      paint();
    }
  });

  list.addEventListener('keydown', (e) => {
    const input = (e.target as HTMLElement).closest<HTMLInputElement>('.lib-rename');
    if (!input) return;
    if (e.key === 'Enter') { e.preventDefault(); commitRename(input.value); }
    else if (e.key === 'Escape') { e.preventDefault(); renamingId = null; paint(); }
  });
  list.addEventListener('blur', (e) => {
    const input = (e.target as HTMLElement).closest<HTMLInputElement>('.lib-rename');
    if (input && renamingId) commitRename(input.value);
  }, true);

  list.addEventListener('change', (e) => {
    const t = e.target as HTMLElement;
    const chapterBox = t.closest<HTMLInputElement>('.chapter-checkbox');
    const testBox = t.closest<HTMLInputElement>('.test-group-checkbox');
    if (chapterBox) {
      const num = Number(chapterBox.dataset.chapter);
      if (chapterBox.checked) course.completed.add(num); else course.completed.delete(num);
    } else if (testBox) {
      for (const c of (testBox.dataset.chapters ?? '').split(',').map(Number).filter((n) => !isNaN(n))) {
        if (testBox.checked) course.completed.add(c); else course.completed.delete(c);
      }
    } else return;
    course.persistCompleted();
    paint();
  });

  // ---- Drag to reorder (the arrow buttons are the keyboard and touch way) ----
  const clearMarkers = (): void => list.querySelectorAll('.drop-before, .drop-after').forEach((el) => el.classList.remove('drop-before', 'drop-after'));
  const folderAt = (t: EventTarget | null): HTMLElement | null => (t as HTMLElement).closest<HTMLElement>('.lib-folder[data-folder-id]');
  list.addEventListener('dragstart', (e) => {
    const grip = (e.target as HTMLElement).closest<HTMLElement>('[data-grip]');
    const section = grip && folderAt(grip);
    if (!grip || !section) return;
    draggedId = grip.dataset.grip!;
    section.classList.add('is-dragging');
    e.dataTransfer?.setData('text/plain', draggedId);
    if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setDragImage(section, 24, 24); }
  });
  list.addEventListener('dragover', (e) => {
    if (!draggedId) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    const over = folderAt(e.target);
    clearMarkers();
    if (!over || over.dataset.folderId === draggedId || over.classList.contains('is-unfiled')) return;
    const rect = over.getBoundingClientRect();
    over.classList.add(e.clientY > rect.top + rect.height / 2 ? 'drop-after' : 'drop-before');
  });
  list.addEventListener('drop', (e) => {
    if (!draggedId) return;
    e.preventDefault();
    const over = folderAt(e.target);
    const after = over?.classList.contains('drop-after') ?? false;
    clearMarkers();
    if (!over || over.dataset.folderId === draggedId || over.classList.contains('is-unfiled')) { draggedId = null; return; }
    freezeOrder();
    const overId = over.dataset.folderId!;
    const beforeId = after ? course.folders[course.folders.findIndex((f) => f.id === overId) + 1]?.id ?? null : overId;
    reorderFolders(course.folders, draggedId, beforeId);
    draggedId = null;
    course.persistFolders();
    paint();
  });
  list.addEventListener('dragend', () => {
    draggedId = null;
    clearMarkers();
    list.querySelectorAll('.is-dragging').forEach((el) => el.classList.remove('is-dragging'));
  });

  // ---- Toolbar ----
  sortSelect.addEventListener('change', () => { course.sort = sortSelect.value as FolderSort; course.persistSort(); paint(); });
  root.querySelector<HTMLInputElement>('#lib-filter')!.addEventListener('input', (e) => {
    query = (e.target as HTMLInputElement).value.trim().toLowerCase();
    paint();
  });
  root.querySelector('#new-folder')!.addEventListener('click', () => {
    const folder = createFolder('New folder', course.folders.length);
    course.folders.push(folder);
    renamingId = folder.id;
    course.persistFolders();
    paint();
  });

  course.onProgress = () => { if (!renamingId && !draggedId && !sheet.open) paint(); };
  paint();
  void import('./quiz'); // warm the chunk so the first chapter click has no load wait
}
