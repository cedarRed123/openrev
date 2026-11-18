/**
 * Mistakes to review (#/mistakes): every question whose latest saved answer is wrong, grouped by
 * chapter: the count in split-flap digits on the sign, then a board per chapter. Derived only from stored progress (the active attempt of each chapter, the same answers
 * Home counts), so there is nothing extra to save. Each item opens its chapter quiz.
 */
import type { User } from 'firebase/auth';
import { escapeHtml } from '../dom';
import { deserializeMultipleAnswers } from '../grading';
import { iconArrowRight, iconBolt, iconCheck, iconTarget } from '../icons';
import { flaps } from '../ui/flaps';
import { loadChapterProgress, watchProgressSummaries } from '../progress';
import { chapterLabel, chapters, loadChapter, questionKey } from '../quizzes';
import type { AnswerRecord, ChapterQuiz } from '../types';
import './mistakes.css';

interface Miss { section: string; prompt: string; given: string; right: string; number: number }
interface Group { chapter: ChapterQuiz; misses: Miss[] }

/** A saved answer as text: multiple-choice sets are stored as JSON. */
function readAnswer(value: string): string {
  const set = value.startsWith('[') ? deserializeMultipleAnswers(value) : [];
  return (set.length ? set.join('; ') : value).trim();
}

export async function renderMistakes(root: HTMLElement, user: User): Promise<void> {
  root.innerHTML = '<div class="view view--narrow"><div class="panel"><div class="ghost" style="height:140px"></div></div></div>';
  let groups: Group[];
  try {
    // One snapshot says which chapters have wrong answers; only those are read in full.
    const summaries = await firstSummaries(user.uid);
    const wanted = chapters.filter((c) => (summaries[c.chapter]?.answeredCount ?? 0) > (summaries[c.chapter]?.correctCount ?? 0)).map((c) => c.chapter);
    const loaded = await Promise.all(wanted.map(async (num) => {
      const [chapter, data] = await Promise.all([loadChapter(num), loadChapterProgress(user.uid, num)]);
      if (!chapter) return null;
      const attempt = data.attempts.find((a) => a.id === data.currentAttemptId) ?? data.attempts.at(-1);
      const answers: Record<string, AnswerRecord> = attempt?.answers ?? {};
      const misses: Miss[] = [];
      for (const section of chapter.sections) {
        for (const question of section.questions) {
          const record = answers[questionKey(section.id, question.number)];
          if (!record || record.correct || record.wordAnalysisPartial) continue;
          misses.push({ section: section.title, prompt: question.prompt, given: readAnswer(record.value), right: question.answers.join(' / '), number: question.number });
        }
      }
      return misses.length ? { chapter, misses } : null;
    }));
    groups = loaded.filter((g): g is Group => g !== null);
  } catch (error) {
    console.error('Failed to load mistakes', error);
    if (!root.isConnected) return;
    root.innerHTML = '<div class="view view--narrow"><div class="panel blank" role="alert"><strong>Could not load your mistakes</strong><button type="button" class="button button--go">Retry</button></div></div>';
    root.querySelector('button')!.addEventListener('click', () => void renderMistakes(root, user));
    return;
  }
  if (!root.isConnected) return;

  const total = groups.reduce((n, g) => n + g.misses.length, 0);
  let order: 'chapter' | 'most' = 'chapter';

  const paint = (): void => {
    const shown = [...groups].sort((a, b) => order === 'most' ? b.misses.length - a.misses.length || a.chapter.chapter - b.chapter.chapter : a.chapter.chapter - b.chapter.chapter);
    root.innerHTML = `
      <div class="view view--narrow mistakes">
        <header class="sign">
          <div>
            <p class="sign-where">${iconTarget}<span>Review</span></p>
            <h1>Mistakes to review</h1>
            <p>Questions your latest answer got wrong. Open a chapter and answer them again to clear them.</p>
          </div>
          ${total ? `<div class="figure">${flaps(total, 'lg', `${total} ${total === 1 ? 'question' : 'questions'} to fix`)}<small>${total === 1 ? 'question' : 'questions'} to fix in ${groups.length} chapter${groups.length === 1 ? '' : 's'}</small></div>` : ''}
        </header>
        ${total ? `
        <div class="ends mk-order">
          <span class="dim" id="mk-order-label">Order</span>
          <div class="tabs" role="group" aria-labelledby="mk-order-label">
            <button type="button" data-order="chapter" aria-pressed="${order === 'chapter'}">By chapter</button>
            <button type="button" data-order="most" aria-pressed="${order === 'most'}">Most mistakes</button>
          </div>
        </div>
        ${shown.map(({ chapter, misses }) => `
          <section class="panel mk-group" aria-labelledby="mk-${chapter.chapter}">
            <div class="panel-head">
              <div><p class="dim">${escapeHtml(chapterLabel(chapter))}</p><h2 id="mk-${chapter.chapter}">${escapeHtml(chapter.title)}</h2></div>
              <a class="button button--go button--small" href="#/quiz/${chapter.chapter}"><span>Open chapter</span>${iconArrowRight}</a>
            </div>
            <ol class="board">
              ${misses.map((m) => `
                <li><a class="board-row mk-item" href="#/quiz/${chapter.chapter}" aria-label="Question ${m.number} in ${escapeHtml(chapterLabel(chapter))}: ${escapeHtml(m.prompt)}">
                  <span class="board-lead">${m.number}</span>
                  <span class="board-main">
                    <small>${escapeHtml(m.section)}</small>
                    ${escapeHtml(m.prompt)}
                    <span class="mk-answers">
                      ${m.given ? `<span class="tag tag--bad">You: ${escapeHtml(m.given)}</span>` : ''}
                      ${m.right ? `<span class="tag tag--good">${iconCheck}<span>${escapeHtml(m.right)}</span></span>` : ''}
                    </span>
                  </span>
                  ${iconArrowRight}
                </a></li>`).join('')}
            </ol>
          </section>`).join('')}` : `
        <section class="panel blank">
          <span class="mk-ok">${iconCheck}</span>
          <strong>No mistakes to review</strong>
          <span class="dim">Every question you have answered is right, or you have not answered any yet.</span>
          <div class="line"><a class="button button--go" href="#/library">Open courses</a><a class="button" href="#/review">${iconBolt}<span>Daily review</span></a></div>
        </section>`}
      </div>`;
    root.querySelectorAll<HTMLButtonElement>('[data-order]').forEach((b) => b.addEventListener('click', () => { order = b.dataset.order as typeof order; paint(); root.querySelector<HTMLElement>(`[data-order="${order}"]`)?.focus(); }));
  };
  paint();
}

/** The first progress snapshot, then stop listening. */
function firstSummaries(uid: string) {
  return new Promise<Record<number, { answeredCount: number; correctCount: number }>>((resolve) => {
    let stop: () => void = () => {};
    let done = false;
    stop = watchProgressSummaries(uid, chapters.map((c) => c.chapter), (next) => {
      if (done) return;
      done = true;
      queueMicrotask(stop);
      resolve(next);
    });
  });
}
