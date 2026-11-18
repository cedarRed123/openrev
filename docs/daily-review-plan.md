# Daily Review plan (v9)

Supersedes `~/.claude/plans/what-else-would-be-eventual-breeze.md` (v1) and the Codex proposal. Built from review rounds 0-8; evidence is in the round reports, not repeated here.

Line numbers are for commit `a62edea` (which adds chapter 7.1 and `drag-drop` sections) and are unchanged on `main` at `c5979e7` (whose only change to `app.ts` is `#/spot-case`; it also touches `playlist.ts` and the grammar files, which the plan does not cite). If HEAD has moved further, re-find each anchor by the quoted name before editing.

## Goal

Quiz questions already get FSRS cards when answered, but nothing serves a card back when it is due except retaking a whole chapter. Daily Review serves due quiz questions one at a time.

## Hard constraints

- Never remove or hide an already built feature. Everything here adds.
- Grading stays strict. `src/grading.ts` is not edited; the runner grades with `isCorrect` exactly as the quiz does, including Word Analysis answers (`Prefix (P) + root (R) + suffix (S) = meaning`).
- Always online. No offline work.

## Scope

In:
- Route `#/review` (all due questions) and `#/review/5` (first five).
- Quiz questions from every non-history chapter. This covers ordinary sections and `drag-drop` sections (chapter 7.1 labelling), because both get cards.
- A home card and a sidebar link.

Out, with reason:
- Word-bank terms and foundations drills. They keep their own screens and their numbers in the home due line. Terms need Learn's disambiguation and would pull `flashcards.json` onto home; drills have their own grading.
- History chapters (`HISTORY_QUIZ_IDS`). Home does not load them today. Review does not cover them.
- Table sections (`declension-table`, `pluralization-table`). They never get cards.
- Look-alike distractors in Learn (v1 step 3). Spelling distance prefers near-synonyms as wrong choices.
- Any change to how the chapter quiz times or rates answers.

## 1. Chapter set: `src/quizzes.ts`

Add one export, used by home and by the route so both see the same universe:

```ts
export const reviewChapters: ChapterQuiz[] = chapters.filter((c) => !HISTORY_QUIZ_IDS.has(c.chapter));
```

`src/views/menu.ts:125` derives `testChapterNumbers` from it (`reviewChapters.map((c) => c.chapter)`).

## 2. Queue builder: new `src/reviewQueue.ts`

Pure, runs under plain Node like `src/forecast.ts`. The builder imports only `State` from `ts-fsrs`, `itemCardId` and `retrievabilityAt` from `./scheduler.ts` (with the extension), and types via `import type`. The self-check in the same file may also import `isCorrect` from `./grading.ts` and `Rating` / `reviewCard`, as `forecast.ts:1-2` does. The file must not import `quizzes.ts`, `studyItems.ts`, any store, or any view.

```ts
export interface ReviewItem { id: string; chapter: ChapterQuiz; section: QuizSection; question: QuizQuestion; card: SrsCard }
export function endOfLocalDay(now = Date.now()): number   // new Date(now).setHours(23, 59, 59, 999)
export function buildReviewQueue(cards: SrsMap, chapters: ChapterQuiz[], at: number): ReviewItem[]
```

`buildReviewQueue` walks `chapters` → sections → questions and keeps a question when all hold:
- `section.mode` is `undefined` or `'drag-drop'`. An allowlist: the two table modes never get cards (`quiz.ts:782`, `:911` only log), and a mode added later stays out until the runner can show it.
- the question has no `tableAnswers` and has at least one entry in `answers`,
- `cards[itemCardId(chapter.chapter, section.id, question.number)]` exists, its `state` is not `State.New`, and its `due <= at`.

Walking the questions, not the stored ids, drops orphan and malformed ids for free. Do not reuse `buildItems`: it drops every `mode` section, figure sections and short prompts.

Sort ascending by `retrievabilityAt(card, at)`, then by `due`. Retrievability is a step function of whole days, so ties are common and the `due` tie-break matters.

**`at` is the end of the local day, everywhere**: the due filter, the sort, the home count and the home due line all take `at = endOfLocalDay()`, computed once per load. Reason: FSRS due times inherit the clock time of the last answer, so with `at = now` a card missed at 20:05 is invisible at 18:00 the next day, including the evening before a test. With a `now` sort and an end-of-day filter the same card would sort last (retrievability reads 1.000 under 24 h), so both must use `at`.

## 3. Fresh cards on entry: `src/srsStore.ts`

Shards load once per tab and stay in memory. A tab left open would show cards already reviewed on another device and overwrite the newer schedule. Two small changes, nothing else in the store moves.

`flushSrs()` returns `Promise<void>`. A flush still starts its save at once, exactly as today, and also joins it onto a module-level promise:

```ts
let saving: Promise<void> = Promise.resolve();

export function flushSrs(): Promise<void> {
  window.clearTimeout(timer);
  timer = undefined;
  const { uid, cards } = pending;
  if (!uid || !Object.keys(cards).length) return saving;
  pending = { uid: '', cards: {} };
  const save = saveSrsBatch(uid, cards).catch((error) => {
    /* the existing requeue body, unchanged */
  });
  saving = Promise.all([saving, save]).then(() => undefined);
  return saving;
}
```

Join the caught promise (`save`), never the bare `saveSrsBatch(...)`: the bare one would leave `saving` rejected for the rest of the tab after one failed save. `saving` therefore never rejects; a failed save shows up as requeued `pending` cards. Existing callers and listeners ignore the return value and behave as before.

New function, called only by the route:

```ts
export async function refreshSrsForChapters(uid: string, chapters: number[]): Promise<SrsMap> {
  await flushSrs();
  if (pending.uid === uid && Object.keys(pending.cards).length) throw new Error('Unsaved reviews');
  for (const chapter of chapters) shards.delete(`${uid}/${chapter}`);
  return loadSrsForChapters(uid, chapters, true);
}
```

Home keeps the memoised loader, so a home count on a stale tab can differ from the queue the route then builds, higher or lower (it can read 0 while questions are due). That is expected and the route's number is the right one.

Not solved here. The first and third are existing limits of the shared store; the second comes from `refreshSrsForChapters` waiting on `flushSrs()`:
- Two devices (or tabs) answering the same card while either has it loaded, including a Daily review session left open: the later answer is computed from the older card and wins.
- While a save is unacknowledged (connection down), `await flushSrs()` waits, so the route stays on the loading skeleton until the save lands: no error, no Retry. Accepted under "always online".
- A tab left open that answers in the chapter quiz or flashcards without opening Daily review first still schedules from its old copy.

## 4. Runner: new `src/views/review.ts`, route in `src/app.ts`

Routing: add `else if (hash === '#/review' || hash === '#/review/5')` before the menu fallthrough; it imports the view and calls `renderReview(content, user, hash === '#/review/5' ? 5 : undefined)`. Any other `#/review...` hash takes the existing fallthrough to home (with `Daily review` highlighted in the sidebar; accepted). Add `['#/review', 'Daily review', iconRegenerate]` to the `navigation` array after `My library`, and `iconRegenerate` to the import at `app.ts:6`. The existing `hash.startsWith(href)` rule marks the link active for both hashes.

Load: `at = endOfLocalDay()`, `cards = await refreshSrsForChapters(user.uid, reviewChapters.map((c) => c.chapter))`, `queue = buildReviewQueue(cards, reviewChapters, at)`, then `session = limit ? queue.slice(0, limit) : queue`. `cards` is a merged copy used only to build the queue; it never sees later answers. After the await, return if `!root.isConnected`. If the load throws, show "Could not load your due questions" with a Retry button that reruns the load; never show an empty queue for a failed load. If the queue is empty, show "No quiz questions due today" and a link home.

The session list is frozen: answers never add to or reorder it.

Each question shows, in order: `chapterLabel(chapter)`, section title, instructions, worked example, section figure, prompt, question image with its `alt`. Markup and CSS classes mirror `src/views/quiz.ts:374-402` (Check is `:402`; leave out the chat button at `:403`). Use the ordinary-section form of that markup for every question, `drag-drop` included: `<section class="quiz-section">` without `drag-section`, and no `.drag-side`, `.drag-bank` or `.drop-slot`. `.drag-section` hides `.check-btn` (`style.css:1015`) and turns the section and the card into two-column grids (`:905`, `:989`). The view's root element is `<div class="quiz-screen review-screen">` (`.quiz-screen` gets the quiz's 1000 px width, `style.css:4397`). Add two CSS rules: `.review-screen .section-figure img { max-height: 60vh; }`, the cap the quiz gives drag figures on wide screens (`style.css:923`), so a tall figure does not push the answer far down; and `.review-screen .choice-options { grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr)); }` (`.choice-options` is already a grid, `style.css:833`), so a 21-label bank does not run as one long column on tablet and desktop widths (on a phone it stays one column; accepted). It applies to every choice question: at 1280 px, sentence-length choices wrap in narrow columns; accepted. Export `sectionFigureHtml` (`quiz.ts:652`) and `shuffled` (`quiz.ts:587`) and reuse them. For a `drag-drop` section, replace `instructions` (they describe dragging) with the fixed line `Pick the label for this slot.` All text goes through `escapeHtml`. When a question is shown (the first and every later one), scroll the view's root `.review-screen` to the top of the screen (`scrollIntoView({ block: 'start' })`), so the section figure and instructions stay in view, then focus its input or first choice with `preventScroll`.

Answer control. First compute the choice list:

```ts
const choices = question.choices?.length
  ? question.choices
  : section.mode === 'drag-drop'
    ? [...new Set(section.questions.map((q) => q.answers[0] ?? ''))]   // the same bank the quiz builds at quiz.ts:372
    : [];
```

- `choices` not empty: radio buttons, `shuffled(choices)` on every presentation (the stored order puts the right answer first in most questions). Check is disabled until one is selected. A `drag-drop` slot is therefore answered by picking its label from the section's bank, the same recognition task as the quiz, graded by the same `isCorrect`.
- Otherwise: one text input with the attributes at `quiz.ts:401` except `value` (`autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Your answer"`), starting blank. Check and Enter do nothing while the input is empty or whitespace, so a stray Enter cannot record a miss. A learner who does not know types anything to see the answer; that counts as a miss.
- Enter is handled on the input's `keydown` with `preventDefault()`, as `quiz.ts:1205-1210`. Without it the same key press also activates the Next button that step 5 focuses, and the feedback is skipped (measured in Chrome). The handler returns on `event.repeat`, and Next's `keydown` calls `preventDefault()` on `event.repeat`, so a held Enter cannot run through questions. The end screen's buttons also call `preventDefault()` on a repeated Enter `keydown`.

On Check, once per question:
1. A synchronous `answered` flag is set first; a second Check or Enter returns.
2. `correct = isCorrect(value, question.answers)`.
3. `void answerCard(item.id, correct, { s: 'quiz', c: chapter.chapter, k: questionKey(section.id, question.number) })`. No `ms`, so a correct answer rates Good and a wrong one Again (`ratingOf`, `src/scheduler.ts:78-83`). Same `s`, `c`, `k` as the chapter quiz (`quiz.ts:1103`), so trouble spots and stats keep one history per question. No new `StudySource`.
4. Inputs lock. Toggle `is-correct` / `is-incorrect` on the `.question-card` as `quiz.ts:1089-1090` does. Feedback goes in `<div class="feedback">` (as `quiz.ts:405`), with `role="status"` added, as the foundations lab's feedback has (`foundations.ts:84`), so a screen reader hears the verdict when focus moves to Next. It is the quiz's built-in card: extract the `verdict`, `builtinAnswerBlock` and `builtinExplanationBlock` templates (`quiz.ts:1320-1338`) and their `<div class="feedback-builtin-card">` wrapper (`:1374-1378`) into an exported `builtinFeedbackHtml(correct, answers, explanation)` in `quiz.ts`; `feedbackHtml` (`:1310`) calls it, so what it renders does not change (whitespace inside the template may). The runner calls only `builtinFeedbackHtml`: no AI block, warning or book links, and no AI request.
5. Check stays where it is, disabled. Next is rendered with the question, right after Check, with `visibility: hidden`, and becomes visible on Check. It must hold its space from the start: wider than 480 px the typed answer row is one flex line (`.answer-input { flex: 1 }`, `style.css:820-822`), so a Next added only at Check time shrinks the input and slides Check left, and the second click of a double click lands on Next. Do not use `hidden` or `display: none`, which free the space. While hidden, Next is skipped by Tab and not exposed to screen readers. Focus moves to Next (a mouse double click leaves focus on `#study-content`; one Tab reaches Next; accepted). Next shows the following question. A second, separate Enter press therefore advances past the feedback; intended (`foundations.ts:107` does the same).

The runner never calls `saveAnswer` and never writes `progress/{chapter}`: chapter attempts, completion and the home progress numbers are untouched.

End screen: `Answered X · Correct Y · Left today Z`, where Z is `buildReviewQueue(await loadSrsForChapters(user.uid, reviewChapters.map((c) => c.chapter)), reviewChapters, endOfLocalDay()).length`. This is a second call to the memoised loader: it re-merges the shard maps `answerCard` mutated and costs no Firestore read. `at` is taken fresh so the number matches a reload after midnight. Answered cards are due at least 24 h after the answer, so they drop out unless the new due time falls on or before the day the end screen is shown (for example a miss shortly before midnight in a session that ends after it, or the 25-hour day in section 7); a reload counts those too. Buttons: `Done` (home) and, when Y < X, `Practice misses (X − Y)`.

Practice misses: each first-pass miss is shown once more, blank, in the same order. Each answer is logged with `logAnswer({ s: 'quiz', ok, c, k })` (as the quiz's re-check does, `quiz.ts:1100`) and never reaches `answerCard`, so the schedule and the first-pass score do not change. After the last practice question the end screen returns with the first-pass numbers and `Done` only. The end screen focuses its first button when shown. This pass exists because a missed card does not reliably come back the next day (see section 7).

## 5. Home: `src/views/menu.ts` and sidebar

Add a `Today` card above the existing Continue button (`menu.ts:232`). It is always rendered. Nothing existing moves, hides or changes, except the numbers inside the due line (below).

- Countdown, rendered at once: `today = dayKey(Date.now())` (local date), `test = SCHEDULE.find((t) => t.date >= today)`, `days = (Date.parse(test.date) - Date.parse(today)) / 86_400_000`. Text: `Med Terms Test N is today`, `Med Terms Test N in 1 day`, `Med Terms Test N in D days`; nothing after the last test. Do not use `nextTest()` here: it takes the UTC date and is off by one in the evening.
- Review part, filled in after the cards load (placeholder `Checking what is due…`): `at = endOfLocalDay()`, `items = await loadSrsForChapters(user.uid, testChapterNumbers, true)`, `n = buildReviewQueue(items, reviewChapters, at).length`.
  - `n > 0`: link `Review 1 question` / `Review n questions` to `#/review`; when `n > 5` also `Just 5` to `#/review/5`.
  - `n === 0`: `No quiz questions due today`.
  - load failed: `Could not check due questions` with a link to `#/review`, which retries.
- Write only to nodes captured at render, as the existing due line does (`menu.ts:948-951`).

Existing due line (`menu.ts:952-961`): the numbers become `questions = n`, and `terms` / `foundations` from `dueCounts({ ...terms, ...drills }, at)`; `total` is their sum. All three numbers now count to the end of the local day. The text format stays `T due today (…)`, and the line stays hidden when the total is 0, as today. If the strict chapter load fails, the line is still drawn from the word and drill loads with `questions = 0`: catch that load on its own (`.catch(() => 0)`), do not let it reject the `Promise.all`. Today a failed chapter shard contributes nothing and the line still shows (`srsStore.ts:66-70`); the word and drill counts must not start disappearing. Word and drill numbers stay raw stored-card counts (they can include orphans); fixing that would load `flashcards.json` on home.

Sidebar: add `overflow-y: auto` to `.study-sidebar` (`src/style.css:4378`), unconditionally. Measured at `a62edea`: the last link ends at 747 px with eleven links and 800 px with twelve. `main` already has twelve (`#/spot-case`, whose label wraps), ending at 820 px; Daily review makes thirteen, ending at 873 px. The fixed sidebar does not scroll, so a window shorter than that would lose the `Settings` link.

## 6. Checks

Self-check `_reviewQueueSelfCheck(chapters)` exported from `src/reviewQueue.ts`, called from `scripts/check-scheduler.mjs` with the real chapter JSON read by `readdirSync` + `readFileSync` (every `chapter*.json`; the history files pass the same asserts). It asserts:
- a `State.New` card, a card with `due > at`, an orphan id, a malformed id and a table-section question are all excluded;
- a card due at 20:05 today is included when the builder runs at 08:00 with `at = endOfLocalDay()`;
- order is lowest `retrievabilityAt(card, at)` first, earlier `due` first on ties. This is checked on a fixture anchored to `Date.now()` whose order at `at` differs from its order now, for example with `at` at the end of the day 20 days ahead: a card missed an hour ago sorts ahead of one passed twice starting 30 days ago. The fixture also holds two due cards with equal retrievability at `at` (two first-ever misses, at 08:00 and at 20:05 the previous day). Put the 20:05 card on a question that comes earlier in the walk than the 08:00 card's question, so a builder without the `due` tie-break (the sort is stable, so ties keep walk order) fails the assert;
- a Word Analysis question (answer containing ` = `), a figure-section question and a `drag-drop` question with due cards are included;
- every question with `choices` in the real data has a choice that passes `isCorrect` against its `answers`.

Gate, in order:
1. `pnpm exec tsc --noEmit`
2. `pnpm run build`
3. `node scripts/check-scheduler.mjs`, `node scripts/check-learn.mjs`, `node scripts/check-study-stats.mjs`
4. Browser walk-through. It needs `pnpm run dev:local` (Auth + Firestore emulators), which needs Java. This Mac has none: run this step on the Windows machine, or install a JDK first (ask). Do not deploy without it. Sign in locally. A wrong answer is due 24 h later and `dev:local` keeps no data between runs, so seed due cards from the DevTools console, then reload. Suggested snippet (not yet run; adjust if an import path differs):

   ```js
   const [{ saveSrsBatch }, { reviewCard, itemCardId }, { getStudyUser }, { reviewChapters }] = await Promise.all(
     ['/src/srsStore.ts', '/src/scheduler.ts', '/src/studyStore.ts', '/src/quizzes.ts'].map((m) => import(m)));
   const seed = {};
   for (const c of reviewChapters.filter((c) => [6.1, 7.1, 10].includes(c.chapter)))
     for (const s of c.sections) if (!s.mode || s.mode === 'drag-drop')
       for (const q of s.questions.slice(0, 2)) seed[itemCardId(c.chapter, s.id, q.number)] = reviewCard(undefined, 1, Date.now() - 86_400_000);
   await saveSrsBatch(getStudyUser(), seed);
   ```

   (`1` is `Rating.Again`; chapters 6.1, 7.1 and 10 give typed Word Analysis, figure, image, choice and drag-drop questions.) Read cards back after a reload with `(await import('/src/srsStore.ts')).loadSrsForChapters((await import('/src/studyStore.ts')).getStudyUser(), [10])`. Then walk through:
   - the home `Review n` equals `Answered X` after finishing `#/review` on a fresh load;
   - one first answer produces one answer event and one card update (writes are batched: events every 10 s, cards every 2 s per shard, so count objects, not requests);
   - a double click on Check records one answer and leaves that question's feedback on screen; two separate Enter presses, from the input or from a focused Check button, record one answer and then advance (the second press activates the focused Next; intended, the foundations lab does the same); Enter on an empty input records nothing, and the question still takes an answer afterwards; one Enter press never both checks and advances, from the input and from a focused Check button; a held Enter does not run through questions;
   - a Word Analysis answer passes only in the exact format; a slash or hyphen variant fails as in the quiz;
   - choice order differs between presentations; figure and image questions show their picture; a chapter 7.1 labelling question shows its figure and the section's labels as choices;
   - Practice misses logs events and changes no card, and ends on the end screen with `Done` only;
   - `#/review/5` stops after five; after waiting 3 s, the end screen's `Left today` matches the home card's `Review n` after a reload;
   - two tabs: in tab A finish `#/review/5` and wait 3 s; in tab B (not reloaded) open `#/review`: the five answered questions are not served;
   - with nothing unsaved (wait 5 s after the last answer), stop `dev:local` (this stops Vite too: do not reload, use a tab that has already shown `#/review` once), go home and click `Daily review`: error with Retry, not an empty queue;
   - the chapter quiz's attempts and the home progress numbers are unchanged after a review session;
   - the home due line still shows word and drill counts; the sidebar scrolls on a 760 px tall window and `Settings` is reachable;
   - phone width, night theme, keyboard only;
   - every existing home element and sidebar link is still present.
5. Deploy only from a checkout that contains all of the remote `main`: run `git fetch origin`, then `git log HEAD..origin/main` (must print nothing). Without the fetch the comparison uses the local copy of `origin/main`, which can be stale. `firebase deploy` uploads `dist/` as the last `pnpm run build` left it, plus `firestore.rules` and `firestore.indexes.json` (`firebase.json` has no predeploy build). Run `pnpm run build` again on this checkout right before `firebase deploy`. A stale checkout or a stale `dist/` rolls the live site back. If the fetch fails (on the Mac the shell has no GitHub credentials) or the checkout is behind, do not run `firebase deploy`; push the branch and open a PR instead (the Mac shell cannot push either: ask the user to run `gh auth login`, or push from the Windows machine). CI builds a PR but deploys only from `main` (`.github/workflows/ci-deploy.yml:50`), so the change goes live when the PR is merged. A branch deployed by hand must still be merged: the next push to `main` redeploys `main` alone and drops whatever is not in it.

## 7. Known behaviour, stated so nobody "fixes" it later

These describe the scheduler as it is. No code in this plan depends on them.

- A missed card is not guaranteed back the next day. FSRS sets the gap. It is never less than 24 h. It is 24 h when the card has never been answered right. When the card had earlier passes it can be longer, 48 h or more, depending on how many there were, how they were rated and how long ago. Practice misses covers the same session; the chapter quiz covers the rest.
- ts-fsrs counts elapsed days by UTC date when scheduling, and UTC midnight is 19:00 CDT (18:00 CST from 1 November). A card missed after that hour and passed in Review before that hour the next day counts as a same-day review, so its stability grows one step late. The direction is conservative (more reviews, not fewer). The reverse also happens: a card missed before that hour and passed after it the next day counts as two days, so its stability grows more than for an exact 24 h gap (how much depends on the card's history; the next interval can come out longer too).
- Correct answers in Review rate Good. The chapter quiz can rate the same answer Easy when it is fast. Not changed here.
- A card missed in Review and then answered right in its chapter quiz the same day leaves the queue for at least 2 days. Existing quiz behaviour.
- Due times are whole multiples of 24 h after the answer, so on the two days a year the clocks change a card can land one local day earlier or later than usual: a miss made between 00:00 and 01:00 on the 25-hour day that gets the 24 h gap is due again that same day and still counts in `Left today`.

## Decisions taken by default (say so to change)

1. Practice misses is included as an optional button, not an automatic re-ask, so `Just 5` stays five.
2. Empty typed answers are blocked, not counted as misses; there is no "Don't know" button.
3. The chapter quiz still times choice clicks, so fast correct choices rate Easy there (first interval 8 days instead of 3). One-line change at `quiz.ts:1013` if you want Good instead.
4. Chapter 7.1 labelling questions are reviewed as pick-from-the-bank choices, not by dragging.
5. The word and drill numbers in the home due line now count to the end of the local day, but Learn (`learn.ts:105-109`) and the foundations lab (`foundations.ts:45`) still treat a card as due only from its due time, so a word counted in the morning may not be served there until later that day.
