/**
 * Home (#/): a bento of separate slabs. Today's review is the hero; progress, the next chapter,
 * the week, mistakes, shortcuts, the to-do list, test dates and account actions sit around it.
 * What is due comes only from the FSRS cards (reviewQueue / forecast); streaks and the week chart
 * are derived from the stored study events, so they can never be counted twice.
 */
import type { User } from 'firebase/auth';
import { openSearch } from '../app';
import { signOutUser } from '../auth';
import { escapeHtml } from '../dom';
import { dueCounts, examForecast } from '../forecast';
import { iconArrowRight, iconBook, iconBolt, iconCards, iconClock, iconFlame, iconFolder, iconGear, iconList, iconSearch, iconSliders, iconTarget } from '../icons';
import { chapters, loadReviewChapters, reviewChapters, totalQuestions } from '../quizzes';
import { buildReviewQueue, endOfLocalDay } from '../reviewQueue';
import { loadFoundationCards, loadSrsForChapters, loadTermCards } from '../srsStore';
import { termCardId } from '../scheduler';
import { onRouteEnd, routeSignal } from '../routeScope';
import { watchStudyEvents } from '../studyStore';
import { computeStats, dayKey } from '../studyStats';
import { FLASHCARDS, loadFlashcards } from '../book/terms';
import { SCHEDULE, testsExpired } from '../data/schedule';
import { countTo, formatTestDate as fmtDate, loadCourseState, type TodoItem } from './homeData';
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
    <div class="page home">
      <div class="bento">
        <section class="card card--deep span-8 today" id="today" aria-labelledby="today-title"></section>
        <section class="card span-4 progress-card" id="progress" aria-label="Overall progress"></section>
        <section class="card span-5 continue-card" id="continue" aria-labelledby="continue-title"></section>
        <section class="card span-4 week-card" id="week" aria-labelledby="week-title"></section>
        <a class="card span-3 mistakes-card" id="mistakes" href="#/mistakes"></a>
        <a class="card tile span-3" href="#/library"><span class="row-icon">${iconFolder}</span><span><strong>Courses</strong><small>Folders, chapters, tools</small></span></a>
        <a class="card tile span-3" href="#/wordbank"><span class="row-icon">${iconCards}</span><span><strong>Flashcards</strong><small>Word bank and games</small></span></a>
        <a class="card tile span-3" href="#/read-book"><span class="row-icon">${iconBook}</span><span><strong>Read book</strong><small>Scanned pages, read aloud</small></span></a>
        <button type="button" class="card tile span-3" id="open-search"><span class="row-icon">${iconSearch}</span><span><strong>Search</strong><small>Chapters, terms, pages <span class="kbd">/</span></small></span></button>
        <section class="card span-7 todo-card" id="todo" aria-labelledby="todo-title"></section>
        <section class="card span-5 tests-card" id="tests" aria-labelledby="tests-title"></section>
        <section class="card card--tight span-12 account" aria-label="Account">
          <div class="split">
            <p class="muted">Signed in as <strong>${escapeHtml(user.displayName ?? user.email ?? 'you')}</strong></p>
            <div class="cluster">
              <a class="btn btn--sm" href="#/app-settings">${iconSliders}<span>Settings</span></a>
              <a class="btn btn--sm" href="#/settings">${iconGear}<span>AI settings</span></a>
              <a class="btn btn--sm" href="#/book-index">${iconList}<span>Book index</span></a>
              <button type="button" class="btn btn--sm btn--ghost" id="sign-out">Sign out</button>
            </div>
          </div>
        </section>
      </div>
    </div>`;

  const el = <T extends HTMLElement>(id: string): T => root.querySelector<T>(`#${id}`)!;

  // ---------- Today (hero) ----------
  function paintToday(): void {
    const cont = course.continueTarget();
    const total = (due.questions ?? 0) + due.words + due.drills;
    const loaded = due.questions !== null || due.failed;
    let body: string;
    if (!loaded) {
      body = `<div class="today-count"><span class="num" aria-hidden="true">–</span><span class="today-unit">checking what is due…</span></div>`;
    } else if (due.failed && !total) {
      body = `<div class="today-count"><p class="today-caught">Could not check what is due</p></div><div class="cluster"><a class="btn btn--lime btn--lg" href="#/review">Try the review page</a></div>`;
    } else if (total === 0) {
      body = `
        <div class="today-count"><p class="today-caught">All caught up</p><p class="today-unit">Nothing is due today. Nice work.</p></div>
        <div class="cluster">${cont
          ? `<a class="btn btn--lime btn--lg" href="${escapeHtml(cont.href)}"><span>Study next: ${escapeHtml(cont.label)}</span>${iconArrowRight}</a>`
          : `<a class="btn btn--lime btn--lg" href="#/library"><span>Browse courses</span>${iconArrowRight}</a>`}</div>`;
    } else {
      const reviewable = (due.questions ?? 0) + due.words;
      body = `
        <div class="today-count"><span class="num" id="due-num" data-count="${total}">0</span><span class="today-unit">to review today</span></div>
        <div class="cluster today-split">
          ${due.questions ? `<span class="chip chip--lime">${plural(due.questions, 'question')}</span>` : ''}
          ${due.words ? `<a class="chip chip--lime" href="#/wordbank">${plural(due.words, 'word')}</a>` : ''}
          ${due.drills ? `<span class="chip chip--lime">${plural(due.drills, 'drill')}</span>` : ''}
        </div>
        <div class="cluster today-actions">
          ${reviewable ? `<a class="btn btn--lime btn--lg" href="#/review">${iconBolt}<span>Start review</span></a>` : ''}
          ${reviewable > 5 ? `<span class="muted">or a short session</span>${[5, 15, 30].filter((n) => n < reviewable).map((n) => `<a class="chip session-chip" href="#/review/${n}" aria-label="Review ${n} items">${n}</a>`).join('')}` : ''}
        </div>`;
    }
    const exam = nextTest
      ? `<div class="today-exam">
          <p>${iconClock}<span><strong>Test ${nextTest.test}</strong> ${daysToTest === 0 ? 'is today' : `in ${plural(daysToTest, 'day')}`} <span class="muted">· ${fmtDate(nextTest.date)}</span></span></p>
          ${recall ? `<div class="today-ready"><div class="meter" role="img" aria-label="Predicted recall on test day: ${recall.pct}%"><i style="--v:${recall.pct}%"></i></div><small>Predicted recall on test day ${recall.pct}%${recall.seen ? '' : ' · answer questions to build this up'}</small></div>` : ''}
        </div>`
      : '';
    el('today').innerHTML = `
      <span class="cell cell-a" aria-hidden="true"></span><span class="cell cell-b" aria-hidden="true"></span><span class="cell cell-c" aria-hidden="true"></span>
      <div class="today-body">
        <p class="eyebrow" id="today-title">Study plan · ${escapeHtml(longDate)}</p>
        <p class="today-hello">${escapeHtml(greeting(user))}</p>
        ${body}
        ${exam}
      </div>`;
    const num = root.querySelector<HTMLElement>('#due-num');
    if (num) countTo(num, Number(num.dataset.count));
  }

  // ---------- Progress ring ----------
  function paintProgress(): void {
    const o = course.overall();
    const accuracy = o.answered ? Math.round((o.correct / o.answered) * 100) : 0;
    const card = el('progress');
    card.innerHTML = `
      <p class="eyebrow">Overall</p>
      <div class="progress-body">
        <div class="ring" style="--v:${o.percent};--size:200px;--band:20px" role="img" aria-label="${o.percent}% of questions answered"><div><span class="num num" data-count="${o.percent}">0</span><small class="muted">percent</small></div></div>
        <dl class="progress-stats">
          <div><dd class="num num--sm" data-count="${o.answered}">0</dd><dt>answered</dt></div>
          <div><dd class="num num--sm" data-count="${o.correct}">0</dd><dt>correct${o.answered ? ` · ${accuracy}%` : ''}</dt></div>
          <div><dd class="num num--sm" data-count="${chapters.length}">0</dd><dt>chapters</dt></div>
        </dl>
      </div>
      <p class="chip chip--lime game-only streak">${iconFlame}<span>${plural(streak, 'day')} streak</span></p>`;
    card.querySelectorAll<HTMLElement>('[data-count]').forEach((n) => countTo(n, Number(n.dataset.count)));
  }

  // ---------- Continue ----------
  function paintContinue(): void {
    const cont = course.continueTarget();
    el('continue').innerHTML = cont
      ? `<p class="eyebrow" id="continue-title">Continue</p>
         <h2 class="continue-title">${escapeHtml(cont.label)}</h2>
         <p class="muted">${escapeHtml(cont.detail)}</p>
         <div class="meter" role="img" aria-label="${cont.pct}% answered"><i style="--v:${cont.pct}%"></i></div>
         <a class="btn btn--primary btn--lg" id="continue-cta" href="${escapeHtml(cont.href)}"><span>Continue</span>${iconArrowRight}</a>`
      : `<p class="eyebrow" id="continue-title">Continue</p>
         <h2 class="continue-title">Everything in your plan is started</h2>
         <p class="muted">Pick any chapter from your courses to keep going.</p>
         <a class="btn btn--primary btn--lg" href="#/library"><span>Open courses</span>${iconArrowRight}</a>`;
  }

  // ---------- This week ----------
  function paintWeek(): void {
    const max = Math.max(1, ...week.map((d) => d.n));
    const total = week.reduce((s, d) => s + d.n, 0);
    const active = week.filter((d) => d.n).length;
    el('week').innerHTML = `
      <div class="card-title"><h2 id="week-title">This week</h2><a class="chip" href="#/stats">Progress</a></div>
      <div class="week-bars" role="img" aria-label="Answers per day this week: ${week.map((d) => `${d.label} ${d.n}`).join(', ')}">
        ${week.map((d) => `<div class="week-day${d.today ? ' is-today' : ''}"><span class="week-n">${d.n || ''}</span><i style="--h:${Math.max(d.n ? 8 : 3, Math.round((d.n / max) * 100))}%"></i><span>${d.label}</span></div>`).join('')}
      </div>
      <p class="muted"><strong>${total.toLocaleString()}</strong> answers on <strong>${active}</strong> of 7 days</p>`;
  }

  // ---------- Mistakes ----------
  function paintMistakes(): void {
    const { wrong } = course.overall();
    el('mistakes').innerHTML = `
      <p class="eyebrow">${iconTarget}<span>Mistakes to review</span></p>
      <span class="num num--md${wrong ? ' is-hot' : ''}">${wrong.toLocaleString()}</span>
      <p class="muted">${wrong ? `${wrong === 1 ? 'question' : 'questions'} last answered wrong` : 'Nothing to fix. Keep going.'}</p>
      <span class="mistakes-go">${wrong ? 'Fix them' : 'Open'}${iconArrowRight}</span>`;
  }

  // ---------- To do ----------
  const todoRow = ({ attr, href, label, tag, due: by }: TodoItem, done = false): string => `
    <li class="todo-row${done ? ' is-done' : ''}">
      <label class="todo-check"><input type="checkbox" ${attr}${done ? ' checked' : ''} aria-label="Mark ${escapeHtml(label)} as ${done ? 'not ' : ''}complete" /></label>
      <a class="todo-link" href="${escapeHtml(href)}"><span class="todo-label">${escapeHtml(label)}</span><small>${escapeHtml(tag)} · complete by ${fmtDate(by)}</small></a>
    </li>`;
  function paintTodo(): void {
    const { open, done } = course.todo();
    const card = el('todo');
    card.hidden = !open.length && !done.length;
    const list = (part: TodoItem[], isDone = false): string => `<ul class="todo-list">${part.map((i) => todoRow(i, isDone)).join('')}</ul>`;
    card.innerHTML = `
      <div class="card-title"><h2 id="todo-title">To do</h2><span class="chip">${open.length.toLocaleString()} open</span></div>
      ${list(open.slice(0, SHOWN_TODO))}
      ${open.length > SHOWN_TODO ? `<details class="todo-more"${todoOpen ? ' open' : ''}><summary>Show ${open.length - SHOWN_TODO} more</summary>${list(open.slice(SHOWN_TODO))}</details>` : ''}
      ${done.length ? `<details class="todo-more todo-finished"${todoDoneOpen ? ' open' : ''}><summary>Completed readings (${done.length})</summary>${list(done, true)}</details>` : ''}`;
    card.querySelectorAll('details').forEach((d) => d.addEventListener('toggle', () => {
      if (d.classList.contains('todo-finished')) todoDoneOpen = d.open; else todoOpen = d.open;
    }));
  }

  // ---------- Tests, grades, participation ----------
  function paintTests(): void {
    const upcoming = nextTest?.test;
    const bonus = course.participation.points;
    el('tests').innerHTML = `
      <div class="card-title"><h2 id="tests-title">Tests and grades</h2><a class="chip" href="#/stats">Enter grades</a></div>
      <ol class="rows tests-list">
        ${SCHEDULE.map((t) => {
          const grade = course.grades[t.test];
          const passed = t.date < today;
          return `<li class="row${t.test === upcoming ? ' is-next' : ''}">
            <span class="row-icon test-n">${t.test}</span>
            <span class="row-main">Test ${t.test}<small>${fmtDate(t.date)}</small></span>
            ${grade != null ? `<span class="chip chip--good">${grade}%</span>` : t.test === upcoming ? '<span class="chip chip--lime">Up next</span>' : passed ? '<a class="chip chip--warn" href="#/stats">Add grade</a>' : '<span class="chip">Upcoming</span>'}
          </li>`;
        }).join('')}
      </ol>
      ${bonus != null ? `<p class="muted tests-bonus">Participation bonus: <strong>${Number(bonus.toFixed(1))}</strong> of 10 points${course.participation.ratio ? ` (${escapeHtml(course.participation.ratio)})` : ''}</p>` : ''}`;
  }

  function paintAll(): void {
    paintToday(); paintProgress(); paintContinue(); paintWeek(); paintMistakes(); paintTodo(); paintTests();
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
    paintTodo(); paintProgress(); paintContinue();
  });
  course.onProgress = () => { paintProgress(); paintContinue(); paintMistakes(); paintTodo(); };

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
    (n) => { due.questions = n; paintToday(); },
    () => { due.failed = true; paintToday(); },
  );
  void Promise.all([questionsDue.catch(() => 0), loadTermCards(user.uid), loadFoundationCards(user.uid), loadFlashcards()])
    .then(([, terms, drills]) => {
      const expired = new Set(FLASHCARDS.filter((t) => testsExpired(t.tests, at)).map((t) => termCardId(t.term, t.meaning)));
      const live = Object.fromEntries(Object.entries(terms).filter(([id]) => !expired.has(id)));
      const counts = dueCounts({ ...live, ...drills }, at);
      due.words = counts.terms;
      due.drills = counts.foundations;
      paintToday();
    })
    .catch(() => { due.failed ||= due.questions === null; paintToday(); });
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
