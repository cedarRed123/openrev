import type { User } from 'firebase/auth';
import { escapeHtml } from '../dom';
import { isCorrect, isCorrectMultiple } from '../grading';
import { chapterLabel, loadReviewChapters, questionKey, reviewChapters } from '../quizzes';
import { buildReviewQueue, endOfLocalDay, type ReviewItem } from '../reviewQueue';
import { answerCard, loadSrsForChapters, refreshSrsForChapters } from '../srsStore';
import { logAnswer } from '../studyStore';
import { builtinFeedbackHtml, sectionFigureHtml, shuffled } from './quiz';

const chapterNumbers = reviewChapters.map((c) => c.chapter);

const screenHtml = (inner: string): string => `<div class="quiz-screen review-screen">${inner}</div>`;

// A held Enter would otherwise run through Next and the end screen's buttons one press after another.
const ignoreHeldEnter = (event: KeyboardEvent): void => {
  if (event.key === 'Enter' && event.repeat) event.preventDefault();
};

/**
 * Daily review: the due quiz questions, one at a time. The list is frozen at load. Answers only touch the
 * schedule (`answerCard`), never the chapter's progress, so the chapter quiz and home progress stay as they were.
 */
export async function renderReview(root: HTMLElement, user: User, limit?: number): Promise<void> {
  root.innerHTML = screenHtml('<p class="loading">Loading…</p>');
  let session: ReviewItem[];
  try {
    const at = endOfLocalDay();
    const cards = await refreshSrsForChapters(user.uid, chapterNumbers);
    const queue = buildReviewQueue(cards, await loadReviewChapters(cards), at);
    session = limit ? queue.slice(0, limit) : queue;
  } catch (error) {
    console.error('Failed to load due questions', error);
    if (!root.isConnected) return;
    root.innerHTML = screenHtml('<p role="alert">Could not load your due questions</p><button type="button" class="btn btn-primary">Retry</button>');
    root.querySelector('button')!.addEventListener('click', () => void renderReview(root, user, limit));
    return;
  }
  if (!root.isConnected) return;
  if (!session.length) {
    root.innerHTML = screenHtml('<p>No quiz questions due today</p><a href="#/">Back home</a>');
    return;
  }

  const misses: ReviewItem[] = [];

  const show = (items: ReviewItem[], index: number, practice: boolean): void => {
    const item = items[index]!;
    const { chapter, section, question } = item;
    const key = questionKey(section.id, question.number);
    const choices = question.choices?.length
      ? question.choices
      : section.mode === 'drag-drop'
        ? [...new Set(section.questions.map((q) => q.answers[0] ?? ''))]
        : [];
    const instructions = section.mode === 'drag-drop' ? 'Pick the label for this slot.' : section.instructions;
    const multipleAnswers = question.multipleAnswers === true && choices.length > 0;
    // The Next button is in the layout from the start so showing it later cannot shift Check.
    root.innerHTML = screenHtml(`
      <p class="eyebrow">${escapeHtml(chapterLabel(chapter))}</p>
      <section class="quiz-section">
        <h2>${escapeHtml(section.title)}</h2>
        ${instructions ? `<p class="section-instructions">${escapeHtml(instructions)}</p>` : ''}
        ${section.example ? `<div class="worked-example"><strong>Example:</strong> ${escapeHtml(section.example.prompt)} <span class="example-answer">${escapeHtml(section.example.answer)}</span></div>` : ''}
        ${section.figure ? sectionFigureHtml(section.figure) : ''}
        <ol class="question-list">
          <li class="question-card" data-qkey="${escapeHtml(key)}">
            <p class="question-prompt" id="prompt-${escapeHtml(key)}">${escapeHtml(question.prompt)}</p>
            ${question.image ? `<a href="${escapeHtml(question.image.src)}" target="_blank" rel="noopener noreferrer" title="Open original picture"><img class="question-image${question.image.fullPage ? ' question-image-full-page' : ''}" src="${escapeHtml(question.image.src)}" alt="${escapeHtml(question.image.alt)}" loading="lazy" decoding="async" /></a>` : ''}
            ${multipleAnswers ? '<p class="hint">Select all that apply.</p>' : ''}
            <div class="answer-row">
              ${choices.length
                ? `<div class="choice-options" role="${multipleAnswers ? 'group' : 'radiogroup'}" aria-labelledby="prompt-${escapeHtml(key)}">${shuffled(choices).map((choice) => `<label class="choice-option"><input class="choice-input" type="${multipleAnswers ? 'checkbox' : 'radio'}" name="choice-${escapeHtml(key)}" value="${escapeHtml(choice)}" /><span>${escapeHtml(choice)}</span></label>`).join('')}</div>`
                : `<input class="answer-input" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Your answer" />`}
              <button class="check-btn btn btn-primary"${choices.length ? ' disabled' : ''}>Check</button>
              <button type="button" class="next-btn btn btn-primary" style="visibility: hidden">Next</button>
            </div>
            <div class="feedback" role="status"></div>
          </li>
        </ol>
      </section>`);
    const card = root.querySelector<HTMLElement>('.question-card')!;
    const input = card.querySelector<HTMLInputElement>('.answer-input');
    const choiceInputs = [...card.querySelectorAll<HTMLInputElement>('.choice-input')];
    const checkBtn = card.querySelector<HTMLButtonElement>('.check-btn')!;
    const nextBtn = card.querySelector<HTMLButtonElement>('.next-btn')!;

    let answered = false;
    const check = (): void => {
      const selected = choiceInputs.filter((choice) => choice.checked).map((choice) => choice.value);
      const value = input ? input.value : selected[0] ?? '';
      if (answered || !value.trim()) return;
      answered = true; // synchronous: a double click or a second Enter must not record twice
      const correct = multipleAnswers ? isCorrectMultiple(selected, question.answers) : isCorrect(value, question.answers);
      if (practice) logAnswer({ s: 'quiz', ok: correct, c: chapter.chapter, k: key });
      else {
        void answerCard(item.id, correct, { s: 'quiz', c: chapter.chapter, k: key });
        if (!correct) misses.push(item);
      }
      if (input) input.disabled = true;
      choiceInputs.forEach((choice) => (choice.disabled = true));
      card.classList.toggle('is-correct', correct);
      card.classList.toggle('is-incorrect', !correct);
      const feedbackAnswers = multipleAnswers ? [`Select all: ${question.answers.join('; ')}`] : question.answers;
      card.querySelector('.feedback')!.innerHTML = builtinFeedbackHtml(correct, feedbackAnswers, question.explanation);
      checkBtn.disabled = true;
      nextBtn.style.visibility = 'visible';
      nextBtn.focus();
    };

    card.querySelector('.choice-options')?.addEventListener('change', () => {
      checkBtn.disabled = answered || !choiceInputs.some((choice) => choice.checked);
    });
    checkBtn.addEventListener('click', check);
    // preventDefault, as in the quiz: otherwise the same press also activates the Next button focused by check().
    input?.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      if (!event.repeat) check();
    });
    nextBtn.addEventListener('keydown', ignoreHeldEnter);
    nextBtn.addEventListener('click', () => {
      if (index + 1 < items.length) show(items, index + 1, practice);
      else void end(practice);
    });
    root.querySelector('.review-screen')!.scrollIntoView({ block: 'start' });
    (input ?? choiceInputs[0])?.focus({ preventScroll: true });
  };

  const end = async (practiced: boolean): Promise<void> => {
    // The shards `answerCard` mutated, merged again: no Firestore read, and `at` is taken fresh.
    const left = await loadSrsForChapters(user.uid, chapterNumbers).then(async (c) => buildReviewQueue(c, await loadReviewChapters(c), endOfLocalDay()).length);
    root.innerHTML = screenHtml(`
      <p>Answered ${session.length} · Correct ${session.length - misses.length} · Left today ${left}</p>
      <div class="answer-row">
        <a class="btn btn-primary" href="#/">Done</a>
        ${!practiced && misses.length ? `<button type="button" class="btn btn-ghost practice-btn">Practice misses (${misses.length})</button>` : ''}
      </div>`);
    root.querySelectorAll<HTMLElement>('.btn').forEach((btn) => btn.addEventListener('keydown', ignoreHeldEnter));
    root.querySelector('.practice-btn')?.addEventListener('click', () => show(misses, 0, true));
    root.querySelector<HTMLElement>('.btn')!.focus();
  };

  show(session, 0, false);
}
