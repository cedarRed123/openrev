# FREV redesign: handoff

Written 2026-11-16. Nothing here has been pushed, merged, deployed or published. It is all local, waiting for your review.

## Where it is

- Branch: `claude/priceless-poitras-48f24f`
- Worktree: `/Users/noah/Dev/frev-quiz-app/.claude/worktrees/priceless-poitras-48f24f`
- Start commit: `7d863cd98bbafe1d9705c7c1d17d7d8525de7230`
- Final commit: the tip of the branch (`git log -1`). The commit that adds this file is the last one.
- The earlier interfaces are kept and restorable in `archive/ui-v1/` and `archive/ui-v2/`.

## How to open it

```bash
pnpm install
```

```bash
pnpm run dev:local
```

Open the address the terminal prints and click **Sign in locally** (never Google). This uses the local Auth and Firestore emulators only, so your real study data is not touched. It needs Java for the emulators. Do not run plain `pnpm run dev` and sign in: the worktree's ignored `.env.local` points at the real project.

A fresh local account is empty. To see the app with study history, seed the emulator after it starts:

```bash
node output/redesign-evidence/harness/fixture.mjs seed output/redesign-evidence/harness/fixture-baseline.json --age-days 3
```

## What the design is

The interface is called "Boards". It borrows from departure boards and wayfinding signs: a dark green title band opens each screen, lists are boards of rows, and the one number that matters on a screen is shown as split-flap digits. Surfaces are solid, never see-through. Green is the main action colour and amber marks what needs attention.

- **Type.** Titles, card terms and feedback verdicts use the serif Literata, set fairly light, which brings back the calm of the original. Barlow Condensed is kept for digits, tags, tabs and buttons. Barlow is the body text.
- **Backdrop.** Word parts (prefix, root, suffix) drift and join into real course terms behind the page. It can be set to moving, still or off, and it is drawn on a canvas so it does not slow the page.
- **Day and night.** Day is light throughout, night is dark throughout. Auto switches at 6:30 pm.
- **Navigation.** The "fr." logo is home. The bar holds Courses, Review, Flashcards, Progress, Search and More. On a phone the bar moves to the bottom.
- **Motion.** A new screen's blocks rise and fade in once. Motion otherwise answers an action. Both the system reduced-motion setting and the in-app Motion switch turn it off.
- **Settings.** Settings and AI settings open over the screen you are on, with Discard and Save at the bottom right. Theme and backdrop preview live; Discard puts them back.

The full specification is `docs/redesign/UI-V3.md`. The backdrop is described in `docs/redesign/BACKDROP.md`.

## What changed beyond looks

- Home is a study plan: what is due, the next test, the recall forecast, and where to continue.
- Every screen was rebuilt on one design system (`src/ui/ui.css`) in place of several stylesheets.
- Screens load as separate chunks, so opening a screen downloads far less (numbers below).
- No feature was removed. Every route, mode, shortcut, stored value and Firestore path is kept.

## After the outside review

Codex reviewed the build and reported twelve findings. Fixed:

- Typing in Search or More while a review card was open could reveal and grade the card. Keys pressed inside an open dialog no longer reach the screen behind it. This was a fault introduced by the rebuild.
- Review said "nothing due" when the queue had failed to load. It now says it could not load and offers a retry. The end screen says when it could not check what is left.
- Home and Courses waited forever if progress could not be read. They now show the load-failure panel.
- Keyboard focus was lost after a redraw. It now returns to the control you used in three places: the flashcard (Next, Back, rating), the Word bank list pager (Previous, Next; at the first or last page it moves to the button that still works, and the new page number is announced), and Courses (marking done, collapsing a group).
- A new learner saw a 0% recall forecast and "nothing to review" with no explanation. The copy now says reviews begin after the first answers.
- The flashcard counter and key hints were hard to read on the green field. They use a new token, `--field-ink`.
- The Word bank header repeated the term count. The duplicate is gone.
- In AI settings, a slow "fetch models" reply could write into a list that had been replaced. It is now ignored.

Not changed on purpose: the level columns on Courses, which you asked for.

### Second round (Codex's follow-up on commit `90b58c2`)

Codex read the first round and raised four more faults and one reporting correction. All five were accepted.

| | What was wrong | What changed | How it was checked | What is still open |
| --- | --- | --- | --- | --- |
| R1 | A save or load that finished late could close or change a Settings dialog opened afterwards. | Each opening has a number; late work from an older opening changes nothing. Closing during a save does not cancel the save: the request is already sent and completes. A failed save keeps the dialog open and the Discard button becomes Close. | Browser: held the AI save, closed, opened Settings, released the save: the new dialog stayed open and untouched. Also Save, Discard, click outside, close-then-reopen at once, and switching kind while loading. | A rejected (failed) save was not forced in the browser. Esc was exercised by closing the dialog from script, not by a real key press. |
| R2 | A previewed theme, background, motion or game setting was written to storage before Save, so a reload kept it. | While Settings is open, choices are held in memory (`src/ui/draft.ts`) and only Save writes them. | Browser: changed all four, confirmed storage unchanged while the screen showed the preview, reloaded, all four were back. Save then persisted; Discard, close and click outside restored. | Closing the tab was not tested separately; it takes the same path as a reload (nothing was written). A failed AI save still keeps its settings on this device, as its message says. |
| R3 | Paging the Word bank list dropped keyboard focus. | Focus goes to the same button on the new page, or to the other one at the first or last page; the page number is announced to screen readers; the "Showing N" count is now right on the last page. | Browser: Next, Previous back to page 1, and through to page 53 of 53. Courses checked too: focus stays after marking done and after collapsing. | Not heard in a screen reader. Courses reorder could not be tried: the test account has one folder. |
| R4 | At the end of a review, a failed load could still be shown as "0 still due". | The end count now uses strict loading, counts questions and words separately, and says "At least N still due. The rest could not be checked" or "Could not check what is still due" when either part fails. "Keep reviewing" stays unless zero is verified. | Browser: a normal session end ("10 still due today"); a forced offline start, which showed "Could not load what is due", and Try again, which recovered. | The partial failure at the end screen was not reproduced: the test account has no due questions, and data already loaded is not read again. That path is checked by reading the code only. |
| R5 | The speed table read as "screens open 2 to 4 times faster". | Relabelled and rescoped below. | Read the harness: it measures code loading on a signed-out page. | No end-to-end measurement exists. |

Also changed: Review on an account that has never answered anything now says "Nothing to review yet" instead of "All caught up".

## Screenshots

In `output/redesign-evidence/shots/` (git-ignored, on this machine only):

- `before/`: the original interface.
- `v3-final/` and `v3-elegant/`: the current interface, light and dark, desktop and phone, for Home, Courses, Quiz, Review, Mistakes, Word bank, Learn, Match, Test, Spell, Progress, History and More.

- `v3-review2/`: taken after the review fixes. Settings and AI settings as overlays (desktop both themes, phone both themes for Settings), Home, Courses, Review and Word bank. `v3-review2/fresh/` is an empty account: Home and Review for a learner who has answered nothing.

The `v3-final/` and `v3-elegant/` sets predate the review fixes; for the screens in `v3-review2/`, that set is the current one.

## Speed, before and after

Production build, measured in Chrome with a 4x slower processor and a 9 Mbps connection, cache off, median of 5 runs. Raw files are in `output/redesign-evidence/perf/`.

| Measure | Before | After |
| --- | --- | --- |
| Startup JavaScript | 117.4 kB (37.9 gzip) | 130.0 kB (42.7 gzip) |
| Startup transfer | 189.3 kB, 11 requests | 293.8 kB, 18 requests |
| First paint | 212 ms | 260 ms |
| Load the Home screen code | 796 ms, 712.8 kB | 273 ms, 35.0 kB |
| Load the Quiz screen code | 692 ms, 543.3 kB | 282 ms, 78.5 kB |
| Load the Review screen code | 682 ms, 546.2 kB | 354 ms, 84.1 kB |
| Load the Flashcards screen code | 811 ms, 720.2 kB | 180 ms, 46.0 kB |
| Load the Learn screen code | 875 ms, 726.4 kB | 250 ms, 52.9 kB |
| Load the Progress screen code | 871 ms, 728.5 kB | 446 ms, 264.8 kB |
| Load the History screen code | 671 ms, 505.2 kB | 168 ms, 39.3 kB |

What the "Load the … screen code" rows measure: downloading, parsing and running the code for one screen, on a signed-out page, with no Firebase traffic. They do not include signing in, fetching study data, drawing the screen, or reaching the first question you can answer. So the honest reading is narrow: each screen's code now arrives in roughly a third to a half of the time and is far smaller. It is not a measurement that whole study screens, or the app in general, are that much faster. End-to-end time to a usable screen was not measured.

Startup got heavier: about 105 kB more is transferred before first paint and first paint is about 50 ms later. The cause was not broken down; the new fonts are the likely part. The "after" figures were taken at commit `e500b75` plus the first round of review fixes; they were not retaken after the second round.

## Checks run

On the final code, all passing:

- `pnpm exec tsc --noEmit`
- The thirteen steps of the CI `build` job, run locally through `output/redesign-evidence/ci.sh`: `check-firebase-build`, `check-multiple-answers`, `check-participation`, `check-word-analysis-interaction`, `check-quiz-async-explanation`, `check-word-analysis-progress`, `check-scheduler`, `check-quiz-audit 7.95 --skip-coverage`, `check-flashcards`, `check-word-bank-numbers`, `check-search`, `crossref-word-bank`, `pnpm run build`.
- No check was changed, skipped or weakened. No answer key or course text was changed.

Checked by hand in the browser against the local emulator: the shortcut fix (typing in Search and More over a review card), Settings and AI settings as overlays, Save and Discard, saving AI settings from the overlay, Space still revealing a review card, focus after Next and after rating a flashcard, the empty-account Home and Review, and the second-round items in the table above.

## Known limits

- Not checked in a browser: a failed AI settings save, the partial-failure wording at the end of a review, the Home and Courses load-failure panel, and the reference image on long phone image questions.
- Whether the app helps you remember more, or makes you want to come back, has not been measured. Passing checks say nothing about that.
- Not tested on a real phone or with a screen reader. Phone layouts were checked at emulated sizes only.
- Switching provider in AI settings still drops an unsaved draft for the previous provider.
- A chapter cannot be moved between folders from the interface. This was already so before the redesign (`moveChapter` in `src/folders.ts` has no caller).
- The Progress chart panels have uneven heights.
- The entrance fades whole panels for about half a second, which briefly breaks the "foreground is solid" rule.
- Codex's note about the reference image on phone image questions was not verified either way.
- The order of courses on the Courses screen was left as it was.
- Startup weight went up (see above).

## State of the gate

No push, no pull request, no merge into `main`, no deploy, no hosted preview, no workflow run. Commits exist only on the local branch. The automatic merge-and-deploy rule in `AGENTS.md` was not followed, by your instruction, and should stay off for this branch until you approve.
