/**
 * Home (#/): the sign shows what is due today and the days to the next test in split-flap digits.
 * Under it, "Start studying" is a board whose rows each begin a session straight away (everything due,
 * a quick five, questions or words only, mistakes, the next chapter). Progress, the week, the to-do
 * list, test dates, shortcuts and account actions sit around it.
 * What is due comes only from the FSRS cards (reviewQueue / forecast); streaks and the week chart
 * are derived from the stored study events, so they can never be counted twice.
 */
import type { User } from 'firebase/auth';
import { openSearch } from '../app';
import { signOutUser } from '../auth';
import { escapeHtml } from '../dom';
import { dueCounts, examForecast } from '../forecast';
import { iconArrowRight, iconBook, iconBolt, iconCards, iconCheck, iconFlame, iconFolder, iconGear, iconList, iconSearch, iconSliders, iconTarget, iconType } from '../icons';
import { chapters, loadReviewChapters, reviewChapters, totalQuestions } from '../quizzes';
import { buildReviewQueue, endOfLocalDay } from '../reviewQueue';
import { loadFoundationCards, loadSrsForChapters, loadTermCards } from '../srsStore';
import { termCardId } from '../scheduler';
import { onRouteEnd, routeSignal } from '../routeScope';
import { watchStudyEvents } from '../studyStore';
import { computeStats, dayKey } from '../studyStats';
import { FLASHCARDS, loadFlashcards } from '../book/terms';
import { SCHEDULE, testsExpired } from '../data/schedule';
import { flaps } from '../ui/flaps';
import { formatTestDate as fmtDate, loadCourseState, type TodoItem } from './homeData';
import './home.css';

const plural = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString()} ${n === 1 ? one : many}`;
const SHOWN_TODO = 5;

function greeting(user: User): string {
  const hour = new Date().getHours();
  const part = hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const first = (user.displayName ?? '').split(' ')[0];
  return first ? `${part}, ${first}` : part;
}

export async function renderHome(root: HTMLElement, user: User): Promise<void> {
  const signal = routeSignal();
  const course = await loadCourseState(user);
  if (!root.isConnected) return;

  const today = dayKey(Date.now());
  const nextTest = SCHEDULE.find((t) => t.date >= today);
  const daysToTest = nextTest ? Math.round((Date.parse(nextTest.date) - Date.parse(today)) / 86_400_000) : 0;
  const longDate = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  // Filled in after first paint: due counts and the exam forecast need ~50 small reads.
  const due = { questions: null as number | null, words: 0, drills: 0, failed: false };
  let recall: { pct: number; seen: number; total: number } | null = null;
  let streak = 0;
  let week: { label: string; n: number; today: boolean }[] = [];
  let todoOpen = false;
  let todoDoneOpen = false;

  root.innerHTML = `
    <div class="view home">
      <section class="sign home-sign" id="today" aria-label="Today"></section>
      <div class="grid">
        <div class="col-8 col home-stack">
          <section class="panel home-start" id="start" aria-labelledby="start-title"></section>
          <section class="panel" id="todo" aria-labelledby="todo-title"></section>
        </div>
        <div class="col-4 col home-stack">
          <section class="panel home-progress" id="progress" aria-label="Overall progress"></section>
          <section class="panel home-week" id="week" aria-labelledby="week-title"></section>
          <section class="panel" id="tests" aria-labelledby="tests-title"></section>
        </div>
        <a class="panel shortcut col-4" href="#/read-book">${iconBook}<span><strong>Read the book</strong><small>Scanned pages, read aloud</small></span></a>
        <a class="panel shortcut col-4" href="#/wordbank">${iconCards}<span><strong>Flashcards</strong><small>Word bank and games</small></span></a>
        <button type="button" class="panel shortcut col-4" id="open-search">${iconSearch}<span><strong>Search</strong><small>Chapters, terms, pages <span class="keycap">/</span></small></span></button>
        <section class="panel panel--snug" aria-label="Account">
          <div class="ends">
            <p class="dim">Signed in as <strong>${escapeHtml(user.displayName ?? user.email ?? 'you')}</strong></p>
            <div class="line">
              <a class="button button--small" href="#/app-settings">${iconSliders}<span>Settings</span></a>
              <a class="button button--small" href="#/settings">${iconGear}<span>AI settings</span></a>
              <a class="button button--small" href="#/book-index">${iconList}<span>Book index</span></a>
              <button type="button" class="button button--small button--quiet" id="sign-out">Sign out</button>
            </div>
          </div>
        </section>
      </div>
    </div>`;

  const el = <T extends HTMLElement>(id: string): T => root.querySelector<T>(`#${id}`)!;
  const minutes = (items: number): string => `about ${Math.max(1, Math.ceil(items / 2))} min`; // half a minute an item, a rough guide

  // ---------- Today (the sign): what is due and how far the next test is ----------
  function paintToday(): void {
    const total = (due.questions ?? 0) + due.words + due.drills;
    const loaded = due.questions !== null || due.failed;
    const dueFigure = !loaded
      ? `<div class="figure">${flaps('––')}<small>checking what is due…</small></div>`
      : due.failed && !total
        ? `<div class="figure">${flaps('?')}<small>could not check what is due</small></div>`
        : `<div class="figure">${flaps(total)}<small>${total ? 'to review today' : course.overall().answered ? 'due today. All caught up.' : 'to review yet. Reviews begin after your first answers.'}</small></div>`;
    const exam = nextTest
      ? `<div class="figure home-exam">
          ${flaps(daysToTest)}
          <small>${daysToTest === 0 ? `Test ${nextTest.test} is today` : `${daysToTest === 1 ? 'day' : 'days'} to Test ${nextTest.test}, ${fmtDate(nextTest.date)}`}</small>
          ${!recall ? '' : recall.seen
            ? `<div class="home-recall"><div class="gauge" role="img" aria-label="Predicted recall on test day: ${recall.pct}%"><i style="--v:${recall.pct}%"></i></div><small>Predicted recall on test day: ${recall.pct}%</small></div>`
            : '<div class="home-recall"><small>No forecast yet. Answer questions from this test and a recall forecast appears here.</small></div>'}
        </div>`
      : '';
    el('today').innerHTML = `
      <div class="home-hello"><p class="sign-where">${escapeHtml(longDate)}</p><h1>${escapeHtml(greeting(user))}</h1></div>
      <div class="home-figures">${dueFigure}${exam}</div>`;
  }

  // ---------- Start studying: every row begins a session straight away ----------
  function paintStart(): void {
    const cont = course.continueTarget();
    const { wrong } = course.overall();
    const q = due.questions ?? 0;
    const reviewable = q + due.words;
    const row = (href: string, lead: string, tone: string, title: string, detail: string, meta: string): string =>
      `<a class="board-row" href="${escapeHtml(href)}"><span class="board-lead${tone ? ` board-lead--${tone}` : ''}">${lead}</span><span class="board-main">${title}<small>${detail}</small></span><span class="board-meta">${meta}</span>${iconArrowRight}</a>`;
    const rows: string[] = [];
    if (reviewable) {
      rows.push(row('#/review', iconBolt, 'amber', 'Review everything due', [q ? plural(q, 'question') : '', due.words ? plural(due.words, 'word') : ''].filter(Boolean).join(' and '), minutes(reviewable)));
      if (reviewable > 5) rows.push(row('#/review/5', '5', '', 'Quick five', 'The five you are closest to forgetting', minutes(5)));
      if (q && due.words) {
        rows.push(row('#/review/questions', iconList, '', 'Questions only', plural(q, 'question') + ' due', minutes(q)));
        rows.push(row('#/review/words', iconCards, '', 'Words only', plural(due.words, 'word') + ' due', minutes(due.words)));
      }
    } else if (due.questions !== null || due.failed) {
      rows.push(`<div class="board-row"><span class="board-lead board-lead--green">${iconCheck}</span><span class="board-main">${due.failed ? 'Could not check what is due' : course.overall().answered ? 'Nothing is due right now' : 'No reviews scheduled yet'}<small>${due.failed ? 'Open Review to try again.' : course.overall().answered ? 'Pick up the next chapter below, or come back tomorrow.' : 'Answer questions in a chapter and they come back here when it is time to review them. Start with the row below.'}</small></span></div>`);
    }
    if (due.drills) rows.push(row('#/transliteration', iconType, '', 'Drills due', plural(due.drills, 'drill') + ' in the foundations tools', ''));
    if (wrong) rows.push(row('#/mistakes', iconTarget, '', 'Mistakes to review', `${plural(wrong, 'question')} last answered wrong`, ''));
    rows.push(cont
      ? row(cont.href, iconBook, 'green', `Continue ${escapeHtml(cont.label)}`, escapeHtml(cont.detail), `${cont.pct}%`)
      : row('#/library', iconFolder, 'green', 'Open courses', 'Everything in your plan is started. Pick any chapter.', ''));
    el('start').innerHTML = `
      <div class="panel-head"><h2 id="start-title">Start studying</h2><span class="dim">Each row starts right away</span></div>
      <div class="board">${rows.join('')}</div>`;
  }

  // ---------- Overall progress ----------
  function paintProgress(): void {
    const o = course.overall();
    const accuracy = o.answered ? Math.round((o.correct / o.answered) * 100) : 0;
    el('progress').innerHTML = `
      <div class="panel-head"><h2>Overall</h2><span class="tag tag--signal game-only">${iconFlame}<span>${plural(streak, 'day')} streak</span></span></div>
      <div class="home-overall">
        <div class="dial" style="--v:${o.percent}" role="img" aria-label="${o.percent}% of questions answered"><div><strong>${o.percent}%</strong><small class="dim">answered</small></div></div>
        <dl>
          <div><dd>${o.answered.toLocaleString()}</dd><dt>answered</dt></div>
          <div><dd>${o.correct.toLocaleString()}</dd><dt>correct${o.answered ? ` (${accuracy}%)` : ''}</dt></div>
          <div><dd>${chapters.length}</dd><dt>chapters</dt></div>
        </dl>
      </div>`;
  }

  // ---------- This week ----------
  function paintWeek(): void {
    const max = Math.max(1, ...week.map((d) => d.n));
    const total = week.reduce((s, d) => s + d.n, 0);
    const active = week.filter((d) => d.n).length;
    el('week').innerHTML = `
      <div class="panel-head"><h2 id="week-title">This week</h2><a class="tag" href="#/stats">Progress</a></div>
      <div class="home-days" role="img" aria-label="Answers per day this week: ${week.map((d) => `${d.label} ${d.n}`).join(', ')}">
        ${week.map((d) => `<div class="home-day${d.today ? ' is-today' : ''}"><b>${d.n || ''}</b><i style="--h:${Math.max(d.n ? 8 : 3, Math.round((d.n / max) * 100))}%"></i><span>${d.label}</span></div>`).join('')}
      </div>
      <p class="dim"><strong>${total.toLocaleString()}</strong> answers on <strong>${active}</strong> of 7 days</p>`;
  }

  // ---------- To do ----------
  const todoRow = ({ attr, href, label, tag, due: by }: TodoItem, done = false): string => `
    <li class="home-task${done ? ' is-done' : ''}">
      <label><input type="checkbox" ${attr}${done ? ' checked' : ''} aria-label="Mark ${escapeHtml(label)} as ${done ? 'not ' : ''}complete" /></label>
      <a href="${escapeHtml(href)}"><span>${escapeHtml(label)}</span><small>${escapeHtml(tag)}, complete by ${fmtDate(by)}</small></a>
    </li>`;
  function paintTodo(): void {
    const { open, done } = course.todo();
    const card = el('todo');
    card.hidden = !open.length && !done.length;
    const list = (part: TodoItem[], isDone = false): string => `<ul class="home-tasks">${part.map((i) => todoRow(i, isDone)).join('')}</ul>`;
    card.innerHTML = `
      <div class="panel-head"><h2 id="todo-title">To do</h2><span class="tag">${open.length.toLocaleString()} open</span></div>
      ${list(open.slice(0, SHOWN_TODO))}
      ${open.length > SHOWN_TODO ? `<details class="home-more"${todoOpen ? ' open' : ''}><summary>Show ${open.length - SHOWN_TODO} more</summary>${list(open.slice(SHOWN_TODO))}</details>` : ''}
      ${done.length ? `<details class="home-more home-finished"${todoDoneOpen ? ' open' : ''}><summary>Completed readings (${done.length})</summary>${list(done, true)}</details>` : ''}`;
    card.querySelectorAll('details').forEach((d) => d.addEventListener('toggle', () => {
      if (d.classList.contains('home-finished')) todoDoneOpen = d.open; else todoOpen = d.open;
    }));
  }

  // ---------- Tests, grades, participation ----------
  function paintTests(): void {
    const upcoming = nextTest?.test;
    const bonus = course.participation.points;
    el('tests').innerHTML = `
      <div class="panel-head"><h2 id="tests-title">Tests and grades</h2><a class="tag" href="#/stats">Enter grades</a></div>
      <ol class="board">
        ${SCHEDULE.map((t) => {
          const grade = course.grades[t.test];
          const passed = t.date < today;
          return `<li class="board-row"><span class="board-lead${t.test === upcoming ? ' board-lead--amber' : ''}">${t.test}</span>
            <span class="board-main">Test ${t.test}<small>${fmtDate(t.date)}</small></span>
            ${grade != null ? `<span class="tag tag--good">${grade}%</span>` : t.test === upcoming ? '<span class="tag tag--signal">Up next</span>' : passed ? '<a class="tag tag--warn" href="#/stats">Add grade</a>' : '<span class="tag">Upcoming</span>'}
          </li>`;
        }).join('')}
      </ol>
      ${bonus != null ? `<p class="dim home-bonus">Participation bonus: <strong>${Number(bonus.toFixed(1))}</strong> of 10 points${course.participation.ratio ? ` (${escapeHtml(course.participation.ratio)})` : ''}</p>` : ''}`;
  }

  function paintAll(): void {
    paintToday(); paintStart(); paintProgress(); paintWeek(); paintTodo(); paintTests();
  }

  // ---------- Events ----------
  root.querySelector('#sign-out')!.addEventListener('click', () => { signOutUser().catch((err) => console.error(err)); });
  root.querySelector('#open-search')!.addEventListener('click', openSearch);
  el('todo').addEventListener('change', (e) => {
    const box = (e.target as HTMLElement).closest<HTMLInputElement>('input[type="checkbox"]');
    if (!box) return;
    if (box.dataset.done) {
      if (box.checked) course.playlistDone.add(box.dataset.done); else course.playlistDone.delete(box.dataset.done);
      course.persistPlaylistDone();
    } else {
      course.completed.add(Number(box.dataset.chapter));
      course.persistCompleted();
    }
    paintTodo(); paintProgress(); paintStart();
  });
  course.onProgress = () => { paintProgress(); paintStart(); paintTodo(); };

  paintAll();
  void import('./quiz'); // warm the chunk so the first click has no load wait

  // ---------- Study events: streak and the week chart ----------
  const stopEvents = watchStudyEvents((events) => {
    if (!root.isConnected) return;
    const stats = computeStats(events);
    streak = stats.totals.streak;
    const now = new Date();
    week = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - i));
      return { label: d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3), n: stats.byDay[dayKey(d.getTime())]?.n ?? 0, today: i === 6 };
    });
    paintWeek(); paintProgress();
  });
  onRouteEnd(stopEvents, signal);

  // ---------- Due counts and exam forecast ----------
  // Writes go to the nodes captured above, so a screen that has since been replaced is never touched.
  const at = endOfLocalDay();
  const questionsDue = loadSrsForChapters(user.uid, reviewChapters.map((c) => c.chapter), true)
    .then(async (items) => buildReviewQueue(items, await loadReviewChapters(items), at).length);
  void questionsDue.then(
    (n) => { due.questions = n; paintToday(); paintStart(); },
    () => { due.failed = true; paintToday(); paintStart(); },
  );
  void Promise.all([questionsDue.catch(() => 0), loadTermCards(user.uid), loadFoundationCards(user.uid), loadFlashcards()])
    .then(([, terms, drills]) => {
      const expired = new Set(FLASHCARDS.filter((t) => testsExpired(t.tests, at)).map((t) => termCardId(t.term, t.meaning)));
      const live = Object.fromEntries(Object.entries(terms).filter(([id]) => !expired.has(id)));
      const counts = dueCounts({ ...live, ...drills }, at);
      due.words = counts.terms;
      due.drills = counts.foundations;
      paintToday(); paintStart();
    })
    .catch(() => { due.failed ||= due.questions === null; paintToday(); paintStart(); });
  if (nextTest) {
    const perChapter = Object.fromEntries(chapters.map((c) => [c.chapter, totalQuestions(c)]));
    void loadSrsForChapters(user.uid, nextTest.quizChapters)
      .then((cards) => {
        const f = examForecast(cards, perChapter, nextTest.quizChapters, Date.parse(`${nextTest.date}T12:00:00`));
        recall = { pct: Math.round(f.recall * 100), seen: f.seen, total: f.total };
        paintToday();
      })
      .catch(() => {});
  }
}
