# Interface v2 ("Culture"): build spec

The owner rejected two earlier passes as reskins. The instruction now: archive every file that draws the
interface and write new ones. This file is the brief every builder follows.

## Hard gate (owner's words, in force for everyone)

- "DO NOT deploy, merge into main, push directly to main, enable auto-merge, trigger a deployment workflow,
  or publish a hosted preview before I personally review and explicitly approve it."
- This overrides the auto-merge/auto-deploy section of AGENTS.md. Passing tests is not deployment approval.
- No `git push`. No PR. Commit locally only.
- Use only the local emulators. The dev server is already running (`pnpm run dev:local`, port 5173, "Sign in
  locally"). Do not start, stop or restart it. Never run plain `pnpm run dev` or `vite preview`. Never print,
  copy or commit anything from `.env.local`.
- Do not invent course facts, change answer keys, delete content, or weaken a check to get a pass.

## What the owner asked for

- A totally different interface: new layout and structure, not new values on old markup.
- Green stays the primary colour. The original green "fr." logo stays. The top bar with four destinations
  plus "More" stays.
- An animated background made of discrete objects (the dividing cells in `src/ui/backdrop.ts`), sitting
  behind a foreground that is **fully opaque**. No transparency, no `backdrop-filter`, no rgba/`color-mix`
  with transparency on any foreground surface. Scrims behind dialogs are the one exception.
- Plain language: "Mistakes to review", "Study plan", "Courses". No jargon.
- Clear navigation, readable questions, fast access to material, effective review come first.
- The bar: the owner opens the site and says it looks incredible. Be bold with scale, colour and depth.
- **No original feature may be lost.**

## Where things are

| Old (reference only, do not import) | New (you write) |
| --- | --- |
| `archive/ui-v1/src/views/<name>.ts` | `src/views/<name>.ts` + `src/views/<name>.css` |
| `archive/ui-v1/src/style.css`, `theme.css` | `src/ui/ui.css` (written, shared, read-only for builders) |
| `archive/ui-v1/src/app.ts` | `src/app.ts` (written) |
| `archive/ui-v1/src/views/menu.ts` | `src/views/home.ts` + `src/views/library.ts` |
| `archive/ui-v1/src/launcher.ts` | `src/launcher.ts` |

Not interface, untouched: every other file in `src/` (stores, scheduler, grading, data, `ai/`, `book/`,
`views/learnLogic.ts`). Do not edit them, except to add a small pure helper when a screen needs data no
existing function gives.

## Rules for rebuilding a screen

1. Read the archived file completely first. List every feature in it: each control, mode, keyboard shortcut,
   persisted value, empty/loading/error state, link and route. Your new file must keep every one. Report the
   list with a "kept" mark per item when you finish.
2. Keep the exported names and signatures of the archived file (other files import them), and keep every
   storage key, Firestore path and progress key exactly as it was. Saved progress must still load.
3. Behaviour code (event handling, grading calls, store calls, timers) may be carried over where it is
   correct. **Markup, class names, layout and CSS must be new**, built from the vocabulary below. Do not
   copy old class names or old CSS rules. Do not reproduce the old page structure with new colours.
4. Each screen imports its own stylesheet (`import './<name>.css'`). Use tokens from `ui.css` only: no hex
   colours in screen CSS (figure/diagram colours inside course content excepted), no `opacity` below 1 on
   surfaces, no translucent backgrounds.
5. Some files hold course content inside the view (`history.ts` lessons, `grammar.ts`, `foundations.ts`).
   Carry that content over **character for character**. CI scripts read `src/views/history.ts`,
   `src/views/quiz.ts`, `src/views/wordAnalysis.ts`, `src/views/readAloud.ts` by path: read
   `scripts/check-*.mjs`, `scripts/sync-book-pages.mjs`, `scripts/build-coverage-report.mjs` for what they
   expect and keep it true. Never edit a script to make it pass.
6. Image questions (AGENTS.md): a question's reference image stays visible beside its prompt, answer
   controls and feedback; a shared section figure stays in a persistent side panel beside the question
   list. Keep each section's answer mode.
7. Accessibility: real buttons and links, labels on inputs, visible focus, `aria-live` for results,
   everything reachable by keyboard, drag-and-drop keeps its tap/keyboard alternative. Touch targets at
   least 44px. No horizontal page scroll at 320px.
8. Comments say what the code does and why, in plain words. Do not run any `git` command that
   writes (no add, commit, stash, checkout, restore): several builders share this folder and the
   orchestrator commits. Touch only the files you were given.
9. Check before reporting: `pnpm exec tsc --noEmit` (errors in files you do not own are other builders'
   work in progress: ignore them, never edit those files), the scripts that touch your files, and the
   screen in a real browser at 1440px and 390px, light and dark
   (`node output/redesign-evidence/harness/shots.mjs --routes <json> --out <dir> --viewports desktop,phone --theme dark`;
   see `output/redesign-evidence/harness/routes-key.json` for the route file format). Look at the
   screenshots yourself and fix what looks broken or dull.

## The look

A dark green field (light theme: pale green) alive with drifting, dividing cells. On it sit solid slabs
with a thick bottom edge, like physical tiles. Buttons are chunky and press down. Numbers are huge and
wide. Green is the action colour; lime (`--lime`) is the highlight; the deep logo green (`--deep`) is for
one hero slab per screen. Gaps between slabs (`--gap`) let the backdrop show through, so compose screens
as **several separate slabs in a grid**, never one tall page-wide panel.

- Type: `--font` (Archivo; headings use wide `font-stretch`), `--font-read` (Literata) for question text,
  lesson text and anything read at length (at least 1.05rem, line-height 1.6+).
- Depth: `box-shadow: 0 4px 0 var(--edge)`; no blurred shadows.
- Radius: `--r-lg` slabs, `--r` inner panels, `--r-pill` chips and bars.
- Motion: slabs rise in on load (automatic for children of `.page` and `.bento`). Add small, quick
  feedback (a correct answer pops, a meter fills). Everything must respect `data-motion='reduced'` and
  `prefers-reduced-motion` (global rule in `ui.css` already kills animation and transition).
- Game layer (streaks, celebration marks): mark such elements `.game-only`; Settings can hide them.
  Rewards must be idempotent (derived from stored study data, never counted twice). FSRS in
  `src/scheduler.ts` stays the only source of review intervals.

## Vocabulary (`src/ui/ui.css`)

| Class | Use |
| --- | --- |
| `.page`, `.page--narrow`, `.page--wide` | Screen wrapper: centred column of slabs. Every screen starts with one. |
| `.page-head` (+ `.eyebrow`, `h1`, `p`) | Title slab. Actions go on the right. |
| `.bento` + `.span-3 … .span-12` | 12-column grid of slabs. Collapses on small screens. |
| `.card`, `--tight`, `--flush`, `--sunk`, `--green`, `--deep` | Slab. `a.card`/`button.card` lift on hover. |
| `.card-title` | Row with a heading and an action inside a slab. |
| `.btn`, `--primary`, `--lime`, `--danger`, `--ghost`, `--sm`, `--lg`, `--icon`, `--block` | Buttons. |
| `.chip`, `--on`, `--lime`, `--good`, `--bad`, `--warn`, `--info` | Pills: status, filters, counts. |
| `.seg` | Segmented control for tabs and modes (`aria-selected`/`aria-pressed`). |
| `.num`, `--md`, `--sm`; `.stat` | Big numerals; a numeral with a caption. |
| `.meter` (`<div class="meter"><i style="--v:42%"></i></div>`), `.ring` (`style="--v:42"`, one child) | Progress. |
| `.field`, `.input`, `.select`, `.textarea`, `--good`, `--bad`, `.switch`, `.hint` | Forms. |
| `.rows` + `.row`, `.row-main`, `.row-icon` | Lists. |
| `.table-wrap` + `.table` | Tables (scroll inside the wrap on phones). |
| `.note`, `--good`, `--bad`, `--warn`, `--info` | Feedback and callouts. |
| `.empty`, `.skeleton` | Empty and loading states. |
| `.prose` | Long reading text. |
| `dialog.sheet` + `.sheet-head`, `.sheet-body` | Dialogs (bottom sheet on phones). |
| `.tile` | Big shortcut link with icon. |
| `.stack`, `.cluster`, `.split`, `.grow`, `.muted`, `.sr-only`, `.kbd`, `.back` | Helpers. |

Icons: `src/icons.ts` (all v1 names plus `iconHome`, `iconBolt`, `iconMore`, `iconTarget`, `iconFlame`,
`iconArrowRight`, `iconClock`, `iconWarn`, `iconSun`). Preferences: `src/ui/prefs.ts`, `src/ui/backdrop.ts`.
If you need a shared piece that is missing, put it in your own screen CSS and name it in your report.

## Screen layouts

**Home (`#/`, `home.ts`).** A bento, not a list.
- Row 1: `.card--deep.span-8` "Today": eyebrow with the date; a `.num` with the count due today and the
  words "to review today"; chips splitting it (questions, words); a `.btn--lime.btn--lg` "Start review"
  and session chips "5", "15", "30" (`#/review/5` etc.); exam countdown with a readiness meter if an exam
  date exists. When nothing is due: "All caught up" and the next best action (continue the next chapter).
  `.card.span-4`: a `.ring` with overall progress, answered/correct stats, streak (`.game-only`).
- Row 2: `.span-5` "Continue" (next chapter, meter, button); `.span-4` "This week" (seven day bars from
  study events); `.span-3` "Mistakes to review" (count, link to `#/mistakes`).
- Row 3: four `.tile.span-3`: Courses (`#/library`), Flashcards, Read book, Search (opens the launcher,
  `openSearch` from `src/app.ts`).
- Row 4: To do / next up, and whatever else the old Home showed that is not the library (grades, exam
  dates, account actions: AI settings, Book index, Sign out).

**Courses (`#/library`, `library.ts`).** Everything the old Home library did (folders, ordering, drag,
rename, playlists, chapter lists and progress) as a shelf: a slab per folder holding a grid of chapter
cards, each with a meter and its state. Search/filter box at the top.

**Chapter quiz (`#/quiz/<n>`, `quiz.ts`).** Three zones on desktop: a sticky left rail of question
numbers (dots coloured by state: unanswered, correct, wrong; click jumps to the question), the question
column (one slab per question, prompt in `--font-read`), and a sticky right panel for the section figure
or the AI/book panel. Feedback sits **beside** the answer on wide screens (two columns inside the
question slab) and under it on narrow ones. A sticky progress bar under the top bar shows answered/total.
On phones the rail becomes a horizontally scrolling strip. Long chapters must stay fast
(`content-visibility: auto` on question slabs).

**Daily review (`#/review`, `#/review/<n>`, `review.ts`).** Focus mode: one item at a time in a single
centred slab, a progress meter and "3 of 15" at the top, session length chips before starting, a clear
end screen (what was reviewed, what comes back when, link to mistakes). Due questions and due words are
offered from the same start screen.

**Mistakes to review (`#/mistakes`, new `mistakes.ts`).** Questions last answered wrong, grouped by
chapter, each linking to the question in its chapter; count at the top; empty state when there are none.
Derived from stored progress only.

**Flashcards, Learn, Progress, History, Terminology, Grammar, Foundations, Book index, Read book,
Settings, AI settings, Login, chat/book panels, launcher.** Same rule: read the old file, keep every
feature, compose it as a bento of slabs with a `.page-head`, big numerals for the key figures, `.seg` for
modes, and reading text in `.prose`. Panels that slide over the page (chat, book, read-aloud bar) are
opaque slabs with a thick edge.
