# Handoff: interface v4 ("Desk")

Written 2026-11-17 for Codex review. Branch `claude/priceless-poitras-48f24f`, local commits only. Nothing was pushed, no PR was opened, nothing was merged or deployed, no hosted preview was published, and production study data was not touched. All verification ran against the local Auth and Firestore emulators (`pnpm run dev:local`, "Sign in locally").

Design description: `docs/redesign/UI-V4.md`. Previous interface, restorable: `archive/ui-v3/`.

## What changed

| Area | Change |
| --- | --- |
| Home | Rebuilt as a "Today" sheet: one sentence stating what is ready, one green button, quiet alternative rows, then Road to the test, This week, a three-item To do, and a folded Tests and grades. First-time and failed-to-load states have their own sentence and action. |
| Review | Narrow centred stage. Head shows "3 of 11", a tick per item, Finish here. One word or one question per screen. A line under the card says what the last answer did to the schedule. |
| Session end | A receipt: "8 of 11 recalled", ticks in answer order, when items return, what was missed with the answer beside each, what is still due, next actions. |
| Courses | Continue button at the top. Next test's chapters first, earlier tests folded. Reorder, rename, delete and tool buttons appear only after Manage. |
| Progress | Opens on predicted retention and accuracy by chapter. Study time and sessions follow under "Study activity". |
| System | `.lead`, `.also`, `.tally`, `.stage`, `.fold` in `src/ui/ui.css`. Green is action and recalled, red is missed, amber is only due or next test. |
| Other screens | Quiz, Flashcards, Learn, Match, Test, Spell, Mistakes, History, Settings, AI settings take the new tokens. Their structure is unchanged. |

No study mode, stored record, Firestore path, answer key, course text or scheduling rule was changed. The Codex review fixes in `90b58c2` and `fea3dec` are intact (Settings draft and ownership, pager focus, strict end count).

## Before and after evidence

All under `output/redesign-evidence/` (git-ignored, on this machine).

| | Path |
| --- | --- |
| Before (v3) | `shots/v3-final/`, `shots/v3-elegant/`, `shots/v3-review2/` |
| After (v4), each screen light and dark | `shots/v4/` (home, home-phone, courses, stats, quiz, quiz-phone, wordbank, learn, mistakes, settings, more, search) |
| After, empty account | `shots/v4/fresh-home-light.png`, `fresh-home-phone-dark.png`, `fresh-review-light.png` |
| After, full review loop by keyboard | `shots/v4/flow/1-home…6-receipt-light-1440.png` and `…-dark-390.png` |
| Concept images for the three directions | `v4/ideate/1-today-desk.webp`, `2-route-to-test.webp`, `3-cockpit.webp` |
| Figma, core screens | https://www.figma.com/design/aBJVA1pQWBwEqOofXLDFFX (private draft in Noah's Figma account) |
| CI logs | `ci-v4/` |

To regenerate: start `frev-local`, then `node output/redesign-evidence/harness/fixture.mjs seed output/redesign-evidence/harness/fixture-baseline.json --age-days 3`, then `zsh output/redesign-evidence/harness/sweep.sh <abs-out-dir>` and `node output/redesign-evidence/harness/flow-review.mjs <out-dir> light 1440 900`.

## Alternatives and why this one

| Direction | Idea | Decision |
| --- | --- | --- |
| A. Today desk | One sheet: what is ready, one button, quiet alternatives. | Chosen. Least to read before the first answer. |
| B. Route to the test | Home is a path of chapters to the next test date. | Kept as a secondary panel only. As the whole Home it hides daily review. |
| C. Cockpit | Gauges and counters for everything (v3). | Rejected. Many numbers of equal weight and no next step. |

Other choices made without asking, as instructed:

- Split-flap digits removed from the study path; the tally strip replaced them, because it shows the same count and also which answers were right.
- Amber button changed to green, so amber can mean only "due".
- Courses management hidden behind Manage, because eight icon buttons sat before the first chapter.
- Streak shown only when above zero and game features are on.

## Twelve-skill matrix

| Skill | What it produced or decided | Blocker and fallback |
| --- | --- | --- |
| MagicPath | After Noah signed in (CLI approved in the in-app browser, 2026-11-17): private project "FREV v4 Desk" with one interactive component, "Study Loop" (`zestily-earth-4967`). It covers Today, then Review (one word, the tally, Space then 1 or 2), then Receipt, in light and dark. Terms and meanings are copied verbatim from `src/data/chapter4.json`; return intervals are labelled as sample. Revised once after design QA against Figma `2:32`. The `magicpath@magicpath` Claude Code plugin (0.9.0) is also installed. | Project sharing left off; the `share` command was not run. The Review and Receipt states were not captured from the canvas (see `design-qa.md`). |
| figma:figma-use | Figma file above: local colour variables (12), components (three buttons, five ticks, Also row), five screens (Today desktop and phone, Review word, Receipt, Courses) as editable auto-layout frames in Literata, Barlow and Barlow Condensed. Three frames checked by screenshot. | Dark mode not built in Figma: the plan refused a second variable mode ("Limited to 1 modes only"). Dark is covered by code screenshots. Figma copy is representative, not a data export. |
| brainstorming | Problem statement, goals, non-goals and the three directions in `UI-V4.md`. | The skill asks for the user's approval of the design before building; the brief said not to ask, so I chose and recorded the reasons. |
| design | Token decisions: colour meanings, type roles kept, fold and tally as system parts. | Logo, CIP, banner and slide parts not relevant. |
| product-design:ideate | Three concept images, one per direction. | The skill's image tool was not available; images came from Hugging Face Z-Image. The skill stops for the user to pick; I picked A and say so here. |
| plugin-management:plugin-management | Checked which design plugins and skills are installed and usable before relying on them. | No skill of that exact name is installed; done with the plugin listing only. Nothing installed. |
| product-design:index | Routing: audit first, then ideate, then build. | None. |
| ui-styling | CSS structure: tokens only, no new dependency, native `details` for folds, grid and flex for layout. | shadcn and Tailwind not adopted; the app is vanilla CSS and adding them would be a rewrite with no user benefit. |
| ui-ux-pro-max | Checklist applied: 44px targets, visible focus, reduced motion, 390/1440 widths, contrast of text tokens. | Its style suggestion (claymorphism, purple) was rejected: the brief keeps green and opaque surfaces. |
| web-design-guidelines | Review of `ui.css`, `home.ts`, `review.ts`, `library.ts` against the Vercel guideline list; findings below. | The fetch returned the rule sections in summary, not every rule verbatim. |
| frontend-design | One memorable element (the tally), quiet everything else; plain copy that names the action ("Start review", "Finish here", "Practice the 3 you missed"). | None. |
| product-design:audit | Screenshot audit of v3 that opens `UI-V4.md`, and a second pass on v4 shots that found the defects listed below. | None. |

### Proof of invocation

On 2026-11-17 Noah asked for every named skill to be invoked explicitly, with proof. `output/redesign-evidence/skills/invocations.md` lists each `Skill` tool call taken from this session's transcript, with its timestamp and the "Launching skill" result. It records 17 distinct skills, including all nine Noah named that day: `product-design`, `web-design-guidelines`, `ui-ux-pro-max:ui-ux-pro-max`, `ui-ux-pro-max:ui-styling`, `find-skills`, `figma:figma-use`, `magicpath:magicpath`, `design` and `brainstorming`. The same folder holds what each one produced in that pass:

- `find-skills.txt`: search results. The only education UI skill found has 1 install, so nothing was installed.
- `ui-ux-pro-max.txt`: the UX and product searches. Its claymorphism suggestion is still rejected.
- `design-qa.md`: the comparison against Figma, two iterations.
- `magicpath-src/`: the MagicPath component source.

`product-design` itself is an empty stub ("TODO"), so its sub-skills `index`, `audit`, `ideate` and `design-qa` did the work.

### Guideline findings

Fixed in this pass:

- First-time steps on Home wrapped one word per line (grid with a loose text node). Now a positioned counter.
- Amber used for both due and primary action. Primary is now green everywhere.
- Zero-day streak shown as an amber tag. Hidden at zero.
- Receipt fold count misaligned; Progress top row unequal height.
- Selected row in Search and current page in More were amber; both are green now. The amber focus ring is kept.
- Settings described the backdrop as split-flap boards; it now says word parts join into terms.

Passing: one `h1` per screen; state sentence on Home is `aria-live`; schedule note in Review is `role="status"`; Manage has `aria-expanded` and keeps focus; folds are native `details`; a global `prefers-reduced-motion` rule removes animation and transitions; `color-scheme` set per theme; Settings is a native `dialog`, focus moves in and returns on Escape.

Left as they are (earlier code, outside this pass): `src/launcher.css:7` removes the outline on the search field and shows focus on the bar underline instead; the chapter list in Courses is not virtualised (51 rows); `theme-color` meta is a single dark value.

## What I verified myself

- Review loop by keyboard, start to receipt, 11 items, at 1440 light and 390 dark: no page errors, focus lands on the first receipt action, receipt counts match the answers given.
- Empty account: Home (desktop light, phone dark) and Review empty state.
- Courses: Manage shows and hides the tools and keeps focus; Earlier tests opens and stays open across a repaint.
- Settings overlay: opens as a dialog with focus inside, Escape closes it and focus returns.
- Progress at 1440: the two top panels are equal height.
- Screenshots inspected: Home, Courses, Progress, Quiz (desktop and phone), Review word and receipt, light and dark.
- `pnpm exec tsc --noEmit` clean. Local run of the CI steps: see the result line in the commit message and `ci-v4/`.

## Limits

- **No evidence of learning or return.** Nothing here was measured with learners. The design follows general findings (retrieval before reveal, immediate corrective feedback, spaced review), but whether this build improves retention, or how often someone comes back, is unknown. Those are separate questions and neither is answered.
- Flashcards, Learn, Match, Test, Spell, Mistakes, History and the quiz screen were restyled, not restructured.
- Error states: only Home's "Could not check what is due" path was read in code; it was not forced in the browser. Loading states were seen only in passing.
- Tablet widths (768, 1024) were not captured.
- Figma has no dark frames (the plan allows one variable mode). The MagicPath component covers only the study loop, not Courses or Progress.
- The fixture account is small (15 records), so long lists and long sessions are not shown.
