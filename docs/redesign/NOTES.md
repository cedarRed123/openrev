# FREV redesign — working notes

Model identifier (quoted from the implementer's environment): **"claude-fable-5-2"**
("You are powered by the model claude-fable-5-2.")

> **Current state (2026-11-16):** the work now lives on branch `claude/priceless-poitras-48f24f` in worktree
> `/Users/noah/Dev/frev-quiz-app/.claude/worktrees/priceless-poitras-48f24f`. The interface was rebuilt twice
> since these notes began; the current one is described in `UI-V3.md`, and the summary for the owner is
> `HANDOFF.md`. The harness and fixture are in `output/redesign-evidence/harness/` (git-ignored). Sections
> below about the art direction, the session runner and the award ledger record earlier plans, not what shipped.

Originally: branch `claude/frev-platform-redesign-23003b`, worktree
`/Users/noah/Dev/frev-quiz-app/.claude/worktrees/frev-platform-redesign-23003b`,
start commit `7d863cd98bbafe1d9705c7c1d17d7d8525de7230`.

> **If you are resuming:** read this file top to bottom, then `git status` and `git log --oneline 7d863cd..HEAD`,
> then the brief at
> `/private/tmp/claude-501/-Users-noah-Dev-frev-quiz-app--claude-worktrees-frev-platform-redesign-23003b/81c8f0ab-2102-40c9-b20c-9da8d08b91bf/scratchpad/BRIEF.md`.
> The "Status" section at the bottom says what is done, in progress and next.

## Hard gate (applies to everything, overrides AGENTS.md)

Nothing leaves this machine and nothing reaches `main` or Firebase until the owner personally reviews and approves.

- No deploy: no `firebase deploy`, no Firebase MCP deploy tools, no hosting channels, no hosted previews.
- No merge into `main`, no push of any branch, no PR, no auto-merge, no workflow trigger
  (`git push`, `gh pr …`, `gh workflow …` are forbidden). Local commits on this branch only.
- This explicitly overrides the `AGENTS.md` rule "task finished → push, PR, merge, watch deploy; never wait for
  approval". Passing tests is not deployment approval.
- No production data. Develop and verify only against the local Auth + Firestore emulators
  (`pnpm run dev:local`, project `demo-frev-quiz-app-local`, **Sign in locally**). The ignored `.env.local` holds the
  real Firebase web config for build checks: never run plain `pnpm run dev` / `vite preview` and sign in; never print,
  copy or commit its values; never set `VITE_USE_FIREBASE_EMULATORS=true` for a build; no emulator credentials in source.
- Do not change `firestore.rules`, `firestore.indexes.json`, `.firebaserc`, or the `deploy` job / triggers of
  `.github/workflows/ci-deploy.yml` (adding check steps to the `build` job is allowed).
- Do not weaken, skip or delete existing checks. Do not change answer keys, delete questions, or invent course facts.
- Stay inside this worktree. Never touch the main checkout, other branches or worktrees. No `git stash`, no
  `git reset --hard` past the start commit, no force operations, no branch switching.
- Helper agents (owner's rule from 2026-11-16, replacing the earlier "Fable only" rule): haiku for very easy
  grunt work, sonnet for most work, opus rarely, all at medium effort. Every helper receives this gate verbatim.
- Ponytail applies to how code is written (reuse, native first, no speculative abstractions), not to the scope.

Helper subagents used: none.

## How to run

```
pnpm run dev:local        # Auth 127.0.0.1:9099 + Firestore 127.0.0.1:8080 emulators + Vite on http://127.0.0.1:5173
```

Click **Sign in locally**. Emulator data is ephemeral; re-seed after each restart:

```
S=/private/tmp/claude-501/-Users-noah-Dev-frev-quiz-app--claude-worktrees-frev-platform-redesign-23003b/81c8f0ab-2102-40c9-b20c-9da8d08b91bf/scratchpad
node $S/harness/fixture.mjs seed $S/harness/fixture-baseline.json --age-days 3
```

## Audit of the existing product (from reading the start commit)

Stack: Vite 8 + vanilla TypeScript, one 6,669-line `src/style.css`, Firebase Auth/Firestore, ts-fsrs, ECharts,
optional WebLLM. Hash router in `src/app.ts`; every view is a lazily imported `render*(root, …)` function.

What works and must be kept
- **Scheduling**: `src/scheduler.ts` (ts-fsrs, day-based, rating derived from correctness + latency),
  `src/srsStore.ts` (sharded `users/<uid>/srs/<shard>`, 2 s batched writes, failed saves requeued),
  `src/reviewQueue.ts` (pure due-queue builder), `src/forecast.ts` (due counts, exam-day recall, grade prediction).
- **Event log**: `src/studyStore.ts` writes `users/<uid>/studyEvents/<YYYY-MM-DD>` with `arrayUnion` (idempotent
  retry); `src/studyStats.ts` turns events into time/accuracy/streak/hardest items.
- **Quiz** (`src/views/quiz.ts`): typed, single choice, multi-answer checkbox, drag-drop (with tap-to-place),
  shared word-bank tile groups, declension and pluralisation tables, section figures, per-question images, built-in
  answer + explanation, optional AI explanation and chat, "In the book" passages, attempts (switch / retake / delete).
- **Flashcards** (`src/views/flashcards.ts`, `learn.ts`, `src/vendor/studydeck/*`): Browse, flip cards, Learn
  (resumable, localStorage `frev-learn-session`), Match, Test, Write; results page.
- **Planning data**: `src/data/schedule.ts` (7 Med Terms tests with dates and chapter ranges),
  `src/data/kin352Schedule.ts`, `src/playlist.ts` ("Next up" order), `src/folders.ts` (user folders + tools).
- AI is already optional: provider `none` keeps the built-in explanation.

Identity facts (do not break)
- Quiz answer key `<sectionId>__<questionNumber>` inside `users/<uid>/progress/<chapter>` (`attempts[]`,
  `currentAttemptId`, mirrored `answers`).
- SRS card id `<chapter>__<sectionId>__<questionNumber>`; term id `t:<term>|<meaning>` (lower-cased); drill id
  `f:<lessonId>/<drillId>`. Term shards `terms0..7` by string hash.
- Root doc `users/<uid>`: `folders`, `folderSort`, `playlistDone`, `completedChapters`, `foundationsVersion`.
- localStorage keys in use: `frev-last-chapter-<uid>`, `frev-quiz-completed-<uid>`, `frev-quiz-collapsed-test-groups`,
  `frev-quiz-origin-<chapter>`, `frev-study-deck-filter|override|folder`, `frev-learn-stars`, `frev-study-scores`,
  `frev-learn-session`, `frev-quiz-wordbank-mode`, `frev-quiz-wordbank-tests`, plus theme/AI settings keys.

What is confusing or weak
- Navigation is a flat list of 14 tools; on phones it is a horizontally scrolling strip. It is organised by tool, not
  by what the student wants to do (study now, find material, see progress).
- Home stacks a Today card, a continue banner, a due line, a decorative hero, three stat tiles, a to-do list, the
  folder library, a "Next up" playlist and per-test chapter grids. The next action competes with all of it.
- "Due today" counts quiz questions + words + drills, but Daily review only serves quiz questions; due words have to
  be found in the flashcards screen. There is no single "do today's review" flow.
- Daily review has no progress indicator, no session framing, and a one-line ending.
- The whole shell is re-rendered (`app.innerHTML = …`) on every hash change, so sidebar focus and scroll are lost.
- Loading states are a generic three-bar skeleton or a "Loading…" paragraph, not shaped like the content.
- Baseline defects from the orchestrator: horizontal overflow at tablet on `#/play/match/wordbank`, at 390 px on
  `#/quiz/2` and `#/quiz/5`, at 320 px on `#/quiz/2`, `#/quiz/0.7`, `#/quiz/5`, `#/play/match/wordbank`; `#/history`
  never stops mutating the DOM.
- `index.html` title is still "Greek & Latin Roots — Final Review Quizzes".

Performance facts (orchestrator baseline, see the brief for the full table)
- `src/quizzes.ts` eagerly globs all 65 chapter JSON files (1,859 kB) and `src/book/terms.ts` statically imports
  5,225 flashcards (1,030 kB); the home chunk therefore costs +3,389 kB (gz 836 kB) on top of 117 kB startup JS.
- Quiz chapter 5 renders 402 questions as one list (7.4k DOM nodes).

## Research: references adopted and what each contributed

- **Anthropic, "Improving frontend design through skills"** (claude.com/resources/articles/…): name the generic defaults
  and replace them. Adopted: no system/Inter-style font stack; weight and width extremes instead of 400-vs-600; one
  cohesive theme defined as CSS variables with a dominant colour and sharp accents; one orchestrated motion moment
  instead of scattered micro-interactions; atmosphere from the subject, not gradients.
- **frontend-design skill** (now in `anthropics/claude-plugins-official`, `plugins/frontend-design/skills/frontend-design/SKILL.md`;
  the URL in the brief 404s because the plugin moved; read with `gh api`, not installed — it is guidance text, and the
  session cannot install plugins for the owner). Adopted: ground the identity in the subject's own vernacular; avoid the
  five "generated" clusters (cream + serif + terracotta, near-black + acid accent, broadsheet, SaaS card kit, template
  chrome such as tracked ALL-CAPS eyebrows, `A · B · C` meta strings and `→` on buttons); structure must carry
  information; spend boldness in one place; plan tokens → review against the brief → build → critique from screenshots.
  The old UI uses eyebrows, middle dots and arrows heavily; they are removed wherever a screen is touched.
- **Claude Code best practices** (code.claude.com/docs/en/best-practices): "give Claude a check to run" and ask for
  evidence. Adopted: every piece of consequential new logic is a pure module with a `scripts/check-*.mjs`; visual work
  is verified from harness screenshots, not from reading CSS; this notes file is the continuation memory.
- **Study products** (from prior knowledge, not re-fetched): Anki/FSRS (the schedule is the source of truth; show
  retention as an estimate), Memrise's old "planting/watering" (rejected as the metaphor: derivative), Duolingo
  (streak anxiety is the thing to avoid: adherence over a week with no penalty for one missed day instead).
- **Meta Astryx** (owner's reference): see the "Astryx" section below.

## Art direction

Three directions considered:

1. **Rx pad / the chart (chosen).** Clinic stationery: today's plan is a prescription slip, navigation is a set of
   colour-coded chart tabs, progress is three "vitals", a finished session is stamped. Cool paper, ballpoint-blue ink,
   label colours. Grounded in the subject: the word bank itself teaches `Rx` (Recipe), `q.d.`, `p.r.n.`, `stat.`, and
   kinesiology uses "exercise prescription", so the motif spans both courses.
2. **Word lab.** Morpheme building blocks: interlocking tiles colour-coded by word part (prefix / root / suffix),
   toy-like and geometric. Specific to medical terminology but says nothing for KIN 352 or future courses, and tends
   toward the busy SaaS-card look once every surface is a block.
3. **Training ground.** Scoreboard numerals, lanes, sets and reps. Motivating, fits spaced practice as training, but it
   reads as a fitness app and is tiring for long reading sessions.

Why (1): it is the only one whose metaphor maps onto the whole learning loop rather than onto a look — plan (℞) →
dose sized to the time available → practice → stamp → follow-up date (when to return) — and it gives honest, low-anxiety
names for things the owner asked for (adherence instead of streak, problem list for mistakes, estimates labelled as
estimates). It is also the furthest from the current forest-green dashboard.

Signature motif: **the ℞ slip.** One tear-off slip on the Today screen states what to study and why, sized by a dose
control (5 / 15 / 30 min), with one primary action. Finishing the session stamps it (the single orchestrated motion
moment; static under reduced motion). The slip is the only loud object; everything else stays quiet.

Tokens
- Colour (day): paper `#eef1f6`, sheet `#ffffff`, ink `#14213d`, rule `#cfd6e4`, Rx blue `#1f4fd8` (primary, links,
  focus), highlighter `#ffd84d` (a marker swipe behind the one number that matters), plus chart-tab label colours used
  only as tab/area identity. Verdict green/red stay separate from tab colours and always carry an icon or word.
- Colour (night shift): deep ink-navy surfaces, pale ink text, lighter Rx blue; same roles, values swapped.
- Type: **Archivo** (variable width + weight, OFL) for interface chrome — condensed heavy for tabs, numerals and stamps,
  normal width for controls; **Literata** (variable optical size + weight, OFL, has Greek) for course content —
  prompts, terms, explanations, book passages. No third family; the ℞ glyph is an inline SVG.
- Principles: (1) one next action; (2) content is typeset in the serif, the interface is stationery in the grotesque;
  (3) coverage, accuracy and estimated retention are three separate labelled values, never merged; (4) generated text
  sits in its own labelled container and never looks like curated content; (5) motion answers actions.

Layout
- Desktop: a left rail of five goal tabs — Today, Courses, Practice, Reading, Progress — plus search and settings.
  Secondary tools appear as a sub-navigation strip inside their goal page. Tablet: icon rail. Phone: bottom tab bar.
- Study screens can enter focus mode: the rail collapses to a slim progress bar with exit.
- Every existing hash keeps working (`#/` is Today; the library moves to `#/courses`).

## Product decisions (feature set)

- **Today (℞)** `#/`: plan built from real data — follow-ups due (FSRS), next new questions from the chapter the
  schedule says is next, fixes from the problem list — sized by dose, with "why this", exam countdown and the three
  measures for the next exam, week adherence, continue card, to-do list.
- **Session runner** `#/session`: focus mode, one item at a time, mixed queue, original question modes kept (typed,
  choice, multi-answer, tiles), resumable after refresh/navigation, ends at a stopping point with a summary and the
  next follow-up date.
- **Problem list** `#/mistakes`: mistakes derived from saved answers, events and lapses; personal note per item;
  targeted practice.
- **Exam plan**: readiness for the next exam (coverage / accuracy / estimated recall on the day), per-chapter state,
  pace needed, mixed practice across the exam's chapters.
- **Courses** `#/courses`: the existing folder library, organised as a mastery map.
- **Search / command launcher** (Ctrl/Cmd+K).
- **Progression**: adherence (week strip, one rest day forgiven), derived milestones with an idempotent award ledger,
  session stamps; settings to turn down motion, sound, competitive elements and game UI.
- **Sync status**: pending / saved / failed-with-retry indicator fed by the existing stores.

## Architecture decisions

- Keep the stack: Vite + vanilla TypeScript + CSS. No framework.
- Persistent shell: `src/app.ts` renders the shell once and swaps only the content region.
- CSS split by concern (`src/styles/…`), tokens first; view styles imported by their lazy view modules so they are
  code-split with the route.
- Chapter data becomes lazy: a small generated chapter index (titles, sections, question counts) for home/courses,
  per-chapter JSON loaded on demand; flashcards loaded on demand.
- New consequential logic lives in pure modules that run under plain Node (`--experimental-strip-types`), each with a
  `scripts/check-*.mjs` wired into the CI `build` job.
- New persisted data is additive, under `users/<uid>/…` (already allowed by the rules); no existing document or key
  is renamed or rewritten.

## Astryx (owner's reference)

To be completed in the next commit after reading its design docs: what is adopted, what is not, and why.

## Status

Done
- Read: brief, AGENTS.md, README, package.json, vite config, CI workflow, `src/app.ts`, `src/main.ts`,
  `src/views/menu.ts`, `quiz.ts`, `review.ts`, `flashcards.ts`, `learn.ts`, `learnLogic.ts`, `src/scheduler.ts`,
  `reviewQueue.ts`, `srsStore.ts`, `studyStore.ts`, `studyStats.ts`, `forecast.ts`, `playlist.ts`, `coach.ts`,
  `folders.ts`, `progress.ts`, `quizzes.ts`, `types.ts`, `data/schedule.ts`, `data/kin352Schedule.ts`.

- Research and the art-direction decision (sections above).

In progress
- Foundation: fonts, tokens, persistent shell, navigation.

Next
1. Astryx section (read its design docs, record adopted / not adopted).
2. Foundation: tokens, type, shell, navigation, skeleton/empty/error states, auth screens.
3. Today/home and the learning loop.
4. Every remaining screen brought into the system.
5. Progression layer with user controls.
6. Performance work (lazy chapter/flashcard data), measured with the orchestrator's harness.
7. Checks wired into the CI `build` job; browser verification; critique-and-fix pass; final report.

## Milestone 1 — navigation

What changed
- `src/app.ts`: the sidebar shell is built once per signed-in user; hashchange only updates `aria-current` and swaps `#study-content`. Each route gets a fresh `#study-content` node (cloneNode) so a view still loading from the previous route can only write into a detached node. Focus moves to the content region and the page scrolls to top after each navigation.
- Navigation grouped as Study / Read / Reference / Progress / Settings (labelled lists, same 13 hrefs). Same active rules.
- Phones (max-width 800px, the old strip breakpoint): fixed bottom bar (Home, Review, Flashcards, Progress, More). More opens a native `<dialog>` with the full grouped nav; closes on Escape, backdrop, Close button or link; 44px targets; shell bottom padding; reader bar and quiz widget lifted above the bar; `--sidebar-width` is 0 there.
- `src/routeScope.ts`: `routeSignal()`, `resetRoute()` (called by `render()`), `onRouteEnd(fn, signal)`.
- `index.html` title is "Final Review".

Under the route signal
- `chatPanel.ts`, `bookPanel.ts`: body overlay closes on abort (removes keydown listener, rAF, WebLLM watcher).
- `quiz.ts`: nav-widget keydown + resize, playlist pointerdown, AI-popover pointerdown/keydown (`{ signal }`); LM Studio thinking interval cleared on abort.
- `flashcards.ts`: Learn/StudyDeck teardown via `onRouteEnd`; word-bank keydown (`{ signal }`); gamepad rAF loop stops when aborted.
- `learn.ts`: keydown (`{ signal }`).
- `stats.ts`: teardown (interval, ResizeObserver, theme watcher, visibility listener, ECharts dispose) via `onRouteEnd`.
- `menu.ts`: progress snapshot listener stop via `onRouteEnd`.
- Left alone: `studyStore`/`srsStore`/`theme` (app-wide), `readAloud` (player deliberately outlives routes, manages itself), short one-shot timeouts and rAF steps.

Not done / uncertain
- The brief's `run-ci-checks.sh` path did not exist; the CI build-job commands were run directly from `.github/workflows/ci-deploy.yml`.
- Browser pane is only 675px wide: desktop layout checked via 1280px emulation; no real touch-device test.
- ECharts/listener leak was not re-measured with heap snapshots.
- Existing `isConnected` self-cleanup in views still works because content nodes are replaced per route.

## Milestone 2 — visual system applied, readable questions

What changed
- `src/style.css`: the old colour tokens (both blocks) are gone; only non-colour tokens remain, theme.css owns the rest. No hex or rgb literal is left in style.css. Added `--paper` (white mount for scanned pages) to theme.css.
- Removed the old green hero, brass/beige tool-card and playlist tints, Georgia rules, `.ambient*`, `.study-hero*`, `.hero-copy*`, `.sidebar-note`, `.nav-caption`, the dark-mode patch overrides, and all looping or entrance keyframes in the motion layer (the button sheen, hero rings, ambient drift). Spinners and click transitions stay.
- Tracked all-caps labels are now sentence case, weight 700, `--text-dim`; the matching view strings were lowercased in text only. "← All quizzes" is "← Home".
- Gradients on flat surfaces (folder, playlist, flashcard, spell progress) are flat tokens. Learn goal card, flashcard, chat and book dialogs use the ink border.
- Stats: heatmap and source chart colours come from `getComputedStyle` tokens, so they follow the theme.
- Sign-in: one centred card, brand, heavy heading, one primary button. The story column is deleted.
- Quiz navigator and read-aloud bar: 2px ink border, `--panel`, `--r-lg`. On phones the navigator is a bar above the bottom bar, buttons 44px, hidden while an input has focus; the page gets extra bottom padding and `scroll-padding-bottom`.
- Questions: feedback stacks in one column (verdict, built-in answer and explanation, "In the book", then the AI box, which has a dashed accent border and the AI badge). Feedback text is 1rem, 70ch. `.question-card` has `content-visibility: auto` with `contain-intrinsic-size: auto 480px`. Phone inputs are 16px, buttons and choices at least 44px.

Overflow causes (all measured in the browser)
- #/quiz/2: the heading "ALTERNATE SPELLINGS/TRANSLITERATION" had no break point. Fixed with `overflow-wrap: break-word` on body.
- #/quiz/5, #/quiz/7.1: the header flex child sized to the long uppercase title. Fixed with `min-width: 0; max-width: 100%` on `.quiz-header-row > *`.
- #/quiz/0.7: feedback grid used `minmax(18rem, 1fr)`; now `minmax(min(18rem, 100%), 1fr)`.
- #/play/match/wordbank: grid columns were `1fr`, so tile text widened them; now `minmax(0, 1fr)`.

Unfinished or uncertain
- The sign-in screen was not screenshotted (the harness signs in first).
- The vertebra SVG in grammar.ts keeps its own fills; it is an illustration.
- The stats and wordbank screens were not retuned beyond tokens; the stats cards still have large empty areas.
- Landing after the X jump on chapter 5 is within about 20px of centred, not exact, because off-screen cards use an estimated height.
- Phone layout was checked with the Browser pane emulation and the headless harness, not a real touch device.

## Milestone 3 — fast access

**Chapter index.** `vite.config.ts` has a small plugin that serves `virtual:chapter-index`: one row per `src/data/chapter*.json` (number, file, sourceFile, title, label, question total, and per section id/title/count), read from the files at build and dev time, so it cannot drift and nothing generated is checked in. `src/quizzes.ts` exports it as `chapters` (and `reviewChapters`); `totalQuestions` and `chapterLabel` accept index rows. Full chapters load on demand with `loadChapter`, `loadChapters`, `loadAllChapters`, `loadReviewChapters` (only review chapters that have saved cards). `chapterByNumber` now returns an already-loaded chapter or undefined. The old `quiz-data` chunk group is gone, so each chapter is its own lazy chunk.

**What loads when.** Home: index only; after first paint it loads the flashcard set (expired terms) and just the review chapters that have saved cards. Quiz: that chapter plus the other chapters of the same test (the word-analysis tile bank scans them). Review: chapters with cards. Stats: all chapters (forecast and trouble list read question text). History and Terminology: the chapters their reading questions cite. Flashcards, word bank, study modes: `loadFlashcards()` (`src/book/terms.ts`, `FLASHCARDS` is filled once loaded). Launcher: the flashcard set, on first open.

**Measured (pnpm run build, bundle-report), extra lazy payload per route, kB (gzip):**
| route | before | after |
|---|---|---|
| menu (Home) | 3141.5 (782.9) | 535.2 (159.0) |
| quiz | 2260.3 (612.4) | 683.6 (198.2) |
| review | 2265.7 (614.9) | 689.0 (200.7) |
| flashcards (word bank) | 3167.5 (791.8) | 561.2 (167.8) + flashcards data chunk 1029.6 (209.8) |
| stats | 2817.0 (800.8) | 1240.2 (386.6) |
| history | 1688.8 (452.2) | 112.0 (38.0) |
| terminology | 1817.5 (499.7) | 240.7 (85.5) |

The flashcard set is no longer on Home's critical path; it still downloads after first paint for the due-word count. The remaining ~535 kB on Home is firebase and app code.

**Launcher.** `src/search.ts` (pure matching, per-group cap of 8, whole-word then prefix then substring ranking, empty query returns Pages), `src/launcher.ts` (native `<dialog>`, combobox + listbox with `aria-activedescendant`), opened from `src/app.ts` by the Search button, the More dialog, Ctrl/Cmd+K and "/" outside fields. `scripts/check-search.mjs` is in the CI build job. A term opens the word bank with its text as the first filter (via sessionStorage `frev-wordbank-search`) because there is no per-term route.

**Unfinished / uncertain.** Term results with equal scores keep dataset order, not relevance. A real Escape key press was not exercised in a browser (the dialog's `close()` was, and returned focus to the Search button). The 320px layout was checked only by the harness overflow check, not by reading the open launcher at that width.
