/**
 * The shell (interface v2): a floating top bar with the logo, four main destinations and "More",
 * and a route table that loads one screen at a time into #study-content.
 * The shell is built once per signed-in user and survives navigation; each route gets a fresh
 * content node so a slow screen from the previous route can only write into a detached element.
 */
import type { User } from 'firebase/auth';
import { ACCESS_DENIED_MESSAGE, isAllowedUser } from './access';
import { watchAuth } from './auth';
import { syncBookDataIfStale } from './book/store';
import { iconBolt, iconBook, iconCards, iconChart, iconClose, iconFolder, iconGear, iconHome, iconList, iconMore, iconSearch, iconSliders, iconTarget, iconType } from './icons';
import { resetRoute } from './routeScope';
import type { SearchItem } from './search';
import { renderLogin } from './views/login';

type Screen = (content: HTMLElement, user: User) => void | Promise<void>;

const tail = (hash: string, prefix: string): string => decodeURIComponent(hash.slice(prefix.length).replace(/^\/+/, ''));
const chapterOf = (hash: string, prefix: string): number => {
  const raw = tail(hash, prefix);
  const n = raw ? Number(raw) : 1;
  return Number.isFinite(n) ? n : 0;
};

/** First match wins. Each entry: does this hash belong to me, and how to load and draw the screen. */
const routes: [(hash: string) => boolean, (hash: string) => Promise<Screen>][] = [
  [(h) => h.startsWith('#/quiz/'), async (h) => { const { renderQuiz } = await import('./views/quiz'); return (c, u) => renderQuiz(c, Number(h.slice('#/quiz/'.length)), u); }],
  [(h) => h.startsWith('#/history'), async (h) => { const { renderHistory } = await import('./views/history'); return (c) => renderHistory(c, chapterOf(h, '#/history')); }],
  [(h) => h.startsWith('#/terminology'), async (h) => { const { renderTerminology } = await import('./views/terminology'); return (c) => renderTerminology(c, chapterOf(h, '#/terminology')); }],
  [(h) => h === '#/settings', async () => { const { renderSettings } = await import('./views/settings'); return renderSettings; }],
  [(h) => h === '#/app-settings', async () => { const { renderAppSettings } = await import('./views/appSettings'); return (c) => renderAppSettings(c); }],
  [(h) => h.startsWith('#/book-index'), async (h) => { const { renderBookIndex } = await import('./views/bookIndex'); return (c, u) => renderBookIndex(c, u, tail(h, '#/book-index') || null); }],
  [(h) => h.startsWith('#/read-book'), async (h) => {
    const [, , book, rawPage] = h.split('/');
    const page = Number(rawPage);
    const { renderReadBook } = await import('./views/readBook');
    return (c) => renderReadBook(c, book ? decodeURIComponent(book) : null, Number.isInteger(page) && page > 0 ? page : null);
  }],
  [(h) => ['#/transliteration', '#/declensions', '#/counting', '#/soap'].includes(h), async (h) => {
    const { renderFoundations } = await import('./views/foundations');
    return (c, u) => renderFoundations(c, h.slice(2) as 'transliteration' | 'declensions' | 'counting' | 'soap', u);
  }],
  [(h) => h === '#/stats', async () => { const { renderStats } = await import('./views/stats'); return (c, u) => renderStats(c, u.uid); }],
  [(h) => ['#/grammar', '#/spot-case', '#/spine-levels'].includes(h), async (h) => {
    const { renderGrammar } = await import('./views/grammar');
    return (c) => renderGrammar(c, h === '#/spine-levels' ? 'spine-sacrum' : h === '#/spot-case' ? 'spot-case' : undefined);
  }],
  [(h) => h.startsWith('#/play/') || h === '#/results', async (h) => { const { renderStudy } = await import('./views/flashcards'); return (c, u) => renderStudy(c, h, u); }],
  [(h) => h.startsWith('#/wordbank'), async (h) => { const { renderWordBank } = await import('./views/flashcards'); return (c, u) => renderWordBank(c, u, tail(h, '#/wordbank') || null); }],
  // #/review is the full queue; #/review/<n> is a short session of n items (5, 15, 30).
  [(h) => h === '#/review' || /^#\/review\/\d+$/.test(h), async (h) => { const { renderReview } = await import('./views/review'); return (c, u) => renderReview(c, u, Number(tail(h, '#/review')) || undefined); }],
  [(h) => h === '#/mistakes', async () => { const { renderMistakes } = await import('./views/mistakes'); return renderMistakes; }],
  [(h) => h === '#/library', async () => { const { renderLibrary } = await import('./views/library'); return renderLibrary; }],
  [() => true, async () => { const { renderHome } = await import('./views/home'); return renderHome; }],
];

type Link = [href: string, label: string, icon: string];
/** The four destinations that live in the bar. Everything else is one tap away under "More". */
const mainLinks: Link[] = [['#/', 'Home', iconHome], ['#/review', 'Review', iconBolt], ['#/wordbank', 'Flashcards', iconCards], ['#/stats', 'Progress', iconChart]];
const groups: [string, Link[]][] = [
  ['Study', [['#/', 'Home', iconHome], ['#/review', 'Daily review', iconBolt], ['#/mistakes', 'Mistakes to review', iconTarget], ['#/library', 'Courses', iconFolder], ['#/wordbank', 'Flashcards', iconCards]]],
  ['Read', [['#/history', 'History', iconBook], ['#/terminology', 'Terminology', iconType], ['#/read-book', 'Read book', iconBook], ['#/book-index', 'Book index', iconList]]],
  ['Reference', [['#/grammar', 'Grammar guide', iconType], ['#/spot-case', 'Genitive vs nominative', iconType], ['#/spine-levels', 'Spine & sacrum levels', iconBook]]],
  ['Progress', [['#/stats', 'Study statistics', iconChart]]],
  ['Settings', [['#/app-settings', 'Settings', iconSliders], ['#/settings', 'AI settings', iconGear]]],
];

/** Everything the search launcher lists under Pages: the navigation, the foundations tools and the flashcard modes. */
const launcherPages: SearchItem[] = [
  ...groups.flatMap(([, links]) => links.map(([href, label]) => ({ group: 'Pages' as const, label, href }))),
  { group: 'Pages', label: 'Medical term lab', detail: 'transliteration', href: '#/transliteration' },
  { group: 'Pages', label: 'Declensions', href: '#/declensions' },
  { group: 'Pages', label: 'Counting', href: '#/counting' },
  { group: 'Pages', label: 'SOAP notes', href: '#/soap' },
  { group: 'Pages', label: 'Flashcards: learn', detail: 'study mode', href: '#/play/learn/wordbank' },
  { group: 'Pages', label: 'Flashcards: match', detail: 'game', href: '#/play/match/wordbank' },
  { group: 'Pages', label: 'Flashcards: test', detail: 'quiz yourself', href: '#/play/test/wordbank' },
  { group: 'Pages', label: 'Flashcards: spell', detail: 'type the term', href: '#/play/spell/wordbank' },
];

const app = document.querySelector<HTMLElement>('#app')!;
const loading = (label: string): string => `<div class="loading" role="status" aria-live="polite"><span>${label}</span><i></i><i></i><i></i></div>`;
let user: User | null = null;
let authReady = false;
let denied = false;
let visit = 0; // bumps on every navigation so a late screen can tell it is stale
let shell: HTMLElement | null = null;
let shellUid = '';

/** Open the search launcher (also exported for screens that offer a Search button). */
export function openSearch(): void {
  if (user && shell?.isConnected) void import('./launcher').then(({ openLauncher }) => openLauncher(launcherPages, user!.uid));
}
// Ctrl/Cmd+K anywhere, or "/" when focus is not in a field.
window.addEventListener('keydown', (event) => {
  const typing = (event.target as HTMLElement).closest?.('input, textarea, select, [contenteditable]');
  const combo = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k';
  const slash = event.key === '/' && !typing && !event.ctrlKey && !event.metaKey && !event.altKey;
  if (combo || slash) { event.preventDefault(); openSearch(); }
});

const isCurrent = (href: string, hash: string): boolean =>
  href === '#/' ? !hash || hash === '#/' : hash.startsWith(href) || (href === '#/wordbank' && /^#\/(play\/|results)/.test(hash)) || (href === '#/library' && hash.startsWith('#/quiz/'));

function buildShell(): HTMLElement {
  app.innerHTML = `
    <div class="shell">
      <a class="skip" href="#study-content">Skip to content</a>
      <header class="top">
        <a class="brand" href="#/" aria-label="Final Review home"><span class="brand-mark">fr<span>.</span></span><span class="brand-name">final review<small>your study space</small></span></a>
        <button type="button" class="btn btn--ghost btn--icon top-search" data-search aria-label="Search">${iconSearch}</button>
        <nav class="dock" aria-label="Main navigation">
          ${mainLinks.map(([href, label, icon]) => `<a href="${href}">${icon}<span>${label}</span></a>`).join('')}
          <button type="button" data-search class="dock-search">${iconSearch}<span>Search</span><span class="dock-key" aria-hidden="true">/</span></button>
          <button type="button" data-more aria-haspopup="dialog">${iconMore}<span>More</span></button>
        </nav>
      </header>
      <section id="study-content" tabindex="-1"></section>
      <dialog class="sheet more-sheet" aria-label="All pages">
        <div class="sheet-head"><h2>All pages</h2><button type="button" class="btn btn--ghost btn--icon" data-close aria-label="Close">${iconClose}</button></div>
        <div class="sheet-body stack" style="--s: 18px">
          <button type="button" class="btn btn--block" data-search>${iconSearch}<span>Search pages, chapters and terms</span></button>
          <nav class="more-groups" aria-label="All pages">
            ${groups.map(([title, links], i) => `<div><h3 id="more-${i}">${title}</h3><ul aria-labelledby="more-${i}">${links.map(([href, label, icon]) => `<li><a href="${href}">${icon}<span>${label}</span></a></li>`).join('')}</ul></div>`).join('')}
          </nav>
        </div>
      </dialog>
    </div>`;
  const el = app.querySelector<HTMLElement>('.shell')!;
  const more = el.querySelector<HTMLDialogElement>('.more-sheet')!;
  el.querySelector<HTMLAnchorElement>('.skip')!.addEventListener('click', (event) => {
    event.preventDefault();
    el.querySelector<HTMLElement>('#study-content')!.focus();
  });
  el.querySelector('[data-more]')!.addEventListener('click', () => more.showModal());
  el.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    if (target.closest('[data-search]')) { more.close(); openSearch(); }
    else if (target === more || (more.contains(target) && target.closest('a, [data-close]'))) more.close(); // native close returns focus to More
  });
  return el;
}

function render(): void {
  const mine = ++visit;
  resetRoute();
  if (!authReady) {
    app.innerHTML = `<div class="center-screen">${loading('Loading account…')}</div>`;
    return;
  }
  if (!isAllowedUser(user)) {
    shell = null;
    renderLogin(app, denied ? ACCESS_DENIED_MESSAGE : null, denied);
    return;
  }
  const who = user!;
  const hash = window.location.hash;
  if (hash.startsWith('#/set/')) { location.hash = '#/wordbank'; return; } // StudyDeck's "exit" links target its own set pages
  if (!shell?.isConnected || shellUid !== who.uid) {
    shell = buildShell();
    shellUid = who.uid;
  }
  shell.querySelectorAll<HTMLAnchorElement>('.dock a, .more-groups a').forEach((a) => {
    if (isCurrent(a.getAttribute('href')!, hash)) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  const stale = shell.querySelector<HTMLElement>('#study-content')!;
  const content = stale.cloneNode(false) as HTMLElement;
  stale.replaceWith(content);
  content.innerHTML = loading('Loading page…');
  window.scrollTo(0, 0);
  content.focus({ preventScroll: true });
  const [, load] = routes.find(([match]) => match(hash))!;
  load(hash)
    .then((screen) => { if (mine === visit && content.isConnected) return screen(content, who); })
    .catch((err: unknown) => {
      console.error(err);
      if (mine !== visit) return;
      content.innerHTML = '<div class="page page--narrow"><div class="card empty" role="alert"><strong>This page did not load.</strong><span>Check your connection and try again.</span><button type="button" class="btn btn--primary">Reload</button></div></div>';
      content.querySelector('button')!.addEventListener('click', () => location.reload());
    });
}

window.addEventListener('hashchange', render);
syncBookDataIfStale(); // daily background check for a newer book index
watchAuth((next, wasDenied) => {
  user = next;
  denied = wasDenied;
  if (!next) {
    void import('./studyStore').then(({ setStudyUser }) => setStudyUser(null));
    authReady = true;
    render();
    return;
  }
  import('./studyStore')
    .then(({ setStudyUser }) => setStudyUser(next.uid))
    .catch((err) => console.error('Failed to start study store', err))
    .finally(() => { authReady = true; render(); });
  // AI settings are not needed to start studying, so they sync in the background.
  Promise.all([import('./aiSettingsSync'), import('./settings')])
    .then(([{ loadRemoteAiSettings }, { setAiSettings }]) => loadRemoteAiSettings(next.uid).then((remote) => { if (remote) setAiSettings(remote); }))
    .catch((err) => console.error('Failed to load synced AI settings', err));
});
render();
