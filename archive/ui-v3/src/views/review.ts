/**
 * Review (#/review): focus mode, one item at a time. There is no start screen: the route itself says
 * what to study, and the first item is on screen at once. #/review is everything due, #/review/<n> the
 * n items closest to being forgotten, #/review/questions and #/review/words one kind only. Home lists
 * these as rows. "Finish here" ends a session early and shows the summary, so any session can be made
 * shorter while it runs. Due questions and due words come from the same
 * FSRS cards (reviewQueue / srsStore). The due list is frozen at load. Answers only touch the schedule
 * (`answerCard`), never a chapter's progress, so the chapter quizzes and Home stay as they were.
 */
import type { User } from 'firebase/auth';
import { escapeHtml } from '../dom';
import { isCorrect, isCorrectMultiple } from '../grading';
import { iconArrowRight, iconCheck, iconClose } from '../icons';
import { flaps } from '../ui/flaps';
import { chapterLabel, loadReviewChapters, questionKey, reviewChapters } from '../quizzes';
import { buildReviewQueue, endOfLocalDay, type ReviewItem } from '../reviewQueue';
import { retrievabilityAt, termCardId, type SrsCard } from '../scheduler';
import { answerCard, loadSrsForChapters, loadTermCards, refreshSrsForChapters } from '../srsStore';
import { logAnswer } from '../studyStore';
import { FLASHCARDS, loadFlashcards, type TermEntry } from '../book/terms';
import { testsExpired } from '../data/schedule';
import { State } from 'ts-fsrs';
import { builtinFeedbackHtml, sectionFigureHtml, shuffled } from './quiz';
import './review.css';

const chapterNumbers = reviewChapters.map((c) => c.chapter);

interface WordItem { id: string; entry: TermEntry; card: SrsCard }
type Item = { kind: 'q'; q: ReviewItem } | { kind: 'w'; w: WordItem };
type Kind = 'both' | 'questions' | 'words';

const frame = (inner: string, wide = false): string => `<div class="view ${wide ? '' : 'view--narrow'} review">${inner}</div>`;

// A held Enter would otherwise run through Next and the end screen's buttons one press after another.
const ignoreHeldEnter = (event: KeyboardEvent): void => {
  if (event.key === 'Enter' && event.repeat) event.preventDefault();
};

const DAY = 86_400_000;
/** When a reviewed card comes back, in words the learner uses. */
function comesBack(due: number, now: number): string {
  const days = Math.round((due - now) / DAY);
  return days <= 0 ? 'Later today' : days === 1 ? 'Tomorrow' : days < 7 ? `In ${days} days` : days < 14 ? 'In about a week' : 'In two weeks or more';
}

export async function renderReview(root: HTMLElement, user: User, limit?: number, kind: Kind = 'both'): Promise<void> {
  root.innerHTML = frame('<div class="panel"><div class="ghost" style="height:120px"></div></div>');
  let questions: ReviewItem[];
  let words: WordItem[];
  let wordsFailed = false; // an unchecked word queue is not an empty one
  let studied = false; // anything answered before; a new learner has nothing to be caught up on
  const failed = (): void => {
    root.innerHTML = frame('<div class="panel blank" role="alert"><strong>Could not load what is due</strong><span>Check your connection, then try again.</span><button type="button" class="button button--go">Try again</button></div>');
    root.querySelector('button')!.addEventListener('click', () => void renderReview(root, user, limit, kind));
  };
  try {
    const at = endOfLocalDay();
    const cards = await refreshSrsForChapters(user.uid, chapterNumbers);
    questions = buildReviewQueue(cards, await loadReviewChapters(cards), at);
    studied = Object.keys(cards).length > 0;
    // Words are optional: a failed load leaves the questions usable.
    try {
      const [terms] = await Promise.all([loadTermCards(user.uid, true), loadFlashcards()]);
      studied ||= Object.keys(terms).length > 0;
      const byId = new Map(FLASHCARDS.map((t) => [termCardId(t.term, t.meaning), t]));
      words =Object.entries(terms)
        .filter(([id, card]) => card.state !== State.New && card.due <= at && byId.has(id) && !testsExpired(byId.get(id)!.tests, at))
        .map(([id, card]) => ({ id, entry: byId.get(id)!, card }))
        .sort((a, b) => retrievabilityAt(a.card, at) - retrievabilityAt(b.card, at) || a.card.due - b.card.due);
    } catch (error) {
      console.error('Failed to load due words', error);
      words = [];
      wordsFailed = true;
    }
  } catch (error) {
    console.error('Failed to load due questions', error);
    if (root.isConnected) failed();
    return;
  }
  if (!root.isConnected) return;
  if (wordsFailed && (!questions.length || kind === 'words')) return failed(); // nothing usable loaded: say so, never "all caught up"

  const caughtUp = (title: string, detail: string): void => {
    root.innerHTML = frame(`
      <div class="panel panel--sign blank">
        ${iconCheck}
        <strong>${title}</strong>
        <span class="dim">${detail}</span>
        <div class="line"><a class="button button--signal" href="#/">Back home</a><a class="button" href="#/library">Browse courses</a></div>
      </div>`);
  };
  if (!questions.length && !words.length) return studied ? caughtUp('All caught up', 'No questions or words are due today.') : caughtUp('Nothing to review yet', 'Answer questions in a chapter or study flashcards, and they come back here when it is time to review them.');

  /** Mix kinds fairly: alternate questions and words, so a short session still has both. */
  const build = (kind: Kind, count?: number): Item[] => {
    const q: Item[] = kind === 'words' ? [] : questions.map((item) => ({ kind: 'q', q: item }));
    const w: Item[] = kind === 'questions' ? [] : words.map((item) => ({ kind: 'w', w: item }));
    const mixed: Item[] = [];
    for (let i = 0; i < Math.max(q.length, w.length); i++) { if (q[i]) mixed.push(q[i]!); if (w[i]) mixed.push(w[i]!); }
    return count ? mixed.slice(0, count) : mixed;
  };

  const results: { ok: boolean; item: Item; next?: Promise<SrsCard | undefined> }[] = [];

  // ---------- One item ----------
  const head = (index: number, items: Item[], practice: boolean): string => `
    <div class="sign review-top">
      <div class="review-count">${flaps(index + 1, 'md', `Item ${index + 1} of ${items.length}`)}<span>of ${items.length}</span>${practice ? '<span class="tag tag--warn">Practice</span>' : ''}</div>
      <div class="gauge fill" role="progressbar" aria-valuemin="0" aria-valuemax="${items.length}" aria-valuenow="${index}" aria-label="Review progress"><i style="--v:${Math.round((index / items.length) * 100)}%"></i></div>
      <button type="button" class="button button--quiet button--small finish-btn">${iconClose}<span>Finish here</span></button>
    </div>`;
  /** "Finish here": show the summary for what was answered, or just leave when nothing was. */
  const wireFinish = (practice: boolean): void => {
    root.querySelector('.finish-btn')!.addEventListener('click', () => { if (results.length) void end(practice); else location.hash = '#/'; });
  };

  const advance = (items: Item[], index: number, practice: boolean): void => {
    if (index + 1 < items.length) show(items, index + 1, practice);
    else void end(practice);
  };

  const show = (items: Item[], index: number, practice: boolean): void => {
    const current = items[index]!;
    if (current.kind === 'w') showWord(items, index, practice, current.w);
    else showQuestion(items, index, practice, current.q);
    window.scrollTo({ top: 0 });
  };

  function showQuestion(items: Item[], index: number, practice: boolean, item: ReviewItem): void {
    const { chapter, section, question } = item;
    const key = questionKey(section.id, question.number);
    const choices = question.choices?.length
      ? question.choices
      : section.mode === 'drag-drop' ? [...new Set(section.questions.map((q) => q.answers[0] ?? ''))] : [];
    const instructions = section.mode === 'drag-drop' ? 'Pick the label for this slot.' : section.instructions;
    const multiple = question.multipleAnswers === true && choices.length > 0;
    // A reference image stays beside the prompt, the answer controls and the feedback.
    const figure = question.image
      ? `<a class="review-figure" href="${escapeHtml(question.image.src)}" target="_blank" rel="noopener noreferrer" title="Open original picture"><img src="${escapeHtml(question.image.src)}" alt="${escapeHtml(question.image.alt)}" decoding="async" /></a>`
      : section.figure ? `<div class="review-figure">${sectionFigureHtml(section.figure)}</div>` : '';
    root.innerHTML = frame(`
      ${head(index, items, practice)}
      <section class="panel review-item${figure ? ' has-figure' : ''}" data-qkey="${escapeHtml(key)}">
        ${figure}
        <div class="review-body">
          <p class="review-from">${escapeHtml(chapterLabel(chapter))}, ${escapeHtml(section.title)}</p>
          ${instructions ? `<p class="dim">${escapeHtml(instructions)}</p>` : ''}
          ${section.example ? `<p class="callout callout--info"><span><strong>Example:</strong> ${escapeHtml(section.example.prompt)} <b>${escapeHtml(section.example.answer)}</b></span></p>` : ''}
          <p class="review-prompt" id="prompt-${escapeHtml(key)}">${escapeHtml(question.prompt)}</p>
          ${multiple ? '<p class="help">Select all that apply.</p>' : ''}
          ${choices.length
            ? `<div class="review-choices" role="${multiple ? 'group' : 'radiogroup'}" aria-labelledby="prompt-${escapeHtml(key)}">${shuffled(choices).map((c: string) => `<label class="review-choice"><input class="choice-input" type="${multiple ? 'checkbox' : 'radio'}" name="choice-${escapeHtml(key)}" value="${escapeHtml(c)}" /><span>${escapeHtml(c)}</span></label>`).join('')}</div>`
            : `<div class="form-row"><label class="visually-hidden" for="review-answer">Your answer</label><input id="review-answer" class="textbox review-input answer-input" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Type your answer" /></div>`}
          <div class="review-actions">
            <button type="button" class="button button--go button--large check-btn"${choices.length ? ' disabled' : ''}>Check answer</button>
            <button type="button" class="button button--signal button--large next-btn" hidden><span>${index + 1 < items.length ? 'Next' : 'Finish'}</span>${iconArrowRight}</button>
          </div>
          <div class="review-feedback" role="status" aria-live="polite"></div>
        </div>
      </section>`, true);
    wireFinish(practice);
    const card = root.querySelector<HTMLElement>('.review-item')!;
    const input = card.querySelector<HTMLInputElement>('.answer-input');
    const choiceInputs = [...card.querySelectorAll<HTMLInputElement>('.choice-input')];
    const checkBtn = card.querySelector<HTMLButtonElement>('.check-btn')!;
    const nextBtn = card.querySelector<HTMLButtonElement>('.next-btn')!;
    let answered = false;
    const check = (): void => {
      const selected = choiceInputs.filter((c) => c.checked).map((c) => c.value);
      const value = input ? input.value : selected[0] ?? '';
      if (answered || !value.trim()) return;
      answered = true; // synchronous: a double click or a second Enter must not record twice
      const correct = multiple ? isCorrectMultiple(selected, question.answers) : isCorrect(value, question.answers);
      if (practice) { logAnswer({ s: 'quiz', ok: correct, c: chapter.chapter, k: key }); results.push({ ok: correct, item: items[index]! }); }
      else results.push({ ok: correct, item: items[index]!, next: answerCard(item.id, correct, { s: 'quiz', c: chapter.chapter, k: key }) });
      if (input) input.disabled = true;
      choiceInputs.forEach((c) => {
        c.disabled = true;
        const label = c.closest('.review-choice')!;
        if (isCorrect(c.value, question.answers)) label.classList.add('is-right');
        else if (c.checked) label.classList.add('is-wrong');
      });
      card.classList.toggle('is-correct', correct);
      card.classList.toggle('is-incorrect', !correct);
      const answers = multiple ? [`Select all: ${question.answers.join('; ')}`] : question.answers;
      card.querySelector('.review-feedback')!.innerHTML = `<div class="callout ${correct ? 'callout--good' : 'callout--bad'} review-note"><div class="feedback">${builtinFeedbackHtml(correct, answers, question.explanation)}</div></div>`;
      checkBtn.hidden = true;
      nextBtn.hidden = false;
      nextBtn.focus();
    };
    card.querySelector('.review-choices')?.addEventListener('change', () => { checkBtn.disabled = answered || !choiceInputs.some((c) => c.checked); });
    checkBtn.addEventListener('click', check);
    // preventDefault so the same press does not also activate the Next button that check() focuses.
    input?.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      if (!event.repeat) check();
    });
    nextBtn.addEventListener('keydown', ignoreHeldEnter);
    nextBtn.addEventListener('click', () => advance(items, index, practice));
    (input ?? choiceInputs[0])?.focus({ preventScroll: true });
  }

  function showWord(items: Item[], index: number, practice: boolean, word: WordItem): void {
    const { entry } = word;
    root.innerHTML = frame(`
      ${head(index, items, practice)}
      <section class="panel review-item review-word">
        <p class="review-from">Word, ${escapeHtml(entry.kind)}</p>
        <p class="review-term">${escapeHtml(entry.term)}</p>
        <p class="dim">What does it mean?</p>
        <div class="review-reveal" hidden>
          <p class="review-meaning">${escapeHtml(entry.meaning)}</p>
          ${entry.origin ? `<p class="dim">${escapeHtml(entry.origin)}</p>` : ''}
          ${entry.examples?.length ? `<p class="dim">Examples: ${entry.examples.map(escapeHtml).join(', ')}</p>` : ''}
        </div>
        <div class="review-actions">
          <button type="button" class="button button--go button--large show-btn">Show meaning <span class="keycap">Space</span></button>
          <button type="button" class="button button--danger button--large rate-btn" data-ok="0" hidden>Missed it <span class="keycap">1</span></button>
          <button type="button" class="button button--signal button--large rate-btn" data-ok="1" hidden>Knew it <span class="keycap">2</span></button>
        </div>
      </section>`, true);
    wireFinish(practice);
    const card = root.querySelector<HTMLElement>('.review-item')!;
    const showBtn = card.querySelector<HTMLButtonElement>('.show-btn')!;
    const rates = [...card.querySelectorAll<HTMLButtonElement>('.rate-btn')];
    let revealed = false;
    let rated = false;
    const reveal = (): void => {
      if (revealed) return;
      revealed = true;
      card.querySelector<HTMLElement>('.review-reveal')!.hidden = false;
      showBtn.hidden = true;
      rates.forEach((b) => (b.hidden = false));
      rates[1]!.focus();
    };
    const rate = (ok: boolean): void => {
      if (!revealed || rated) return;
      rated = true;
      if (practice) { logAnswer({ s: 'cards', ok, k: word.id.slice(2) }); results.push({ ok, item: items[index]! }); }
      else results.push({ ok, item: items[index]!, next: answerCard(word.id, ok, { s: 'cards', k: word.id.slice(2) }) });
      advance(items, index, practice);
    };
    showBtn.addEventListener('click', reveal);
    rates.forEach((b) => { b.addEventListener('keydown', ignoreHeldEnter); b.addEventListener('click', () => rate(b.dataset.ok === '1')); });
    const keys = (event: KeyboardEvent): void => {
      if (!card.isConnected) { document.removeEventListener('keydown', keys); return; }
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === ' ' && !revealed) { event.preventDefault(); reveal(); }
      else if (revealed && event.key === '1') rate(false);
      else if (revealed && event.key === '2') rate(true);
    };
    document.addEventListener('keydown', keys);
    showBtn.focus({ preventScroll: true });
  }

  // ---------- End screen ----------
  const end = async (practiced: boolean): Promise<void> => {
    root.innerHTML = frame('<div class="panel"><div class="ghost" style="height:140px"></div></div>');
    const now = Date.now();
    const scheduled = await Promise.all(results.map((r) => r.next ?? Promise.resolve(undefined)));
    // The shards `answerCard` mutated, merged again: no Firestore read, and `at` is taken fresh.
    const at = endOfLocalDay();
    // Strict loads: without it a shard that fails to load counts as empty, and "0 still due" would be a guess.
    const [dueQuestions, dueWords] = await Promise.allSettled([
      loadSrsForChapters(user.uid, chapterNumbers, true).then(async (c) => buildReviewQueue(c, await loadReviewChapters(c), at).length),
      loadTermCards(user.uid, true).then((terms) => {
        const byId = new Map(FLASHCARDS.map((t) => [termCardId(t.term, t.meaning), t]));
        return Object.entries(terms).filter(([id, card]) => card.state !== State.New && card.due <= at && byId.has(id) && !testsExpired(byId.get(id)!.tests, at)).length;
      }),
    ]);
    const counted = [dueQuestions, dueWords].flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
    const left = counted.reduce((sum, n) => sum + n, 0);
    const checked = counted.length === 2; // both counts are real; otherwise `left` is only what could be counted
    if (!root.isConnected) return;
    const misses = results.filter((r) => !r.ok).map((r) => r.item);
    const correct = results.length - misses.length;
    const buckets = new Map<string, number>();
    scheduled.forEach((card) => { if (card) { const label = comesBack(card.due, now); buckets.set(label, (buckets.get(label) ?? 0) + 1); } });
    const pct = results.length ? Math.round((correct / results.length) * 100) : 0;
    root.innerHTML = frame(`
      <header class="sign review-end">
        <div><p class="sign-where">${practiced ? 'Practice' : 'Review'} finished</p><h1>${pct >= 80 ? 'Strong session' : pct >= 50 ? 'Good work' : 'Keep at it'}</h1></div>
        <div class="figure">${flaps(`${correct}/${results.length}`, 'lg', `${correct} of ${results.length} correct`)}<small>correct, ${pct}%</small></div>
      </header>
      <div class="grid">
        <section class="panel col-7">
          <div class="panel-head"><h2>When these come back</h2></div>
          ${buckets.size ? `<ul class="board">${[...buckets].map(([label, n]) => `<li class="board-row"><span class="board-lead">${n}</span><span class="board-main">${escapeHtml(label)}</span></li>`).join('')}</ul>` : '<p class="dim">Schedules are saved with your next sync.</p>'}
        </section>
        <section class="panel col-5 col">
          ${checked ? `<p><strong>${left}</strong> still due today</p>`
            : left ? `<p>At least <strong>${left}</strong> still due today. The rest could not be checked.</p>`
            : '<p>Could not check what is still due.</p>'}
          ${wordsFailed ? '<p class="callout callout--warn" role="status">Due words did not load this time, so this session had questions only. Open Review again to pick them up.</p>' : ''}
          <div class="col review-end-actions" style="--s: 8px">
            ${left || !checked ? '<a class="button button--go" href="#/review">Keep reviewing</a>' : ''}
            ${!practiced && misses.length ? `<button type="button" class="button practice-btn">Practice the ${misses.length} you missed</button>` : ''}
            ${misses.length ? '<a class="button" href="#/mistakes">Mistakes to review</a>' : ''}
            <a class="button${left || !checked ? '' : ' button--go'} done-btn" href="#/">Done</a>
          </div>
        </section>
      </div>`, true);
    root.querySelectorAll<HTMLElement>('.button').forEach((btn) => btn.addEventListener('keydown', ignoreHeldEnter));
    root.querySelector('.practice-btn')?.addEventListener('click', () => { results.length = 0; show(misses, 0, true); });
    root.querySelector<HTMLElement>('.review-end-actions .button')!.focus({ preventScroll: true });
  };

  const session = build(kind, limit);
  if (!session.length) return caughtUp(kind === 'words' ? 'No words are due' : 'No questions are due', 'Home lists everything else that is ready.');
  show(session, 0, false);
}
