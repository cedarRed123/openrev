/**
 * The shell (interface v3): a solid top bar with the logo (which is also the Home link), four main
 * destinations and "More" (on phones the destinations sit in a bar at the bottom),
 * and a route table that loads one screen at a time into #study-content.
 * The shell is built once per signed-in user and survives navigation; each route gets a fresh
 * content node so a slow screen from the previous route can only write into a detached element.
 */
import type { User } from 'firebase/auth';
import { isOwner } from './access';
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
  // #/review starts on everything due; #/review/<n> is a short session of n; #/review/questions and /words narrow the kind.
  [(h) => /^#\/review(\/(\d+|questions|words))?$/.test(h), async (h) => {
    const arg = tail(h, '#/review');
    const { renderReview } = await import('./views/review');
    return (c, u) => renderReview(c, u, Number(arg) || undefined, arg === 'questions' || arg === 'words' ? arg : 'both');
  }],
  [(h) => h === '#/mistakes', async () => { const { renderMistakes } = await import('./views/mistakes'); return renderMistakes; }],
  [(h) => h === '#/terms' || h === '#/privacy', async (h) => { const { renderLegal } = await import('./views/legal'); return (c) => renderLegal(c, h === '#/terms' ? 'terms' : 'privacy'); }],
  [(h) => h === '#/library', async () => { const { renderLibrary } = await import('./views/library'); return renderLibrary; }],
  [() => true, async () => { const { renderHome } = await import('./views/home'); return renderHome; }],
];

/** Screens built on the owner's textbook scans and book index. */
const ownerOnly = /^#\/(history|terminology|book-index|read-book)/;

type Link = [href: string, label: string, icon: string];
/** The four destinations that live in the bar. Everything else is one tap away under "More". */
const mainLinks: Link[] = [['#/library', 'Courses', iconFolder], ['#/review', 'Review', iconBolt], ['#/wordbank', 'Flashcards', iconCards], ['#/stats', 'Progress', iconChart]];
const allGroups: [string, Link[]][] = [
  ['Study', [['#/', 'Home', iconHome], ['#/review', 'Daily review', iconBolt], ['#/mistakes', 'Mistakes to review', iconTarget], ['#/library', 'Courses', iconFolder], ['#/wordbank', 'Flashcards', iconCards]]],
  ['Read', [['#/history', 'History', iconBook], ['#/terminology', 'Terminology', iconType], ['#/read-book', 'Read book', iconBook], ['#/book-index', 'Book index', iconList]]],
  ['Reference', [['#/grammar', 'Grammar guide', iconType], ['#/spot-case', 'Genitive vs nominative', iconType], ['#/spine-levels', 'Spine & sacrum levels', iconBook]]],
  ['Progress', [['#/stats', 'Study statistics', iconChart]]],
  ['Settings', [['#/app-settings', 'Settings', iconSliders], ['#/settings', 'AI settings', iconGear]]],
  ['Legal', [['#/terms', 'Terms of Use', iconList], ['#/privacy', 'Privacy Policy', iconList]]],
];

/** The textbook pages are the owner's, so other accounts do not see them in the menu or search. */
const visibleGroups = (who: User | null): [string, Link[]][] =>
  allGroups.map(([title, links]): [string, Link[]] => [title, links.filter(([href]) => isOwner(who) || !ownerOnly.test(href))]).filter(([, links]) => links.length);
const launcherPagesFor = (who: User | null): SearchItem[] => launcherPages.filter((p) => isOwner(who) || !ownerOnly.test(p.href ?? ''));

/** Everything the search launcher lists under Pages: the navigation, the foundations tools and the flashcard modes. */
const launcherPages: SearchItem[] = [
  ...allGroups.flatMap(([, links]) => links.map(([href, label, icon]) => ({ group: 'Pages' as const, label, href, icon }))),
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
const loading = (label: string): string => `<div class="wait" role="status" aria-live="polite"><span>${label}</span><i></i><i></i><i></i></div>`;
let user: User | null = null;
let authReady = false;
let visit = 0; // bumps on every navigation so a late screen can tell it is stale
let shell: HTMLElement | null = null;
let shellUid = '';
let lastHash = '#/'; // the page in view, which stays put while Settings is open over it
let releaseUid: string | undefined;
let stopReleaseWatch: (() => void) | undefined;

// An open dialog owns the keyboard. Screens register their shortcuts on document after this listener, so
// stopping here keeps a key typed in Search, More or Settings from answering the card or quiz behind it.
document.addEventListener('keydown', (event) => {
  if ((event.target as Element).closest?.('dialog[open]')) event.stopImmediatePropagation();
});

/** `#/app-settings` and `#/settings` are not pages: they open the Settings overlay on top of the page in view. */
const settingsKind = (hash: string): 'app' | 'ai' | null => (hash === '#/app-settings' ? 'app' : hash === '#/settings' ? 'ai' : null);

/**
 * Settings open over the page in use, which keeps its place. Each choice previews at once; Save keeps it,
 * and anything else (Discard, Esc, a click outside) puts back what was there.
 */
let settingsOpening = 0;
let shutSettings: (() => void) | null = null; // set while Settings is open, so losing the shell (sign out) still ends the preview
async function openSettings(kind: 'app' | 'ai'): Promise<void> {
  const d = shell?.querySelector<HTMLDialogElement>('.settings-drawer');
  if (!d || d.open || !user) return;
  const body = d.querySelector<HTMLElement>('.drawer-body')!;
  const saveBtn = d.querySelector<HTMLButtonElement>('[data-save]')!;
  const discardBtn = d.querySelector<HTMLButtonElement>('[data-discard]')!;
  // One dialog serves every opening, and loading and saving take time. Each opening gets a number; work
  // that finishes after its opening has gone (closed, or closed and opened again) must change nothing.
  const mine = ++settingsOpening;
  const current = (): boolean => mine === settingsOpening;
  let finish: ((keep: boolean) => void) | null = null; // app settings: save or put back the previewed choices
  let save: () => Promise<boolean> = () => Promise.resolve(true);
  // Closing while a save is still on its way does not cancel it: the request has been sent and completes.
  const shut = (keep: boolean): void => {
    if (!current()) return;
    settingsOpening += 1;
    shutSettings = null;
    finish?.(keep);
    body.innerHTML = '';
    if (d.open) d.close();
  };
  body.innerHTML = loading('Loading settings…');
  saveBtn.disabled = false;
  discardBtn.textContent = 'Discard';
  // Esc. `close` arrives a moment after closing, so one left over from the last opening can land here: it finds the dialog open again.
  d.onclose = () => { if (!d.open) shut(false); };
  d.onclick = (event) => { if (event.target === d || (event.target as HTMLElement).closest('[data-discard]')) shut(false); };
  saveBtn.onclick = () => {
    saveBtn.disabled = true;
    void save().catch((err) => { console.error(err); return false; }).then((ok) => {
      if (!current()) return;
      saveBtn.disabled = false;
      if (ok) shut(true);
      else discardBtn.textContent = 'Close'; // a failed save stays open, showing why; what it kept on this device stays kept
    });
  };
  shutSettings = () => shut(false);
  d.showModal();
  try {
    if (kind === 'app') {
      const view = await import('./views/appSettings');
      if (!current()) return;
      finish = view.keepPrefs();
      view.renderAppSettings(body);
    } else {
      const view = await import('./views/settings');
      if (current()) save = view.renderSettings(body, user);
    }
  } catch (err) {
    console.error(err);
    if (current()) body.innerHTML = '<div class="panel blank" role="alert"><strong>Settings did not load</strong><span>Check your connection, then open them again.</span></div>';
  }
  // Start on the first setting, not on Discard (where Enter would throw changes away). AI settings repaints once its
  // synced data arrives, which drops focus back to Discard, so keep placing it until the person first acts.
  if (!current()) return;
  const toFirst = (): void => {
    const at = document.activeElement;
    if (at !== discardBtn && at !== saveBtn && body.contains(at)) return;
    // The first control that can actually take focus: AI settings starts with hidden ones.
    [...body.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href]')]
      .find((el) => el.getClientRects().length > 0 && !(el as HTMLButtonElement).disabled)?.focus();
  };
  toFirst();
  const watch = new MutationObserver(() => (current() && d.open ? toFirst() : stop()));
  const stop = (): void => { watch.disconnect(); d.removeEventListener('keydown', stop, true); d.removeEventListener('pointerdown', stop, true); };
  watch.observe(body, { childList: true, subtree: true });
  d.addEventListener('keydown', stop, true);
  d.addEventListener('pointerdown', stop, true);
}

/** Open the search launcher (also exported for screens that offer a Search button). */
export function openSearch(): void {
  if (user && shell?.isConnected) void import('./launcher').then(({ openLauncher }) => openLauncher(launcherPagesFor(user), user!.uid));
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
    <div class="app">
      <a class="skiplink" href="#study-content">Skip to content</a>
      <header class="bar">
        <a class="bar-logo study-brand" href="#/" aria-label="orev home"><span class="brand-mark">or<span>.</span></span><span>orev<small>YOUR STUDY SPACE</small></span></a>
        <button type="button" class="button button--quiet button--icon bar-find" data-search aria-label="Search">${iconSearch}</button>
        <nav class="bar-nav" aria-label="Main navigation">
          ${mainLinks.map(([href, label, icon]) => `<a href="${href}">${icon}<span>${label}</span></a>`).join('')}
          <button type="button" data-search class="bar-find">${iconSearch}<span>Search</span><span class="bar-key" aria-hidden="true">/</span></button>
          <button type="button" data-more aria-haspopup="dialog">${iconMore}<span>More</span></button>
        </nav>
      </header>
      <section id="study-content" tabindex="-1"></section>
      <dialog class="drawer more-drawer" aria-label="All pages">
        <div class="drawer-head"><h2>All pages</h2><button type="button" class="button button--quiet button--icon" data-close aria-label="Close">${iconClose}</button></div>
        <div class="drawer-body col" style="--s: 18px">
          <button type="button" class="button button--wide" data-search>${iconSearch}<span>Search pages, chapters and terms</span></button>
          <nav class="sitemap" aria-label="All pages">
            ${visibleGroups(user).map(([title, links], i) => `<div><h3 id="more-${i}">${title}</h3><ul aria-labelledby="more-${i}">${links.map(([href, label, icon]) => `<li><a href="${href}">${icon}<span>${label}</span></a></li>`).join('')}</ul></div>`).join('')}
          </nav>
        </div>
      </dialog>
      <dialog class="drawer settings-drawer" aria-label="Settings">
        <div class="drawer-body"></div>
        <div class="drawer-foot"><button type="button" class="button" data-discard>Discard</button><button type="button" class="button button--signal" data-save>Save</button></div>
      </dialog>
    </div>`;
  const el = app.querySelector<HTMLElement>('.app')!;
  const more = el.querySelector<HTMLDialogElement>('.more-drawer')!;
  el.querySelector<HTMLAnchorElement>('.skiplink')!.addEventListener('click', (event) => {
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
  const overlay = authReady && user ? settingsKind(window.location.hash) : null;
  if (overlay) {
    history.replaceState(null, '', lastHash); // the address goes back to the page in view; no hashchange fires
    if (shell?.isConnected && shellUid === user!.uid) { void openSettings(overlay); return; } // that page is left exactly as it is
  }
  const mine = ++visit;
  resetRoute();
  if (!authReady) {
    app.innerHTML = `<div class="middle">${loading('Loading account…')}</div>`;
    return;
  }
  if (!user) {
    shutSettings?.();
    shell = null;
    if (window.location.hash === '#/terms' || window.location.hash === '#/privacy') {
      app.innerHTML = '<main class="middle"><div id="legal-page"></div></main>';
      void import('./views/legal').then(({ renderLegal }) => { if (mine === visit) renderLegal(app.querySelector<HTMLElement>('#legal-page')!, window.location.hash === '#/terms' ? 'terms' : 'privacy'); });
      return;
    }
    renderLogin(app);
    return;
  }
  const who = user!;
  const hash = window.location.hash;
  if (hash.startsWith('#/set/')) { location.hash = '#/wordbank'; return; } // StudyDeck's "exit" links target its own set pages
  if (!shell?.isConnected || shellUid !== who.uid) {
    shutSettings?.();
    shell = buildShell();
    shellUid = who.uid;
  }
  lastHash = hash || '#/';
  if (overlay) void openSettings(overlay); // opened by address on a fresh load: Home is drawn behind it
  shell.querySelectorAll<HTMLAnchorElement>('.bar-nav a, .sitemap a').forEach((a) => {
    if (isCurrent(a.getAttribute('href')!, hash)) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  const stale = shell.querySelector<HTMLElement>('#study-content')!;
  const content = stale.cloneNode(false) as HTMLElement;
  stale.replaceWith(content);
  content.innerHTML = loading('Loading page…');
  window.scrollTo(0, 0);
  content.focus({ preventScroll: true });
  if (ownerOnly.test(hash) && !isOwner(who)) {
    content.innerHTML = '<div class="view view--narrow"><div class="panel blank"><strong>Textbook material is private</strong><span class="dim">The book scans and book index belong to the app owner. Quizzes, flashcards and your progress work as usual.</span><a class="button button--go" href="#/">Home</a></div></div>';
    return;
  }
  const [, load] = routes.find(([match]) => match(hash))!;
  load(hash)
    .then((screen) => {
      if (mine !== visit || !content.isConnected) return;
      content.dataset.enter = ''; // ui.css: the new screen's blocks rise in once
      setTimeout(() => delete content.dataset.enter, 950);
      return screen(content, who);
    })
    .catch((err: unknown) => {
      console.error(err);
      if (mine !== visit) return;
      content.innerHTML = '<div class="view view--narrow"><div class="panel blank" role="alert"><strong>This page did not load</strong><span>Check your connection, then reload.</span><button type="button" class="button button--go">Reload</button></div></div>';
      content.querySelector('button')!.addEventListener('click', () => location.reload());
    });
}

window.addEventListener('hashchange', render);
syncBookDataIfStale(); // daily background check for a newer book index
watchAuth((next) => {
  if (next?.uid !== releaseUid) {
    releaseUid = next?.uid;
    stopReleaseWatch?.();
    stopReleaseWatch = undefined;
    if (next) {
      void import('./liveReleases').then(({ watchLiveReleases }) => {
        if (releaseUid === next.uid && !stopReleaseWatch) stopReleaseWatch = watchLiveReleases();
      }).catch((err) => console.error('Could not start the release listener', err));
    }
  }
  user = next;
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
