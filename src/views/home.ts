/**
 * Home (#/): one sheet that answers "what should I study now?" with a single sentence and a single
 * button, then the other ways in as quiet rows. Under it: the road to the next test (one tick per
 * chapter that test covers), this week, and the to-do list, tests and account links folded away.
 * A learner who has answered nothing gets the first chapter as the button and three lines on how
 * the loop works.
 * What is due comes only from the FSRS cards (reviewQueue / forecast); streaks and the week
 * are derived from the stored study events, so they can never be counted twice.
 */
import type { User } from 'firebase/auth';
import { openSearch } from '../app';
import { signOutUser } from '../auth';
import { escapeHtml } from '../dom';
import { dueCounts, examForecast } from '../forecast';
import { iconArrowRight, iconFlame } from '../icons';
import { chapters, loadReviewChapters, reviewChapters, totalQuestions } from '../quizzes';
import { buildReviewQueue, endOfLocalDay } from '../reviewQueue';
import { loadFoundationCards, loadSrsForChapters, loadTermCards } from '../srsStore';
import { termCardId } from '../scheduler';
import { onRouteEnd, routeSignal } from '../routeScope';
import { watchStudyEvents } from '../studyStore';
import { computeStats, dayKey } from '../studyStats';
import { FLASHCARDS, loadFlashcards } from '../book/terms';
import { SCHEDULE, testsExpired } from '../data/schedule';
import { formatTestDate as fmtDate, loadCourseState, type TodoItem } from './homeData';
import './home.css';

const plural = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString()} ${n === 1 ? one : many}`;
const SHOWN_TODO = 3;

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
  let testsOpen = false;

  root.innerHTML = `
    <div class="view home">
      <section class="panel home-today" id="today" aria-label="Today"></section>
      <div class="grid grid--stretch">
        <section class="panel col-7 home-route" id="route" aria-labelledby="route-title"></section>
        <section class="panel col-5 home-week" id="week" aria-labelledby="week-title"></section>
      </div>
      <section class="panel" id="todo" aria-labelledby="todo-title"></section>
      <section class="panel" id="tests"></section>
      <nav class="home-foot" aria-label="More places">
        <a href="#/read-book">Read the book</a>
        <a href="#/wordbank">Flashcards</a>
        <button type="button" id="open-search">Search <span class="keycap">/</span></button>
        <a href="#/book-index">Book index</a>
        <a href="#/app-settings">Settings</a>
        <a href="#/settings">AI settings</a>
        <span class="home-who">Signed in as <strong>${escapeHtml(user.displayName ?? user.email ?? 'you')}</strong></span>
        <button type="button" id="sign-out">Sign out</button>
      </nav>
    </div>`;

  const el = <T extends HTMLElement>(id: string): T => root.querySelector<T>(`#${id}`)!;
  const minutes = (items: number): string => `about ${Math.max(1, Math.ceil(items / 2))} min`; // half a minute an item, a rough guide
  const also = (href: string, title: string, detail: string): string =>
    `<a href="${escapeHtml(href)}"><strong>${title}</strong><small>${detail}</small>${iconArrowRight}</a>`;

  // ---------- Today: one sentence, one button, then the other ways in ----------
  function paintToday(): void {
    const cont = course.continueTarget();
    const { wrong, answered } = course.overall();
    const q = due.questions ?? 0;
    const reviewable = q + due.words;
    const loaded = due.questions !== null || due.failed;
    const dueWords = [q ? plural(q, 'question') : '', due.words ? plural(due.words, 'word') : ''].filter(Boolean).join(' and ');
    const continueRow = cont ? also(cont.href, `Continue ${escapeHtml(cont.label)}`, `${escapeHtml(cont.detail)}${cont.pct ? `, ${cont.pct}%` : ''}`) : also('#/library', 'Open courses', 'Pick any chapter');
    const continueLead = cont
      ? `<a class="button button--go button--large" href="${escapeHtml(cont.href)}">${answered ? 'Continue' : 'Start'} ${escapeHtml(cont.label.split(':')[0]!)}</a><small>${escapeHtml(cont.label.split(':').slice(1).join(':').trim() || cont.detail)}</small>`
      : '<a class="button button--go button--large" href="#/library">Open courses</a>';

    let title: string;
    let lead: string;
    const rows: string[] = [];
    let extra = '';
    if (!loaded) {
      title = 'Checking what is due';
      lead = '<span class="ghost home-ghost" aria-hidden="true"></span>';
    } else if (reviewable) {
      title = `${dueWords} ${reviewable === 1 ? 'is' : 'are'} ready to review`;
      lead = `<a class="button button--go button--large" href="#/review">Start review</a><small>${minutes(reviewable).replace(/^a/, "A")}. Stop any time; what you finish is kept.</small>`;
      if (reviewable > 5) rows.push(also('#/review/5', 'Quick five', `The five you are closest to forgetting, ${minutes(5)}`));
      if (q && due.words) {
        rows.push(also('#/review/questions', 'Questions only', `${plural(q, 'question')}, ${minutes(q)}`));
        rows.push(also('#/review/words', 'Words only', `${plural(due.words, 'word')}, ${minutes(due.words)}`));
      }
      rows.push(continueRow);
    } else if (due.failed) {
      title = 'Could not check what is due';
      lead = '<a class="button button--go button--large" href="#/review">Open Review</a><small>Review tries again and says what it finds.</small>';
      rows.push(continueRow);
    } else if (answered) {
      title = 'You are caught up for today';
      lead = continueLead;
    } else {
      title = 'Start with your first chapter';
      lead = continueLead;
      extra = `
        <ol class="home-how">
          <li><strong>Answer questions in a chapter.</strong> Each answer is checked at once, with the reason.</li>
          <li><strong>Come back to Review.</strong> What you answered returns here just before you would forget it.</li>
          <li><strong>Watch Progress.</strong> It shows what has stuck and what the next test needs.</li>
        </ol>`;
    }
    if (loaded && due.drills) rows.push(also('#/transliteration', 'Drills due', `${plural(due.drills, 'drill')} in the foundations tools`));
    if (loaded && wrong) rows.push(also('#/mistakes', 'Mistakes to review', `${plural(wrong, 'question')} last answered wrong`));

    el('today').innerHTML = `
      <p class="home-date">${escapeHtml(longDate)}. ${escapeHtml(greeting(user))}.</p>
      <h1 aria-live="polite">${title}</h1>
      <div class="lead">${lead}</div>
      ${extra}
      ${rows.length ? `<div class="also">${rows.join('')}</div>` : ''}`;
  }

  // ---------- The road to the next test: one tick per chapter it covers ----------
  function paintRoute(): void {
    const card = el('route');
    if (!nextTest) {
      const o = course.overall();
      card.innerHTML = `<h2 id="route-title">The course</h2><p class="dim">No test is scheduled. ${o.answered.toLocaleString()} of ${o.total.toLocaleString()} questions answered.</p>`;
      return;
    }
    const stops = nextTest.quizChapters.flatMap((num) => {
      const chapter = chapters.find((c) => c.chapter === num);
      if (!chapter) return [];
      const total = totalQuestions(chapter);
      const done = course.completed.has(num) ? total : course.summaries[num]?.answeredCount ?? 0;
      return [{ num, state: done >= total && total ? 'good' : done ? 'part' : '' }];
    });
    const finished = stops.filter((s) => s.state === 'good').length;
    const started = stops.filter((s) => s.state === 'part').length;
    const when = daysToTest === 0 ? 'today' : daysToTest === 1 ? 'tomorrow' : `in ${daysToTest} days`;
    const forecast = !recall ? ''
      : recall.seen
        ? `<div class="home-recall"><div class="gauge" role="img" aria-label="Predicted recall on test day: ${recall.pct}%"><i style="--v:${recall.pct}%"></i></div><small>Predicted recall on test day: <strong>${recall.pct}%</strong>, from the ${recall.seen.toLocaleString()} of ${recall.total.toLocaleString()} questions you have answered.</small></div>`
        : '<p class="dim">No recall forecast yet. It appears once you answer questions from this test.</p>';
    card.innerHTML = `
      <div class="ends"><h2 id="route-title">Test ${nextTest.test} is ${when}</h2><span class="dim">${fmtDate(nextTest.date)}</span></div>
      <div class="tally tally--big" role="img" aria-label="${finished} of ${stops.length} chapters finished, ${started} started">${stops.map((s) => `<i${s.state ? ` class="is-${s.state}"` : ''}></i>`).join('')}</div>
      <p><strong>${finished}</strong> of ${stops.length} chapters finished${started ? `, ${started} started` : ''}. <a href="#/library">See the chapters</a></p>
      ${forecast}`;
  }

  // ---------- This week ----------
  function paintWeek(): void {
    const max = Math.max(1, ...week.map((d) => d.n));
    const total = week.reduce((s, d) => s + d.n, 0);
    const active = week.filter((d) => d.n).length;
    const o = course.overall();
    const accuracy = o.answered ? Math.round((o.correct / o.answered) * 100) : 0;
    el('week').innerHTML = `
      <div class="ends"><h2 id="week-title">This week</h2>${streak ? `<span class="tag game-only">${iconFlame}<span>${plural(streak, 'day')} in a row</span></span>` : ''}</div>
      <div class="home-days" role="img" aria-label="Answers per day this week: ${week.map((d) => `${d.label} ${d.n}`).join(', ')}">
        ${week.map((d) => `<div class="home-day${d.today ? ' is-today' : ''}"><b>${d.n || ''}</b><i style="--h:${Math.max(d.n ? 8 : 3, Math.round((d.n / max) * 100))}%"></i><span>${d.label}</span></div>`).join('')}
      </div>
      <p class="dim"><strong>${total.toLocaleString()}</strong> answers on <strong>${active}</strong> of 7 days. Overall <strong>${o.answered.toLocaleString()}</strong> of ${o.total.toLocaleString()} questions answered${o.answered ? `, ${accuracy}% correct` : ''}. <a href="#/stats">Progress</a></p>`;
  }

  // ---------- To do: what the next test needs first, the rest folded ----------
  const todoRow = ({ attr, href, label, tag, due: by }: TodoItem, done = false): string => `
    <li class="home-task${done ? ' is-done' : ''}">
      <label><input type="checkbox" ${attr}${done ? ' checked' : ''} aria-label="Mark ${escapeHtml(label)} as ${done ? 'not ' : ''}complete" /></label>
      <a href="${escapeHtml(href)}"><span>${escapeHtml(label)}</span><small>${escapeHtml(tag)}, ${!done && by < today ? `<strong class="home-late">overdue</strong>, was due ${fmtDate(by)}` : `complete by ${fmtDate(by)}`}</small></a>
    </li>`;
  function paintTodo(): void {
    const { open, done } = course.todo();
    const card = el('todo');
    card.hidden = !open.length && !done.length;
    // The next test's items lead; anything older follows in date order.
    const mine = nextTest ? `Test ${nextTest.test}` : '';
    const ordered = [...open.filter((i) => i.tag === mine), ...open.filter((i) => i.tag !== mine)];
    const list = (part: TodoItem[], isDone = false): string => `<ul class="home-tasks">${part.map((i) => todoRow(i, isDone)).join('')}</ul>`;
    card.innerHTML = `
      <div class="ends"><h2 id="todo-title">To do</h2><span class="dim">${open.length.toLocaleString()} open</span></div>
      ${list(ordered.slice(0, SHOWN_TODO))}
      ${ordered.length > SHOWN_TODO ? `<details class="home-more"${todoOpen ? ' open' : ''}><summary>Show ${ordered.length - SHOWN_TODO} more</summary>${list(ordered.slice(SHOWN_TODO))}</details>` : ''}
      ${done.length ? `<details class="home-more home-finished"${todoDoneOpen ? ' open' : ''}><summary>Completed readings (${done.length})</summary>${list(done, true)}</details>` : ''}`;
    card.querySelectorAll('details').forEach((d) => d.addEventListener('toggle', () => {
      if (d.classList.contains('home-finished')) todoDoneOpen = d.open; else todoOpen = d.open;
    }));
  }

  // ---------- Tests, grades, participation: folded, one line when closed ----------
  function paintTests(): void {
    const upcoming = nextTest?.test;
    const bonus = course.participation.points;
    const entered = SCHEDULE.filter((t) => course.grades[t.test] != null).length;
    const missing = SCHEDULE.filter((t) => t.date < today && course.grades[t.test] == null).length;
    el('tests').innerHTML = `
      <details class="fold"${testsOpen ? ' open' : ''}>
        <summary><h2 id="tests-title">Tests and grades</h2><span class="dim">${entered} of ${SCHEDULE.length} grades entered${missing ? `, ${missing} to add` : ''}</span></summary>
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
        ${bonus != null ? `<p class="dim home-bonus">Participation bonus: <strong>${Number(bonus.toFixed(1))}</strong> of 10 points${course.participation.ratio ? ` (${escapeHtml(course.participation.ratio)})` : ''}</p>` : ''}
        <p class="home-bonus"><a href="#/stats">Enter grades in Progress</a></p>
      </details>`;
    el('tests').querySelector('details')!.addEventListener('toggle', (e) => { testsOpen = (e.target as HTMLDetailsElement).open; });
  }

  function paintAll(): void {
    paintToday(); paintRoute(); paintWeek(); paintTodo(); paintTests();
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
    paintTodo(); paintRoute(); paintWeek(); paintToday();
  });
  course.onProgress = () => { paintToday(); paintRoute(); paintWeek(); paintTodo(); };

  paintAll();
  void import('./quiz'); // warm the chunk so the first click has no load wait

  // ---------- Study events: streak and the week ----------
  const stopEvents = watchStudyEvents((events) => {
    if (!root.isConnected) return;
    const stats = computeStats(events);
    streak = stats.totals.streak;
    const now = new Date();
    week = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - i));
      return { label: d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3), n: stats.byDay[dayKey(d.getTime())]?.n ?? 0, today: i === 6 };
    });
    paintWeek();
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
        paintRoute();
      })
      .catch(() => {});
  }
}
