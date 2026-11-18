/**
 * Daily review (#/review, #/review/<n>): focus mode. One item at a time in a single centred slab.
 * A start screen offers the session length (5, 15, 30 or everything) and the kind of items;
 * #/review/<n> skips it and starts a session of n. Due questions and due words come from the same
 * FSRS cards (reviewQueue / srsStore). The due list is frozen at load. Answers only touch the schedule
 * (`answerCard`), never a chapter's progress, so the chapter quizzes and Home stay as they were.
 */
import type { User } from 'firebase/auth';
import { escapeHtml } from '../dom';
import { isCorrect, isCorrectMultiple } from '../grading';
import { iconArrowRight, iconBolt, iconCheck, iconClose } from '../icons';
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

const frame = (inner: string, wide = false): string => `<div class="page ${wide ? '' : 'page--narrow'} rv">${inner}</div>`;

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

export async function renderReview(root: HTMLElement, user: User, limit?: number): Promise<void> {
  root.innerHTML = frame('<div class="card"><div class="skeleton" style="height:120px"></div></div>');
  let questions: ReviewItem[];
  let words: WordItem[];
  try {
    const at = endOfLocalDay();
    const cards = await refreshSrsForChapters(user.uid, chapterNumbers);
    questions = buildReviewQueue(cards, await loadReviewChapters(cards), at);
    // Words are optional: a failed load leaves the questions usable.
    try {
      const [terms] = await Promise.all([loadTermCards(user.uid, true), loadFlashcards()]);
      const byId = new Map(FLASHCARDS.map((t) => [termCardId(t.term, t.meaning), t]));
      words = Object.entries(terms)
        .filter(([id, card]) => card.state !== State.New && card.due <= at && byId.has(id) && !testsExpired(byId.get(id)!.tests, at))
        .map(([id, card]) => ({ id, entry: byId.get(id)!, card }))
        .sort((a, b) => retrievabilityAt(a.card, at) - retrievabilityAt(b.card, at) || a.card.due - b.card.due);
    } catch (error) {
      console.error('Failed to load due words', error);
      words = [];
    }
  } catch (error) {
    console.error('Failed to load due questions', error);
    if (!root.isConnected) return;
    root.innerHTML = frame('<div class="card empty" role="alert"><strong>Could not load your due questions</strong><button type="button" class="btn btn--primary">Retry</button></div>');
    root.querySelector('button')!.addEventListener('click', () => void renderReview(root, user, limit));
    return;
  }
  if (!root.isConnected) return;

  if (!questions.length && !words.length) {
    root.innerHTML = frame(`
      <div class="card card--deep empty rv-done">
        <span class="rv-mark">${iconCheck}</span>
        <strong>All caught up</strong>
        <span>No questions or words are due today.</span>
        <div class="cluster"><a class="btn btn--lime" href="#/">Back home</a><a class="btn" href="#/library">Browse courses</a></div>
      </div>`);
    return;
  }

  /** Mix kinds fairly: alternate questions and words, so a short session still has both. */
  const build = (kind: Kind, count?: number): Item[] => {
    const q: Item[] = kind === 'words' ? [] : questions.map((item) => ({ kind: 'q', q: item }));
    const w: Item[] = kind === 'questions' ? [] : words.map((item) => ({ kind: 'w', w: item }));
    const mixed: Item[] = [];
    for (let i = 0; i < Math.max(q.length, w.length); i++) { if (q[i]) mixed.push(q[i]!); if (w[i]) mixed.push(w[i]!); }
    return count ? mixed.slice(0, count) : mixed;
  };

  let session: Item[] = [];
  const results: { ok: boolean; item: Item; next?: Promise<SrsCard | undefined> }[] = [];

  // ---------- Start screen ----------
  const start = (): void => {
    let kind: Kind = 'both';
    const total = (): number => build(kind).length;
    const paint = (): void => {
      const n = total();
      const options = [5, 15, 30].filter((s) => s < n);
      root.innerHTML = frame(`
        <header class="page-head"><div><p class="eyebrow">${iconBolt}<span>Daily review</span></p><h1>Ready when you are</h1><p>Spaced review brings back what you are about to forget.</p></div></header>
        <section class="card card--deep rv-start">
          <div class="rv-total"><span class="num">${n}</span><span>to review today</span></div>
          <div class="cluster">
            <span class="chip chip--lime">${questions.length} question${questions.length === 1 ? '' : 's'}</span>
            <span class="chip chip--lime">${words.length} word${words.length === 1 ? '' : 's'}</span>
          </div>
          ${questions.length && words.length ? `<div class="seg" role="group" aria-label="What to review">${(['both', 'questions', 'words'] as Kind[]).map((k) => `<button type="button" data-kind="${k}" aria-pressed="${k === kind}">${k === 'both' ? 'Both' : k === 'questions' ? 'Questions' : 'Words'}</button>`).join('')}</div>` : ''}
          <p class="rv-pick">How many?</p>
          <div class="cluster rv-lengths">
            ${options.map((s) => `<button type="button" class="btn btn--lg rv-len" data-count="${s}">${s}</button>`).join('')}
            <button type="button" class="btn btn--lime btn--lg rv-len" data-count="0">${options.length ? `Everything (${n})` : `Start (${n})`}</button>
          </div>
        </section>`);
      root.querySelectorAll<HTMLButtonElement>('[data-kind]').forEach((b) => b.addEventListener('click', () => { kind = b.dataset.kind as Kind; paint(); }));
      root.querySelectorAll<HTMLButtonElement>('[data-count]').forEach((b) => b.addEventListener('click', () => {
        session = build(kind, Number(b.dataset.count) || undefined);
        show(session, 0, false);
      }));
      root.querySelector<HTMLElement>('[data-count="0"]')!.focus({ preventScroll: true });
    };
    paint();
  };

  // ---------- One item ----------
  const head = (index: number, items: Item[], practice: boolean): string => `
    <div class="rv-top">
      <div class="rv-count"><strong>${index + 1} of ${items.length}</strong>${practice ? '<span class="chip chip--warn">Practice</span>' : ''}</div>
      <div class="meter" role="progressbar" aria-valuemin="0" aria-valuemax="${items.length}" aria-valuenow="${index}" aria-label="Review progress"><i style="--v:${Math.round((index / items.length) * 100)}%"></i></div>
      <a class="btn btn--ghost btn--sm" href="#/" aria-label="Stop reviewing and go home">${iconClose}<span>Stop</span></a>
    </div>`;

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
      ? `<a class="rv-figure" href="${escapeHtml(question.image.src)}" target="_blank" rel="noopener noreferrer" title="Open original picture"><img src="${escapeHtml(question.image.src)}" alt="${escapeHtml(question.image.alt)}" decoding="async" /></a>`
      : section.figure ? `<div class="rv-figure">${sectionFigureHtml(section.figure)}</div>` : '';
    root.innerHTML = frame(`
      ${head(index, items, practice)}
      <section class="card rv-card${figure ? ' has-figure' : ''}" data-qkey="${escapeHtml(key)}">
        ${figure}
        <div class="rv-main">
          <p class="eyebrow">${escapeHtml(chapterLabel(chapter))} · ${escapeHtml(section.title)}</p>
          ${instructions ? `<p class="muted">${escapeHtml(instructions)}</p>` : ''}
          ${section.example ? `<p class="note note--info"><span><strong>Example:</strong> ${escapeHtml(section.example.prompt)} <b>${escapeHtml(section.example.answer)}</b></span></p>` : ''}
          <p class="rv-prompt" id="prompt-${escapeHtml(key)}">${escapeHtml(question.prompt)}</p>
          ${multiple ? '<p class="hint">Select all that apply.</p>' : ''}
          ${choices.length
            ? `<div class="rv-choices" role="${multiple ? 'group' : 'radiogroup'}" aria-labelledby="prompt-${escapeHtml(key)}">${shuffled(choices).map((c: string) => `<label class="rv-choice"><input class="choice-input" type="${multiple ? 'checkbox' : 'radio'}" name="choice-${escapeHtml(key)}" value="${escapeHtml(c)}" /><span>${escapeHtml(c)}</span></label>`).join('')}</div>`
            : `<div class="field"><label class="sr-only" for="rv-answer">Your answer</label><input id="rv-answer" class="input rv-input answer-input" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Type your answer" /></div>`}
          <div class="rv-actions">
            <button type="button" class="btn btn--primary btn--lg check-btn"${choices.length ? ' disabled' : ''}>Check</button>
            <button type="button" class="btn btn--lime btn--lg next-btn" hidden><span>${index + 1 < items.length ? 'Next' : 'Finish'}</span>${iconArrowRight}</button>
          </div>
          <div class="rv-feedback" role="status" aria-live="polite"></div>
        </div>
      </section>`, true);
    const card = root.querySelector<HTMLElement>('.rv-card')!;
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
        const label = c.closest('.rv-choice')!;
        if (isCorrect(c.value, question.answers)) label.classList.add('is-right');
        else if (c.checked) label.classList.add('is-wrong');
      });
      card.classList.toggle('is-correct', correct);
      card.classList.toggle('is-incorrect', !correct);
      const answers = multiple ? [`Select all: ${question.answers.join('; ')}`] : question.answers;
      card.querySelector('.rv-feedback')!.innerHTML = `<div class="note ${correct ? 'note--good' : 'note--bad'} rv-note"><div class="feedback">${builtinFeedbackHtml(correct, answers, question.explanation)}</div></div>`;
      checkBtn.hidden = true;
      nextBtn.hidden = false;
      nextBtn.focus();
    };
    card.querySelector('.rv-choices')?.addEventListener('change', () => { checkBtn.disabled = answered || !choiceInputs.some((c) => c.checked); });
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
      <section class="card rv-card rv-word">
        <p class="eyebrow">Word · ${escapeHtml(entry.kind)}</p>
        <p class="rv-term">${escapeHtml(entry.term)}</p>
        <p class="muted">What does it mean?</p>
        <div class="rv-reveal" hidden>
          <p class="rv-meaning">${escapeHtml(entry.meaning)}</p>
          ${entry.origin ? `<p class="muted">${escapeHtml(entry.origin)}</p>` : ''}
          ${entry.examples?.length ? `<p class="muted">Examples: ${entry.examples.map(escapeHtml).join(', ')}</p>` : ''}
        </div>
        <div class="rv-actions">
          <button type="button" class="btn btn--primary btn--lg show-btn">Show meaning <span class="kbd">Space</span></button>
          <button type="button" class="btn btn--danger btn--lg rate-btn" data-ok="0" hidden>Missed it <span class="kbd">1</span></button>
          <button type="button" class="btn btn--lime btn--lg rate-btn" data-ok="1" hidden>Knew it <span class="kbd">2</span></button>
        </div>
      </section>`, true);
    const card = root.querySelector<HTMLElement>('.rv-card')!;
    const showBtn = card.querySelector<HTMLButtonElement>('.show-btn')!;
    const rates = [...card.querySelectorAll<HTMLButtonElement>('.rate-btn')];
    let revealed = false;
    let rated = false;
    const reveal = (): void => {
      if (revealed) return;
      revealed = true;
      card.querySelector<HTMLElement>('.rv-reveal')!.hidden = false;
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
    root.innerHTML = frame('<div class="card"><div class="skeleton" style="height:140px"></div></div>');
    const now = Date.now();
    const scheduled = await Promise.all(results.map((r) => r.next ?? Promise.resolve(undefined)));
    // The shards `answerCard` mutated, merged again: no Firestore read, and `at` is taken fresh.
    const at = endOfLocalDay();
    const left = await Promise.all([
      loadSrsForChapters(user.uid, chapterNumbers).then(async (c) => buildReviewQueue(c, await loadReviewChapters(c), at).length),
      loadTermCards(user.uid).then((terms) => {
        const byId = new Map(FLASHCARDS.map((t) => [termCardId(t.term, t.meaning), t]));
        return Object.entries(terms).filter(([id, card]) => card.state !== State.New && card.due <= at && byId.has(id) && !testsExpired(byId.get(id)!.tests, at)).length;
      }),
    ]).then(([q, w]) => q + w).catch(() => 0);
    if (!root.isConnected) return;
    const misses = results.filter((r) => !r.ok).map((r) => r.item);
    const correct = results.length - misses.length;
    const buckets = new Map<string, number>();
    scheduled.forEach((card) => { if (card) { const label = comesBack(card.due, now); buckets.set(label, (buckets.get(label) ?? 0) + 1); } });
    const pct = results.length ? Math.round((correct / results.length) * 100) : 0;
    root.innerHTML = frame(`
      <header class="page-head"><div><p class="eyebrow">${iconCheck}<span>${practiced ? 'Practice' : 'Review'} complete</span></p><h1>${pct >= 80 ? 'Strong session' : pct >= 50 ? 'Good work' : 'Keep at it'}</h1></div></header>
      <div class="bento">
        <section class="card card--deep span-5 rv-score"><span class="num">${correct}</span><span>of ${results.length} correct · ${pct}%</span></section>
        <section class="card span-7">
          <div class="card-title"><h2>What comes back when</h2></div>
          ${buckets.size ? `<ul class="rows">${[...buckets].map(([label, n]) => `<li class="row"><span class="row-main">${escapeHtml(label)}</span><span class="chip">${n}</span></li>`).join('')}</ul>` : '<p class="muted">Schedules are saved with your next sync.</p>'}
        </section>
        <section class="card span-12">
          <div class="split">
            <p><strong>${left}</strong> still due today</p>
            <div class="cluster rv-end-actions">
              ${!practiced && misses.length ? `<button type="button" class="btn practice-btn">Practice misses (${misses.length})</button>` : ''}
              ${misses.length ? '<a class="btn" href="#/mistakes">Mistakes to review</a>' : ''}
              ${left ? '<a class="btn" href="#/review">Review more</a>' : ''}
              <a class="btn btn--primary" href="#/">Done</a>
            </div>
          </div>
        </section>
      </div>`, true);
    root.querySelectorAll<HTMLElement>('.btn').forEach((btn) => btn.addEventListener('keydown', ignoreHeldEnter));
    root.querySelector('.practice-btn')?.addEventListener('click', () => { results.length = 0; show(misses, 0, true); });
    root.querySelector<HTMLElement>('.btn.btn--primary')!.focus({ preventScroll: true });
  };

  if (limit) { session = build('both', limit); show(session, 0, false); } else start();
}
