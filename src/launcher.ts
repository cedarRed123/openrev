import { FLASHCARDS, loadFlashcards } from './book/terms';
import { escapeHtml } from './dom';
import { iconBook, iconCards, iconFolder, iconSearch, iconTarget } from './icons';
import { chapterLabel, chapters } from './quizzes';
import { searchItems, type SearchItem } from './search';
import './launcher.css';

/** The search / command launcher: one native dialog, built on first open and reused. Opened from the shell (src/app.ts). */

const HEADINGS: Record<string, string> = { Continue: 'Continue where you left off', Pages: 'Pages', Chapters: 'Chapters', Terms: 'Terms' };
const GROUP_ICONS: Record<string, string> = { Continue: iconTarget, Pages: iconFolder, Chapters: iconBook, Terms: iconCards };

let dialog: HTMLDialogElement | undefined;
let termItems: SearchItem[] | undefined;
let render: () => void = () => {};

const chapterItems: SearchItem[] = chapters.map((c) => ({
  group: 'Chapters',
  label: `${chapterLabel(c)}: ${c.title}`,
  keys: String(c.chapter),
  href: `#/quiz/${c.chapter}`,
}));

let uid = '';

function build(pages: SearchItem[]): HTMLDialogElement {
  const d = document.createElement('dialog');
  d.className = 'drawer launcher';
  d.setAttribute('aria-label', 'Search');
  d.innerHTML = `<div class="lc-bar">${iconSearch}<input class="lc-query" type="search" role="combobox" aria-label="Search pages, chapters and terms" aria-expanded="true" aria-controls="launcher-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Search pages, chapters, terms" /><span class="keycap" aria-hidden="true">Esc</span></div>
    <div class="drawer-body lc-list" id="launcher-list" role="listbox" aria-label="Results"></div>
    <div class="lc-foot" aria-hidden="true"><span><span class="keycap">&uarr;</span> <span class="keycap">&darr;</span> move</span><span><span class="keycap">Enter</span> open</span></div>`;
  document.body.appendChild(d);
  const input = d.querySelector<HTMLInputElement>('.lc-query')!;
  const list = d.querySelector<HTMLElement>('.lc-list')!;
  let rows: SearchItem[] = [];
  let active = 0;

  const continueRow = (): SearchItem[] => {
    let last: string | null = null;
    try { last = localStorage.getItem(`frev-last-chapter-${uid}`); } catch { /* no saved place */ }
    const meta = chapters.find((c) => String(c.chapter) === last);
    return meta ? [{ group: 'Continue', label: `${chapterLabel(meta)}: ${meta.title}`, href: `#/quiz/${meta.chapter}` }] : [];
  };

  const setActive = (i: number): void => {
    active = rows.length ? (i + rows.length) % rows.length : 0;
    list.querySelectorAll('[role=option]').forEach((el, n) => {
      el.setAttribute('aria-selected', String(n === active));
      el.classList.toggle('is-active', n === active);
    });
    const el = list.querySelectorAll('[role=option]')[active];
    if (el) { input.setAttribute('aria-activedescendant', el.id); el.scrollIntoView({ block: 'nearest' }); } else input.removeAttribute('aria-activedescendant');
  };

  render = () => {
    const q = input.value.trim();
    rows = [...(q ? [] : continueRow()), ...searchItems([...pages, ...chapterItems, ...(termItems ?? [])], q)];
    if (!rows.length) {
      list.innerHTML = '<p class="blank" role="status"><strong>No matches</strong><span class="dim">Try a page name, a chapter number or a word.</span></p>';
      input.removeAttribute('aria-activedescendant');
      return;
    }
    let html = '';
    rows.forEach((r, n) => {
      if (n === 0 || rows[n - 1]!.group !== r.group) html += `${n ? '</div>' : ''}<div class="board" role="group" aria-label="${HEADINGS[r.group]}"><div class="lc-head" aria-hidden="true">${HEADINGS[r.group]}</div>`;
      html += `<div class="board-row lc-opt" role="option" id="launcher-opt-${n}" data-i="${n}"><span class="board-lead">${r.icon ?? GROUP_ICONS[r.group] ?? iconSearch}</span><span class="board-main">${escapeHtml(r.label)}${r.detail ? `<small>${escapeHtml(r.detail)}</small>` : ''}</span></div>`;
    });
    list.innerHTML = `${html}</div>${q && !termItems ? '<p class="help lc-loading" role="status">Loading terms…</p>' : ''}`;
    setActive(0);
  };

  const open = (i: number): void => {
    const r = rows[i];
    if (!r) return;
    d.close();
    if (r.group === 'Terms') {
      sessionStorage.setItem('frev-wordbank-search', r.label); // the word bank's first filter
      location.hash = location.hash === r.href ? `${r.href}/` : r.href;
    } else location.hash = r.href;
  };

  input.addEventListener('input', render);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); open(active); }
  });
  list.addEventListener('click', (e) => {
    const i = (e.target as HTMLElement).closest<HTMLElement>('[role=option]')?.dataset.i;
    if (i !== undefined) open(Number(i));
  });
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); // the backdrop
  return d;
}

/** Opens the launcher; the first open also loads the term list in the background. */
export function openLauncher(pages: SearchItem[], userId: string): void {
  if (dialog?.open) return;
  uid = userId;
  dialog ??= build(pages);
  const input = dialog.querySelector<HTMLInputElement>('.lc-query')!;
  input.value = '';
  dialog.showModal(); // native close() hands focus back to whatever had it
  render();
  input.focus();
  if (!termItems) {
    loadFlashcards().then(() => {
      termItems = FLASHCARDS.map((t) => ({ group: 'Terms' as const, label: t.term, detail: t.meaning, href: '#/wordbank' }));
      if (dialog?.open) render();
    }).catch(() => { termItems = []; });
  }
}
