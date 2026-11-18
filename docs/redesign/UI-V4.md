# Interface v4: "Desk"

Written 2026-11-17. This replaces `UI-V3.md` as the description of the current interface. Interface v3 is kept, restorable, in `archive/ui-v3/`.

## Why v3 was not enough

v3 ("Boards") was a consistent visual system, but its screens were dashboards. Looking at the v3 screenshots as a learner with ten minutes:

- **Home** opened on a greeting, two split-flap numbers, four start rows of equal weight, a 77-item to-do list, an overall dial, a week chart and a test table. Nothing said "do this now".
- **Review**, the core loop, put one card at the left edge of a wide panel. Rating a word moved straight on with no word about what the rating did.
- **Courses** showed eight icon buttons and four study tools before the first chapter, and the chapters for the next test were at the bottom of a list of 51.
- **Progress** opened on how many minutes were studied, not on what is remembered.
- A saturated green field with moving word labels surrounded every screen, and amber was used both for "due" and for the primary button.

v3 answered "what does this product look like". It did not answer "what should I do next, and did it work".

## What v4 is for

An education product for one course (medical terminology) with tests on fixed dates. Goals, in order:

1. **Start or resume in one action.** Every main screen has one dominant button that begins the most useful study available.
2. **Low load.** One question per screen during study. Lists that are not the task are folded.
3. **Feedback that teaches.** After each answer: right or wrong, the answer, the reason, and when the item returns.
4. **Evidence of learning, shown plainly.** What was recalled, what was missed, what the next test covers.

Non-goals: new study modes, new stored data, points or badges, any change to answer keys, course text, scheduling (FSRS) or Firestore paths.

**Retention and return are different things.** Nothing in v4 has been measured for either. The design uses practices with good evidence behind them in general (retrieval before reveal, immediate corrective feedback, spaced review ordered by forgetting), but whether this build improves what a learner remembers, or how often they come back, is unknown until it is measured.

## Three directions considered

Concept images are in `output/redesign-evidence/v4/ideate/`.

| | Direction | Idea | Verdict |
| --- | --- | --- | --- |
| A | **Today desk** | Home is one sheet: a sentence saying what is ready, one button, quiet alternatives. | **Chosen.** Least to read before starting. |
| B | **Route to the test** | Home is a path of chapters leading to the next test date. | Borrowed as a secondary panel: the test, its date and one tick per chapter it covers. As the whole Home it hides daily review, which is the higher-value habit. |
| C | **Cockpit** | Gauges and counters for everything (what v3 did). | Rejected. Many numbers of equal weight, no next step. |

## The system

- **One action per screen.** `.lead` holds a large green button and one line of plain detail. Other ways in are `.also` rows: a title, a short explanation, an arrow.
- **Colour means something.** Green is the action and "recalled". Red is "missed". Amber is only "due" or "next test". The old amber button class now renders green.
- **The tally.** `.tally` is a strip with one tick per item. It is the session meter in Review (answered ticks turn green or red, the current one is tall), the receipt at the end of a session, and the chapter count on the road to a test. It is the one recurring motif; it replaces split-flap digits on the study path.
- **The stage.** `.stage` is a narrow centred column for study. A word sits alone in the middle of its card.
- **Field.** Day mode uses a pale sage field with the word-joinery backdrop drawn quietly on it; night mode is dark throughout. Panels are opaque. Backdrop motion still obeys the system setting and the in-app Motion and Background switches.
- **Type** is unchanged: Literata for titles and terms, Barlow for text, Barlow Condensed for buttons, tags and counts.
- **Folds.** `.fold` (a native `details`) holds what is not the task: tests and grades on Home, earlier tests on Courses, what was missed on the receipt.

## Screen by screen

### Home (Today)

- A sentence states the situation: "11 words are ready to review", "You are caught up for today", "Start with your first chapter", or "Could not check what is due".
- One button: Start review, or Continue/Start the current chapter.
- Rows under it, only when they apply: Quick five, Questions only, Words only, Continue, Drills due, Mistakes to review.
- A first-time learner also gets three numbered lines on how the loop works.
- **Road to the test:** days left, date, one tick per chapter the test covers (finished, started, not started), and the recall forecast when there is one.
- **This week:** answers per day and the overall count. The streak shows only when it is above zero and game features are on.
- **To do:** the next test's items first, three shown, the rest folded. Checkboxes behave as before.
- **Tests and grades** are folded to one line. Other places are plain links at the foot.

### Review

- Head: "3 of 11", the tally, Finish here.
- Word: the term alone. "Say what it means, then check." Space shows the meaning; 1 or 2 rates it. Keys are unchanged.
- Question: unchanged answer modes and feedback; a reference image still sits beside the question.
- Under the card: "Last one: missed. It comes back tomorrow." This is read from the schedule the answer produced.
- End: "8 of 11 recalled", the tally in answer order, when the items come back, **what was missed with the answer beside each**, what is still due (with the strict wording from the earlier review fixes), then Keep reviewing, Practice the missed ones, Mistakes, Done.

### Courses

- Continue button at the top.
- Inside a folder: the next test's chapters first, later tests after, tests already sat folded under "Earlier tests". Then the Next up list, then pinned study tools.
- Reorder, book, study tools, rename and delete appear only after pressing Manage on that folder.
- The level columns and every folder feature remain.

### Progress

- Opens on predicted retention for the next test and accuracy by chapter. Study activity (time, sessions, charts) follows under its own heading. All charts and the grade form remain.

### Everything else

Quiz, Flashcards, Learn, Match, Test, Spell, Mistakes, History, Settings and AI settings take the new tokens (field, borders, green actions, green progress bars). Their structure is unchanged in this pass.

## Rules kept from earlier decisions

Green primary. The "fr." logo is Home. Courses is in the bar. Opaque foreground. Day all light, night all dark. Settings and AI settings open as an overlay with Discard and Save at the bottom right, and a preview is not stored until Save. All Codex review fixes from commits `90b58c2` and `fea3dec` are untouched.
