# Interface v3 ("Boards"): survey, choice and build spec

The owner liked v2 but asked for a fresh pass made with a set workflow: archive v2
(`archive/ui-v2/`, restorable), survey the `ui-ux-pro-max` skill's options, build with the
`frontend-design` skill and Figma (the backdrop was mocked in the Figma file "FREV backdrop: word
joinery", https://www.figma.com/design/bWmuYm1dEy6YlZafzwHD7P, before any code was written),
then review with `web-design-guidelines`. This file records the survey and is the brief every builder follows.

## Hard gate (owner's words, in force for everyone)

- "DO NOT deploy, merge into main, push directly to main, enable auto-merge, trigger a deployment workflow,
  or publish a hosted preview before I personally review and explicitly approve it."
- This overrides the auto-merge/auto-deploy section of AGENTS.md. Passing tests is not deployment approval.
- No `git push`. No PR. Builders run no git command that writes; the orchestrator commits locally.
- Local emulators only. The dev server is already running (`pnpm run dev:local`, port 5173, "Sign in
  locally"). Do not start, stop or restart it. Never run plain `pnpm run dev` or `vite preview`. Never print,
  copy or commit anything from `.env.local`.
- Do not invent course facts, change answer keys, delete content, or weaken a check to get a pass.

## Survey (ui-ux-pro-max 2.15)

The skill's data holds 89 styles, 74 type pairings and 192 product palettes. Its automatic pick for
"education study flashcards quiz" was Brutalism + indigo/orange + Baloo 2/Comic Neue: wrong colour (the
owner wants green) and a children's typeface, so the choice was made by hand from the full lists.

| Considered | Verdict |
| --- | --- |
| Neubrutalism, Tactile Digital, Bento Box Grid | This is what v2 was (thick-edged slabs in a bento). Excluded so v3 is a real alternative. |
| Glassmorphism, Liquid Glass, Aurora UI, Gradient Mesh | Need see-through surfaces or blobs. The owner banned both. |
| Editorial Grid / Magazine, Academia, E-Ink / Paper | On-subject (words, books) but calm to the point of plain; the owner called an earlier quiet pass "boring". |
| Organic Biophilic, Biomimetic | Reads as biology, which the owner rejected for the backdrop. |
| Cyberpunk, HUD / Sci-Fi, Terminal CLI | Generic tech; nothing to do with studying words. |
| Kinetic Typography + Vibrant & Block-based + Bauhaus (hard blocks, mechanical motion) | **Chosen**, in a specific form: the split-flap departure board. |

**Palettes.** Green-primary rows: "Word & Crossword Game" (`#15803D` + amber `#D97706`), "Card & Board
Game", "Pharmacy", "Agriculture", "Plant Care". Chosen: the word-game pairing of green with an amber
signal, deepened for contrast (field `#1f7a54`, action green `#14784d`, signal amber `#ffc247`), plus a
charcoal-green "sign" colour (`#14211b`) for bars, titles and flap tiles.

**Type.** Candidates: Sports/Fitness (Barlow Condensed / Barlow), Neubrutalist Bold (Lexend Mega),
Gen Z Brutal (Anton / Epilogue), Academic (Crimson Pro / Atkinson Hyperlegible), Minimalist Portfolio
(Archivo, used in v2). Chosen: **Barlow Condensed** for titles, numbers and labels and **Barlow** for
controls (the family is drawn from road and station signage, which is the look), with **Literata** kept
for question and lesson text because it has the Greek the course needs and reads well at length.

## The idea

A station departure board answers "what is due, and when?", which is exactly what a spaced-review app
answers. So:

- **Backdrop** (`src/ui/backdrop.ts`): word joinery. The first v3 backdrop was split-flap boards; the
  owner asked for the word-parts-coming-together idea back, built new rather than restored. Word parts
  are sign slats (prefix with a pointed end, root with a notch and a point, suffix with a notch). The
  parts of one real term hang loose, pull together and seat with a small overshoot, an amber lamp
  lights, and a tag slides out with the plain meaning; later the word comes apart. Discrete objects,
  one small event at a time, on-subject, and fully hidden wherever the opaque interface sits. Measured
  0.13 ms a frame (light) and 0.23 ms (dark) at 1440x900, 2x, 30 frames a second. See `BACKDROP.md`.
- **Signature element**: numbers that matter are split-flap digits (`flaps()` in `src/ui/flaps.ts`).
  Use them once or twice per screen, for the figure the screen is about. Everything else stays quiet.
- **Signs**: every screen opens with a dark `.sign` band holding its title. The top bar is the same colour.
- **Boards**: every list is a `.board` of rows (lead tile, text, meta, action).
- **Panels**: plain solid panels on the green field. No thick edges, no blurred shadows, no gradients.

Home's "Start studying" board replaces the old "review or short session" chooser (archived with v2):
each row starts a session at once (`#/review`, `#/review/5`, `#/review/questions`, `#/review/words`,
mistakes, next chapter), and Review has "Finish here" to cut any session short.

Home is two stacked columns (left: Start studying, To do; right: Overall, This week, Tests and grades),
so a short panel never leaves a blank band beside a tall one. Page width is `--page: 73.75rem` and the
root text size grows from 100% at about 1600px wide to 125% at 2400px, so on a very wide window the whole
interface scales up instead of sitting small in the middle. The backdrop reads the same width for its
margins.

Owner decisions carried in: no Home button in the bar (the logo is Home); Courses takes its place;
the quiz shows **one** progress display (the sticky bar), not a second score card.

**Day and night are each consistent (owner, 2026-11-16).** In day mode every foreground surface is light,
in night mode every one is dark; nothing keeps the other mode's colour. The "sign" tokens (`--sign`,
`--sign-2`, `--sign-ink`, `--sign-dim`, `--flap-a`, `--flap-b`) therefore follow the theme: white with dark
ink by day, near-black with pale ink by night. `--sign-accent` is the accent for text on a sign (green by
day, amber by night). Small number tiles and table heads use `--panel-3` / `--ink`; selected tabs and
picked options use `--green` / `--green-ink`. Where earlier text in this file calls the sign "charcoal",
that now describes night mode only.

**The logo is the original**, copied unchanged from main (`.study-brand` / `.brand-mark` in main's
`src/style.css`, markup from main's `src/app.ts`): green gradient tile, italic Georgia "fr", pale dot,
"final review" with "YOUR STUDY SPACE" under it. Its colours are the brand's and do not change with the theme.

## Where things are

| Reference only (do not import) | You write |
| --- | --- |
| `archive/ui-v2/src/views/<name>.ts` and `.css` (same behaviour, old markup) | `src/views/<name>.ts` + `src/views/<name>.css` |
| `archive/ui-v1/` (the original; parity target) | |

Written already, read-only for builders: `src/ui/ui.css`, `src/ui/flaps.ts`, `src/ui/backdrop.ts`,
`src/ui/prefs.ts`, `src/app.ts`, `src/icons.ts`, `src/views/home.ts`, `src/views/review.ts` (read
`home.ts`/`home.css` and `review.ts`/`review.css` as worked examples of the v3 style).
Not interface, untouched: stores, scheduler, grading, data, `ai/`, `book/`, `views/learnLogic.ts`,
`views/homeData.ts`.

## Rules for rebuilding a screen

> Historical in two places: rule 1 describes the state before the rebuild (every screen is now v3), and
> rule 8's "no entrance animation" was replaced by the entrance described under "Elegance pass" below.

1. The file in `src/views/` is currently the v2 version. Its behaviour is correct and complete; keep
   every feature, control, mode, shortcut, persisted value, state, link and route, every exported name and
   signature, every storage key and Firestore path. Report a feature list with a "kept" mark per item.
2. Rewrite **all markup and all CSS** in the v3 vocabulary below. Every v2 class is gone from `ui.css`
   (`.page`, `.card`, `.bento`, `.btn`, `.chip`, `.seg`, `.meter`, `.ring`, `.row(s)`, `.note`, `.empty`,
   `.skeleton`, `.eyebrow`, `.num`, `.stat`, `.field`, `.input`, `.sheet`, `.tile`, `.stack`, `.cluster`,
   `.split`, `.muted`, `.sr-only`, `.kbd`...). Do not map them one for one and stop: rethink each screen's
   layout as sign + boards + panels. Rewrite the screen's stylesheet from an empty file, with new
   screen-specific class names prefixed by the screen (`quiz-…`, `stats-…`).
3. Tokens from `ui.css` only: no hex colours in screen CSS (figure/diagram colours inside course content
   excepted). No translucent backgrounds, no `opacity` below 1 on surfaces, no `backdrop-filter`.
4. Course content inside views (`history.ts` lessons, `grammar.ts`, `foundations.ts`) stays **character
   for character**. CI scripts read `src/views/history.ts`, `quiz.ts`, `wordAnalysis.ts`, `readAloud.ts`
   by path: read `scripts/check-*.mjs`, `scripts/sync-book-pages.mjs`, `scripts/build-coverage-report.mjs`
   for what they expect and keep it true. Never edit a script.
5. Image questions (AGENTS.md): a question's reference image stays visible beside its prompt, answer
   controls and feedback; a shared section figure stays in a persistent side panel beside the question
   list. Keep each section's answer mode.
6. Accessibility: real buttons and links, labels on inputs, visible focus, `aria-live` for results,
   keyboard reachability, a tap/keyboard alternative to drag-and-drop, touch targets of 44px, no
   horizontal page scroll at 320px, text contrast of 4.5:1.
7. Copy: plain words, sentence case, no all-caps labels, no "·" separators, no decorative arrows in text.
   A button says what it does ("Check answer", "Save changes"). "Mistakes to review", "Study plan", "Courses".
8. Motion only where it answers an action (a correct answer pops, a gauge fills). No entrance animation
   on every panel. `data-motion='reduced'` and `prefers-reduced-motion` are handled globally.
9. Game layer (streaks, celebrations): mark `.game-only`. FSRS in `src/scheduler.ts` stays the only
   source of review intervals. Rewards derive from stored data.
10. Comments say what the code does and why, in plain words. Touch only the files you were given.
11. Before reporting: `pnpm exec tsc --noEmit` (errors in files you do not own are other builders' work:
    ignore them), the scripts that read your files, and then open your screens in a real browser at
    1440px and 390px, light and dark
    (`node output/redesign-evidence/harness/shots.mjs --routes <json> --out <dir> --viewports desktop,phone --theme dark`;
    route file format: `output/redesign-evidence/harness/routes-key.json`). Look at the screenshots and
    fix what is broken or dull. Run `grep` on your files for the v2 class names above; none may remain.

## Vocabulary (`src/ui/ui.css`)

| Class | Use |
| --- | --- |
| `.view`, `.view--narrow`, `.view--wide` | Screen wrapper. Every screen starts with one. |
| `.sign` (+ `.sign-where`, `h1`, `p`, `.sign-actions`, `.backlink`) | The dark title band that opens a screen. |
| `.grid` + `.col-3 … .col-9` (default spans 12), `.grid--stretch` | 12-column grid of panels. |
| `.panel`, `--flush`, `--snug`, `--sunk`, `--green`, `--sign`; `.panel-head` | Solid surface; head row with a heading and an action. |
| `.board` + `.board-row` (`.board-lead`, `--amber`, `--green`; `.board-main` with `<small>`; `.board-meta`) | Lists. A row may be `<a>`, `<button>`, `<li>` or `<div>`. |
| `flaps(value, 'lg'\|'md'\|'sm', label)` → `.flaps`; `.figure` (flaps + `<small>` caption) | The key number of a screen. |
| `.button`, `--go` (green), `--signal` (amber), `--danger`, `--quiet`, `--small`, `--large`, `--icon`, `--wide` | Buttons. |
| `.tag`, `--on`, `--signal`, `--good`, `--bad`, `--warn`, `--info` | Small status labels, counts, filters. |
| `.tabs` (children use `aria-selected`/`aria-pressed`/`aria-current`) | Modes and filters. |
| `.gauge` (`<div class="gauge"><i style="--v:42%"></i></div>`), `--amber`; `.dial` (`style="--v:42"`, one child) | Progress. |
| `.form-row`, `.textbox`, `--area`, `--good`, `--bad`, `.picker`, `.toggle`, `.help` | Forms. |
| `.table-scroll` + `.grid-table` | Tables. |
| `.callout`, `--good`, `--bad`, `--warn`, `--info` | Feedback and notices. |
| `.blank`, `.ghost`, `.wait`, `.middle` | Empty, skeleton, loading, full-screen centre. |
| `.reading` | Long reading text (Literata). |
| `dialog.drawer` + `.drawer-head`, `.drawer-body` | Dialogs (bottom drawer on phones). |
| `.shortcut` | Big link with an icon. |
| `.col`, `.line`, `.ends`, `.fill`, `.dim`, `.visually-hidden`, `.keycap`, `.mono` | Helpers. |

Tokens: `--field`, `--panel`, `--panel-2`, `--panel-3`, `--rule`, `--rule-strong`, `--ink`, `--ink-2`,
`--green`, `--green-hi`, `--green-ink`, `--green-wash`, `--amber`, `--amber-ink`, `--amber-wash`, `--sign`,
`--sign-2`, `--sign-ink`, `--sign-dim`, `--good`/`--bad`/`--warn`/`--info` (+ `-wash`), `--focus`,
`--display`, `--ui`, `--read`, `--mono`, `--r1`, `--r2`, `--gap`, `--bar-h`, `--tabs-h`.

## Screen notes

- **Quiz** (`#/quiz/<n>`): sign with the chapter title; one sticky progress strip under the top bar
  (flap count answered/total, gauge, next-unanswered and the view controls). **No second score card.**
  Left rail of numbered jump tiles coloured by state; question panels with the prompt in `--read`,
  feedback beside the answer on wide screens; sticky right column for the section figure and the AI/book
  panel. `content-visibility: auto` on question panels.
- **Courses** (`#/library`): a board per folder; chapters as rows with a gauge and state tag; all folder,
  ordering, drag, rename and playlist features kept.
- **Mistakes to review**: flap count in the sign; a board per chapter.
- **Flashcards / Learn / games**: the card is the hero; modes in `.tabs`.
- **Progress**: flap figures for the headline numbers; charts in panels (chart colours from tokens).
- **Reading screens, Settings, AI settings, Login, panels, launcher**: sign + panels, `.reading` text.
  Settings must offer the background as three choices (on, still, off) using `getBackdropMode` /
  `setBackdropMode` from `src/ui/backdrop.ts`, plus the motion and game-layer switches from `prefs.ts`.

## Elegance pass (2026-11-16)

The request: keep the bold, approachable boards, and bring back the elegance of the original interface.

What made the original (start commit `7d863cd`, `src/style.css`) read as elegant:

- Headings were a serif set light: Georgia at weight 400 (`.quiz-section h2` 24px, `.auth-screen h1` 40px), with the italic serif "fr." mark and serif side notes. Interface text was a plain system sans at ordinary weights.
- Blocks rose and faded in (`reveal-up`: opacity 0, 26px lower, 97% size) and windows opened with `window-in` (220 ms, `cubic-bezier(0.2, 0.8, 0.3, 1)`, 10px rise). Ordinary transitions were short, 120 to 180 ms.
- Restraint: soft green-tinted shadows, thin borders, few colours, negative letter spacing on headings.

What v3 had instead: every heading in Barlow Condensed at 700 or 800, tight line height, and no entrance motion apart from the flap digits.

What changed (a blend, not a return):

- New token `--title` (Literata, the serif already shipped for course text, so no new font files). Headings, card terms, lesson names, feedback verdicts and the search field use it at weight 500 or 600 with slightly negative letter spacing and looser line height.
- Barlow Condensed stays for what is board vocabulary: flap digits, numerals, tags, tabs, buttons, small labels. Barlow stays for body text.
- Entrance: on each navigation the blocks of the new screen rise 16px and fade in, 0.56 s, 70 ms apart, on the original's curve (`--ease`). `src/app.ts` sets `data-enter` on the content element for 950 ms, so later re-renders never replay it. Dialogs and drawers fade and rise on the same curve. Transform and opacity only; both reduced-motion switches (system setting and the in-app Motion setting) turn it off through the existing blanket rules in `ui.css`.
- Scroll-linked reveal from the original was not carried over: a tall board would sit half transparent while it enters, which breaks the rule that the foreground is fully opaque.

Home: the two columns now end on the same line (the grid stretches them and the last board in each column takes the slack), so there is no empty gap under the shorter column.

## After the outside review (2026-11-16)

A second reviewer (Codex) tested the build and reported twelve findings. What changed because of it:

- **Shortcuts stay behind an open dialog.** `src/app.ts` registers a `keydown` listener on `document` before any screen does (an ordinary listener, not capture phase; it works because it runs first and calls `stopImmediatePropagation`), which stops any key pressed inside an open `<dialog>` from reaching screen-level shortcut listeners. Typing in Search or More can no longer reveal or grade a review card. Screens keep their own input guards.
- **Settings open over the current screen.** `#/app-settings` and `#/settings` are no longer pages. `render()` in `src/app.ts` puts the previous hash back and opens `dialog.settings-drawer` (`.drawer-body` plus `.drawer-foot` with Discard and Save, bottom right). App settings preview live; Discard, Escape or a click outside restores what was there (`keepPrefs()` in `src/views/appSettings.ts`). While the overlay is open the preference setters write to an in-memory draft (`src/ui/draft.ts`), not to localStorage, so a reload or a closed tab loses the preview and nothing else; Save writes the draft. Each opening of the dialog has a number, and a load or save that finishes after its opening has gone changes nothing. For AI settings, Save runs the function `renderSettings` returns and the dialog stays open if the save fails.
- **Failures say so.** Review shows "Could not load what is due" with a retry instead of "nothing due" when the word queue fails to load, and the end screen says when it could not check what is left. `watchProgressSummaries` takes an `onError`, so Home and Courses show the load-failure panel instead of waiting forever.
- **Focus survives a repaint.** Flashcards and Courses put focus back on the control that was used after they redraw.
- **New learners.** Home says reviews begin after the first answers, and shows no 0% recall forecast before there is one.
- **Token `--field-ink`.** Text that sits directly on the green field (the flashcard counter and key hints) uses it, for contrast in both themes.
- **Word bank header.** The duplicate "terms in the bank" figure is gone; "In this view" carries the number.

Not changed, on purpose: the Courses level columns (the owner asked for them). Still open: see `HANDOFF.md`.
