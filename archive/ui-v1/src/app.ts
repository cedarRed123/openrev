import type { User } from 'firebase/auth';
import { ACCESS_DENIED_MESSAGE, isAllowedUser } from './access';
import { watchAuth } from './auth';
import { syncBookDataIfStale } from './book/store';
import { escapeHtml } from './dom';
import { iconBook, iconCards, iconChart, iconFolder, iconGear, iconList, iconRegenerate, iconSearch, iconSliders, iconType } from './icons';
import { renderLogin } from './views/login';
import { resetRoute } from './routeScope';
import type { SearchItem } from './search';

const app = document.querySelector<HTMLElement>('#app')!;
let currentUser: User | null = null;
let authReady = false;
let denied = false;
let navigationToken = 0;

function loadingSkeleton(label: string): string {
  return `<div class="route-skeleton" role="status" aria-live="polite"><span class="route-skeleton-label">${label}</span><i></i><i></i><i></i></div>`;
}

async function renderRoute(content: HTMLElement, hash: string, user: User, token: number): Promise<void> {
  content.innerHTML = loadingSkeleton('Loading page…');
  const renderIfCurrent = async (view: () => void | Promise<void>): Promise<void> => {
    if (token === navigationToken && content.isConnected) await view();
  };

  if (hash.startsWith('#/quiz/')) {
    const chapter = Number(hash.slice('#/quiz/'.length));
    const { renderQuiz } = await import('./views/quiz');
    await renderIfCurrent(() => renderQuiz(content, chapter, user));
  } else if (hash === '#/history' || hash.startsWith('#/history/')) {
    const chapterPath = hash.slice('#/history'.length).replace(/^\/+/, '');
    const chapter = chapterPath ? Number(chapterPath) : 1;
    const { renderHistory } = await import('./views/history');
    await renderIfCurrent(() => renderHistory(content, Number.isFinite(chapter) ? chapter : 0));
  } else if (hash === '#/terminology' || hash.startsWith('#/terminology/')) {
    const chapterPath = hash.slice('#/terminology'.length).replace(/^\/+/, '');
    const chapter = chapterPath ? Number(chapterPath) : 1;
    const { renderTerminology } = await import('./views/terminology');
    await renderIfCurrent(() => renderTerminology(content, Number.isFinite(chapter) ? chapter : 0));
  } else if (hash === '#/settings') {
    const { renderSettings } = await import('./views/settings');
    await renderIfCurrent(() => renderSettings(content, user));
  } else if (hash === '#/app-settings') {
    const { renderAppSettings } = await import('./views/appSettings');
    await renderIfCurrent(() => renderAppSettings(content));
  } else if (hash.startsWith('#/book-index')) {
    const id = hash.slice('#/book-index'.length).replace(/^\/+/, '');
    const { renderBookIndex } = await import('./views/bookIndex');
    await renderIfCurrent(() => renderBookIndex(content, user, id ? decodeURIComponent(id) : null));
  } else if (hash.startsWith('#/read-book')) {
    const [, , rawBookId, rawPage] = hash.split('/');
    const page = Number(rawPage);
    const { renderReadBook } = await import('./views/readBook');
    await renderIfCurrent(() => renderReadBook(content, rawBookId ? decodeURIComponent(rawBookId) : null, Number.isInteger(page) && page > 0 ? page : null));
  } else if (hash === '#/transliteration' || hash === '#/declensions' || hash === '#/counting' || hash === '#/soap') {
    const { renderFoundations } = await import('./views/foundations');
    await renderIfCurrent(() => renderFoundations(content, hash === '#/declensions' ? 'declensions' : hash === '#/counting' ? 'counting' : hash === '#/soap' ? 'soap' : 'transliteration', user));
  } else if (hash === '#/stats') {
    const { renderStats } = await import('./views/stats');
    await renderIfCurrent(() => renderStats(content, user.uid));
  } else if (hash === '#/grammar' || hash === '#/spot-case' || hash === '#/spine-levels') {
    const { renderGrammar } = await import('./views/grammar');
    await renderIfCurrent(() => renderGrammar(content, hash === '#/spine-levels' ? 'spine-sacrum' : hash === '#/spot-case' ? 'spot-case' : undefined));
  } else if (hash.startsWith('#/play/') || hash === '#/results') {
    const { renderStudy } = await import('./views/flashcards');
    await renderIfCurrent(() => renderStudy(content, hash, user));
  } else if (hash.startsWith('#/set/')) {
    location.hash = '#/wordbank'; // StudyDeck's "exit" links target its own set pages
  } else if (hash.startsWith('#/wordbank')) {
    const id = hash.slice('#/wordbank'.length).replace(/^\/+/, '');
    const { renderWordBank } = await import('./views/flashcards');
    await renderIfCurrent(() => renderWordBank(content, user, id ? decodeURIComponent(id) : null));
  } else if (hash === '#/review' || hash === '#/review/5') {
    const { renderReview } = await import('./views/review');
    await renderIfCurrent(() => renderReview(content, user, hash === '#/review/5' ? 5 : undefined));
  } else {
    const { renderMenu } = await import('./views/menu');
    await renderIfCurrent(() => renderMenu(content, user));
  }
}

const groups: [string, [string, string, string][]][] = [
  ['Study', [['#/', 'Home', iconFolder], ['#/review', 'Daily review', iconRegenerate], ['#/wordbank', 'Flashcards', iconCards]]],
  ['Read', [['#/history', 'History', iconBook], ['#/terminology', 'Terminology', iconType], ['#/read-book', 'Read book', iconBook], ['#/book-index', 'Book index', iconList]]],
  ['Reference', [['#/grammar', 'Grammar guide', iconType], ['#/spot-case', 'Genitive vs nominative', iconType], ['#/spine-levels', 'Spine & sacrum levels', iconBook]]],
  ['Progress', [['#/stats', 'Study statistics', iconChart]]],
  ['Settings', [['#/app-settings', 'Settings', iconSliders], ['#/settings', 'AI settings', iconGear]]],
];
const barLinks: [string, string, string][] = [['#/', 'Home', iconFolder], ['#/review', 'Review', iconRegenerate], ['#/wordbank', 'Flashcards', iconCards], ['#/stats', 'Progress', iconChart]];

/** Everything the launcher's Pages group lists: the navigation, the foundations tools and the flashcard modes. */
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
const openSearch = (): void => {
  if (currentUser && shell?.isConnected) void import('./launcher').then(({ openLauncher }) => openLauncher(launcherPages, currentUser!.uid));
};
// Ctrl/Cmd+K anywhere, or "/" when focus is not in a field.
window.addEventListener('keydown', (event) => {
  const t = event.target as HTMLElement;
  const typing = t.closest?.('input, textarea, select, [contenteditable]');
  if (((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') || (event.key === '/' && !typing && !event.ctrlKey && !event.metaKey && !event.altKey)) {
    event.preventDefault();
    openSearch();
  }
});

const groupedNav = (id: string): string => groups.map(([title, links], i) =>
  `<h2 class="nav-group-title" id="${id}-${i}">${title}</h2><ul aria-labelledby="${id}-${i}">${links.map(([href, label, icon]) => `<li><a href="${href}">${icon}<span>${label}</span></a></li>`).join('')}</ul>`).join('');

const isActive = (href: string, hash: string): boolean =>
  href === '#/' ? !hash || hash === '#/' || hash.startsWith('#/quiz/') : hash.startsWith(href) || (href === '#/wordbank' && /^#\/(play\/|results)/.test(hash));

let shell: HTMLElement | null = null;
let shellUid = '';

function buildShell(user: User): HTMLElement {
  app.innerHTML = `
    <div class="study-shell">
      <a class="skip-link" href="#study-content">Skip to content</a>
      <aside class="study-sidebar">
        <a class="study-brand" href="#/" aria-label="Final Review home"><span class="brand-mark">fr<span>.</span></span><span>final review</span></a>
        <nav class="study-nav" aria-label="Main navigation">${groupedNav('nav')}</nav>
        <div class="sidebar-user"><span class="user-avatar">${escapeHtml((user.displayName ?? user.email ?? 'Y').slice(0, 1).toUpperCase())}</span><span>${escapeHtml(user.displayName ?? 'Your account')}<small>Personal workspace</small></span></div>
      </aside>
      <section id="study-content" class="study-content" tabindex="-1"></section>
      <nav class="bottom-bar" aria-label="Quick links">
        ${barLinks.map(([href, label, icon]) => `<a href="${href}">${icon}<span>${label}</span></a>`).join('')}
        <button type="button" class="more-btn search-btn">${iconSearch}<span>Search</span></button>
        <button type="button" class="more-btn more-open">${iconList}<span>More</span></button>
      </nav>
      <dialog class="more-dialog" aria-label="All pages">
        <button type="button" class="more-close">Close</button>
        <button type="button" class="more-search">${iconSearch}<span>Search pages, chapters, terms</span></button>
        <nav class="study-nav" aria-label="All pages">${groupedNav('more')}</nav>
      </dialog>
    </div>`;
  const el = app.querySelector<HTMLElement>('.study-shell')!;
  el.querySelector<HTMLAnchorElement>('.skip-link')!.addEventListener('click', (event) => {
    event.preventDefault();
    el.querySelector<HTMLElement>('#study-content')!.focus();
  });
  const dialog = el.querySelector<HTMLDialogElement>('.more-dialog')!;
  el.querySelector('.search-btn')!.addEventListener('click', openSearch);
  el.querySelector('.more-open')!.addEventListener('click', () => dialog.showModal());
  el.querySelector('.more-search')!.addEventListener('click', () => { dialog.close(); openSearch(); });
  dialog.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    if (target === dialog || target.closest('a, .more-close')) dialog.close(); // native close returns focus to More
  });
  return el;
}

function render(): void {
  const token = ++navigationToken;
  resetRoute();
  if (!authReady) {
    app.innerHTML = `<div class="auth-screen">${loadingSkeleton('Loading account…')}</div>`;
    return;
  }
  if (!isAllowedUser(currentUser)) {
    renderLogin(app, denied ? ACCESS_DENIED_MESSAGE : null, denied);
    return;
  }
  const user = currentUser!;
  const hash = window.location.hash;
  if (!shell?.isConnected || shellUid !== user.uid) {
    shell = buildShell(user);
    shellUid = user.uid;
  }
  shell.querySelectorAll<HTMLAnchorElement>('.study-nav a, .bottom-bar a').forEach((a) => {
    if (isActive(a.getAttribute('href')!, hash)) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  // A fresh content node per route: a view still awaiting data from the previous route can only write into a detached node.
  const stale = shell.querySelector<HTMLElement>('#study-content')!;
  const content = stale.cloneNode(false) as HTMLElement;
  stale.replaceWith(content);
  window.scrollTo(0, 0);
  void renderRoute(content, hash, user, token).catch((err: unknown) => console.error(err));
  content.focus({ preventScroll: true });
}

window.addEventListener('hashchange', render);
syncBookDataIfStale(); // daily background check for a newer book index
watchAuth((user, wasDenied) => {
  currentUser = user;
  denied = wasDenied;
  if (!user) {
    void import('./studyStore').then(({ setStudyUser }) => setStudyUser(null));
    authReady = true;
    render();
    return;
  }
  import('./studyStore')
    .then(({ setStudyUser }) => setStudyUser(user.uid))
    .catch((err) => console.error('Failed to start study store', err))
    .finally(() => {
      authReady = true;
      render();
    });
  // AI settings are not needed to start studying, so they sync in the background.
  Promise.all([import('./aiSettingsSync'), import('./settings')])
    .then(([{ loadRemoteAiSettings }, { setAiSettings }]) =>
      loadRemoteAiSettings(user.uid).then((remote) => {
        if (remote) setAiSettings(remote);
      }),
    )
    .catch((err) => console.error('Failed to load synced AI settings', err));
});
render();
