import type { User } from 'firebase/auth';
import { type ExplainRequest, type ExplainResult, activeModel, explainAnswer, fetchAvailableModels } from '../ai/explain';
import { type BookRef, bookRefFor, formatBookRef } from '../book/refs';
import { type BookMatch, type ChapterMatches, loadChapterMatches } from '../book/store';
import { escapeHtml, renderAiText } from '../dom';
import { deserializeMultipleAnswers, formatMultipleAnswers, isCorrect, isCorrectMultiple, serializeMultipleAnswers } from '../grading';
import {
  iconArrowDown,
  iconArrowUp,
  iconBook,
  iconChat,
  iconEye,
  iconEyeOff,
  iconGear,
  iconList,
  iconRegenerate,
  iconTrash,
} from '../icons';
import { folderForChapter, loadFolderState, savePlaylistDone } from '../folders';
import { itemCardId } from '../scheduler';
import { answerCard } from '../srsStore';
import { logAnswer } from '../studyStore';
import { createNewAttempt, loadChapterProgress, saveAnswer, saveChapterProgress } from '../progress';
import { formatTestDate, quizDueDate, testForChapter, UNTESTED_CHAPTERS } from '../data/schedule';
import { chapterLabel, chapters, loadChapter, loadChapters, loadedChapters, questionKey, totalQuestions } from '../quizzes';
import { saveRemoteAiSettings } from '../aiSettingsSync';
import { type AiProviderKind, type AiSettings, findGlobalApiKey, getAiSettings, getAiSettingsForProvider, isDirectChatProvider, LAST_AI_PROVIDER_KEY, setAiSettings } from '../settings';
import type {
  AiExplanation,
  AnswerRecord,
  ChapterProgressData,
  ChapterQuiz,
  QuizFigure,
  QuizQuestion,
  QuizSection,
  WordOrigin,
} from '../types';
import { openBookPanel } from './bookPanel';
import { openChatPanel } from './chatPanel';
import { wireWordAnalysis } from './wordAnalysis';
import { watchWebLlmProgress, webLlmProgressHtml } from './webllmProgress';
import { folderPlaylist, playlistItemIndex, playlistListHtml, type PlaylistItem } from '../playlist';
import { routeSignal } from '../routeScope';

export async function renderQuiz(root: HTMLElement, chapterNum: number, user: User, embedded = false): Promise<void> {
  root.innerHTML = `<div class="quiz-screen"><p class="loading">Loading…</p></div>`;
  const test = testForChapter(chapterNum)?.test;
  // The tile bank for word-analysis questions scans this test's other chapters, so they come along.
  const siblings = chapters.filter((c) => c.chapter !== chapterNum && test !== undefined && testForChapter(c.chapter)?.test === test).map((c) => c.chapter);
  const [chapter] = await Promise.all([loadChapter(chapterNum), loadChapters(siblings)]);
  if (!chapter) {
    root.innerHTML = `<div class="quiz-screen"><p>Chapter not found. <a href="#/">Back to quizzes</a></p></div>`;
    return;
  }
  const currentChapter: ChapterQuiz = chapter;

  if (!embedded) try {
    localStorage.setItem(`frev-last-chapter-${user.uid}`, String(chapterNum)); // menu's "Continue" reads this
  } catch {
    // ignore
  }
  root.innerHTML = `<div class="quiz-screen"><p class="loading">Loading…</p></div>`;
  const [progressData, folderState] = await Promise.all([
    loadChapterProgress(user.uid, chapterNum),
    loadFolderState(
      user.uid,
      chapters.map((c) => c.chapter),
    ),
  ]);

  const folder = folderForChapter(folderState.folders, chapterNum);
  const bookMatches = folder ? await loadChapterMatches(folder.id, chapterNum) : null;
  const playlistDone = new Set(folderState.done);
  const persistPlaylistDone = () => {
    savePlaylistDone(user.uid, [...playlistDone]).catch((err) => console.error('Failed to save playlist progress', err));
  };

  // Some chapters (e.g. the homograph and full-vocabulary drills) tag every
  // question with the classical language it comes from, so the whole chapter
  // can be narrowed to just Greek or just Latin. Chapters without any tagged
  // questions skip the toggle entirely and behave exactly as before.
  const hasOrigins = currentChapter.sections.some((s) => s.questions.some((q) => q.origin));
  const originKey = `frev-quiz-origin-${chapterNum}`;
  let originFilter: WordOrigin | null = hasOrigins
    ? ((localStorage.getItem(originKey) as WordOrigin | null) ?? null)
    : null;
  const declensionOrders: Record<string, number[]> = {};
  // Cards already scheduled during this visit. A re-check with the feedback in view is not spaced
  // retrieval, so it is only logged. Lives here, not in renderCurrentAttempt, which re-runs on
  // filter/shuffle/attempt changes that are still the same visit.
  const scheduled = new Set<string>();

  /** The chapter as it should currently render: origin-matching questions only,
   * with any section left empty by the filter dropped so it doesn't show a bare
   * heading. Unfiltered chapters get their sections back unchanged. */
  function visibleChapter(): ChapterQuiz {
    if (!originFilter) return currentChapter;
    const sections = currentChapter.sections
      .map((s) => ({ ...s, questions: s.questions.filter((q) => !q.origin || q.origin === originFilter) }))
      .filter((s) => s.questions.length > 0);
    return { ...currentChapter, sections };
  }

  function renderCurrentAttempt(): void {
    const visible = visibleChapter();
    // The score badge tracks whatever's currently visible, so filtering to
    // "Latin only" shows progress against that narrower set, not the whole chapter.
    const totalQ = totalQuestions(visible);
    const activeAttempt =
      progressData.attempts.find((a) => a.id === progressData.currentAttemptId) ??
      progressData.attempts[0];
    const savedAnswers = activeAttempt.answers;
    const visibleKeys = new Set(visible.sections.flatMap((s) => s.questions.map((q) => questionKey(s.id, q.number))));
    const incompleteGroupKeys = (): Set<string> => {
      const result = new Set<string>();
      for (const section of visible.sections) {
        if (!isSharedWordBankSection(currentChapter, section)) continue;
        for (const group of wordBankGroups(section.questions)) {
          const available = group.flatMap((q) => splitWordAnalysisAnswer(q.answers[0]!).slice(0, -1));
          let complete = true;
          for (const q of group) {
            const saved = savedAnswers[questionKey(section.id, q.number)];
            const parts = saved?.wordAnalysisPartial ?? (saved?.value ? splitWordAnalysisAnswer(saved.value).slice(0, -1) : []);
            const count = splitWordAnalysisAnswer(q.answers[0]!).length - 1;
            if (parts.length !== count) complete = false;
            for (const part of parts) {
              const tile = available.indexOf(part);
              if (tile < 0) complete = false;
              else available.splice(tile, 1);
            }
          }
          if (!complete || available.length) group.forEach((q) => result.add(questionKey(section.id, q.number)));
        }
      }
      return result;
    };
    const hiddenScores = incompleteGroupKeys();
    const correctCount = Object.entries(savedAnswers).filter(
      ([key, a]) => a.correct && visibleKeys.has(key) && !hiddenScores.has(key),
    ).length;
    const pct = totalQ ? Math.round((correctCount / totalQ) * 100) : 0;
    const playlist = folderPlaylist(folder ?? null, undefined, chapters.map((entry) => entry.chapter));
    const playlistIndex = playlistItemIndex(playlist, `chapter:${chapterNum}`);
    const previousPlaylistItem = playlistIndex > 0 ? playlist[playlistIndex - 1] : undefined;
    const nextPlaylistItem = playlistIndex >= 0 ? playlist[playlistIndex + 1] : undefined;
    const dueDate = quizDueDate(chapterNum);

    root.innerHTML = `
      <div class="quiz-screen">
        ${embedded ? '' : '<a href="#/" class="back-link">&larr; Home</a>'}
        <div class="quiz-header-row">
          <div>
            ${embedded ? '<h2>Table practice</h2>' : `<h1>${chapterLabel(currentChapter)}: ${escapeHtml(currentChapter.title)}</h1>`}
            <p class="quiz-eyebrow">Attempt ${activeAttempt.number} of ${progressData.attempts.length} &middot; Started ${new Date(activeAttempt.createdAt).toLocaleDateString()}</p>
            ${dueDate && !embedded ? `<p class="quiz-eyebrow">Complete by ${formatTestDate(dueDate)}</p>` : ''}
          </div>
          ${embedded ? quizScoreBadgeHtml(correctCount, totalQ, pct) : ''}
        </div>

        <div class="attempts-bar">
          <div class="attempts-picker">
            <label for="attempt-select"><strong>Switch attempt:</strong></label>
            <select id="attempt-select" class="attempt-select" aria-label="Select quiz attempt">
              ${progressData.attempts
                .map((att) => {
                  const cCount = Object.entries(att.answers).filter(
                    ([key, a]) => a.correct && visibleKeys.has(key) && (att.id !== activeAttempt.id || !hiddenScores.has(key)),
                  ).length;
                  const dStr = new Date(att.createdAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  });
                  return `<option value="${att.id}"${att.id === activeAttempt.id ? ' selected' : ''}>
                    Attempt ${att.number} (${cCount}/${totalQ} correct · ${dStr})
                  </option>`;
                })
                .join('')}
            </select>
          </div>
          <div class="attempts-actions">
            <button type="button" id="new-attempt-btn" class="btn btn-secondary btn-icon-text" title="Retake this quiz with a new attempt">
              ${iconRegenerate}<span>Retake Quiz (+ New Attempt)</span>
            </button>
            ${
              progressData.attempts.length > 1
                ? `<button type="button" id="delete-attempt-btn" class="btn btn-ghost btn-icon-text btn-delete-attempt" title="Delete this attempt">
                    ${iconTrash}<span>Delete attempt</span>
                  </button>`
                : ''
            }
          </div>
        </div>

        ${
          hasOrigins
            ? `<div class="origin-filter" role="group" aria-label="Filter by language">
                <button type="button" class="origin-btn${!originFilter ? ' is-active' : ''}" data-origin="">Both</button>
                <button type="button" class="origin-btn${originFilter === 'greek' ? ' is-active' : ''}" data-origin="greek">Greek</button>
                <button type="button" class="origin-btn${originFilter === 'latin' ? ' is-active' : ''}" data-origin="latin">Latin</button>
              </div>`
            : ''
        }

        ${visible.sections.map((section) => renderSection(currentChapter, section, savedAnswers, bookMatches, declensionOrders[section.id])).join('')}
        ${embedded ? '' : `<nav class="playlist-footer" aria-label="Study playlist navigation">
          <div class="playlist-footer-copy"><strong>Next up</strong><span>Keep moving through your priority study list.</span></div>
          <div class="playlist-footer-actions">
            ${previousPlaylistItem ? `<a class="btn btn-ghost" href="${escapeHtml(previousPlaylistItem.href)}">&larr; Previous</a>` : '<span></span>'}
            ${nextPlaylistItem ? `<a class="btn btn-primary" href="${escapeHtml(nextPlaylistItem.href)}">Next: ${escapeHtml(nextPlaylistItem.label)} &rarr;</a>` : '<span class="hint">You reached the end of this playlist.</span>'}
          </div>
        </nav>`}
      </div>
    `;

    if (!embedded) {
      root.insertAdjacentHTML('beforeend', quizNavWidgetHtml(quizScoreBadgeHtml(correctCount, totalQ, pct)));
      wireQuizNavWidget(root, user, playlist, `chapter:${chapterNum}`, playlistDone, persistPlaylistDone);
    }

    root.querySelectorAll<HTMLButtonElement>('.origin-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const value = btn.dataset.origin as WordOrigin | '';
        originFilter = value || null;
        if (originFilter) localStorage.setItem(originKey, originFilter);
        else localStorage.removeItem(originKey);
        renderCurrentAttempt();
      });
    });

    root.querySelectorAll<HTMLElement>('[data-declension-action]').forEach((button) => {
      button.addEventListener('click', () => {
        const sectionId = button.dataset.declensionSection;
        if (!sectionId) return;
        const targetSection = visible.sections.find((section) => section.id === sectionId);
        if (!targetSection) return;
        if (button.dataset.declensionAction === 'shuffle') {
          const order = targetSection.questions.map((question) => question.number);
          for (let index = order.length - 1; index > 0; index -= 1) {
            const swapIndex = Math.floor(Math.random() * (index + 1));
            [order[index], order[swapIndex]] = [order[swapIndex]!, order[index]!];
          }
          declensionOrders[sectionId] = order;
        } else {
          delete declensionOrders[sectionId];
        }
        renderCurrentAttempt();
      });
    });

    const updateScoreBadge = () => {
      const currentA =
        progressData.attempts.find((a) => a.id === progressData.currentAttemptId) ?? activeAttempt;
      const hidden = incompleteGroupKeys();
      const updatedCorrect = Object.entries(currentA.answers).filter(
        ([key, a]) => a.correct && visibleKeys.has(key) && !hidden.has(key),
      ).length;
      const updatedPct = totalQ ? Math.round((updatedCorrect / totalQ) * 100) : 0;
      const scoreFrac = root.querySelector('.score-fraction');
      const scorePct = root.querySelector('.score-pct');
      if (scoreFrac) scoreFrac.textContent = `${updatedCorrect} / ${totalQ}`;
      if (scorePct) scorePct.textContent = `${updatedPct}%`;

      const select = root.querySelector<HTMLSelectElement>('#attempt-select');
      if (select) {
        const opt = select.querySelector<HTMLOptionElement>(`option[value="${currentA.id}"]`);
        if (opt) {
          const dStr = new Date(currentA.createdAt).toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
          });
          opt.textContent = `Attempt ${currentA.number} (${updatedCorrect}/${totalQ} correct · ${dStr})`;
        }
      }
    };

    for (const section of visible.sections) {
      if (section.mode === 'declension-table') {
        wireDeclensionTable(
          root,
          currentChapter,
          section,
          user,
          chapterNum,
          progressData,
          activeAttempt.id,
          savedAnswers,
          bookMatches,
          folder?.id ?? null,
          updateScoreBadge,
        );
        continue;
      }
      if (section.mode === 'pluralization-table') {
        wirePluralizationTable(
          root,
          currentChapter,
          section,
          user,
          chapterNum,
          progressData,
          activeAttempt.id,
          savedAnswers,
          bookMatches,
          folder?.id ?? null,
          updateScoreBadge,
        );
        continue;
      }
      for (const q of section.questions) {
        wireQuestion(
          root,
          currentChapter,
          section,
          q.number,
          q.answers,
          q.explanation,
          q.prompt,
          user,
          chapterNum,
          progressData,
          activeAttempt.id,
          savedAnswers,
          bookMatches,
          folder?.id ?? null,
          scheduled,
          updateScoreBadge,
        );
      }
    }
    wireDragDrop(root);
    // One tutor reply and one chat per shared word bank, asked only when the filled bank
    // has a wrong row. It is saved on the bank's first row and reused while the answers match.
    const questionByKey = new Map(visible.sections.flatMap((s) => s.questions.map((q) => [questionKey(s.id, q.number), { section: s, q }] as const)));
    const tutorSequence = new WeakMap<HTMLElement, number>();
    const wordBankRequest = (keys: string[]): ExplainRequest => {
      const items = keys.map((key) => ({ ...questionByKey.get(key)!, record: savedAnswers[key] }));
      const wrong = items.filter((item) => item.record && !item.record.correct);
      return {
        chapterTitle: `${chapterLabel(currentChapter)}: ${currentChapter.title}`,
        sectionTitle: items[0]!.section.title,
        instructions: items[0]!.section.instructions,
        prompt: `A word bank of ${items.length} word analyses sharing one set of tiles. For each incorrect line, say briefly which element is misplaced and which element fits the meaning instead.`,
        userAnswer: items.map((item, index) => `${index + 1}. ${item.record?.value || '(empty)'}${item.record?.correct ? ' (correct)' : ''}`).join('\n'),
        correctAnswers: items.map((item) => item.q.answers[0] ?? ''),
        fallbackExplanation: wrong.map((item) => item.q.explanation).join('\n'),
        wasCorrect: wrong.length === 0,
      };
    };
    const wordBankTutorHtml = (explanation: AiExplanation | null, pending: boolean, note?: string | null): string => {
      if (!pending && explanation?.source !== 'ai' && !note) return '';
      return `<div class="feedback-ai-box${pending ? ' is-pending' : ''}"><div class="feedback-ai-header"><span class="feedback-badge-ai">AI Tutor</span>${explanation?.model && !pending ? `<span class="feedback-meta">${escapeHtml(explanation.model)}</span>` : ''}</div><p class="feedback-explanation${pending ? ' is-pending' : ''}">${pending ? 'Getting explanation…' : explanation?.source === 'ai' ? renderAiText(explanation.text) : ''}</p>${note ? `<p class="feedback-ai-warning">${escapeHtml(note)}</p>` : ''}<div class="lmstudio-thinking-slot"></div><div class="webllm-progress-slot"></div></div>`;
    };
    const wireWordBankTutor = (group: HTMLElement, asked: boolean): void => {
      const keys = [...group.querySelectorAll<HTMLElement>('.question-card')].map((card) => card.dataset.qkey ?? '');
      const panel = group.querySelector<HTMLElement>('.word-analysis-group-ai');
      const firstKey = keys[0];
      if (!panel || !firstKey || keys.some((key) => !savedAnswers[key] || savedAnswers[key]!.wordAnalysisPartial)) return;
      const request = wordBankRequest(keys);
      const saved = savedAnswers[firstKey]!.explanation;
      const settings = getAiSettings();
      if (!asked || request.wasCorrect || settings.provider === 'none' || saved?.answerValue === request.userAnswer) {
        panel.innerHTML = request.wasCorrect ? '' : wordBankTutorHtml(saved?.answerValue === request.userAnswer ? saved : null, false);
        return;
      }
      const sequence = (tutorSequence.get(group) ?? 0) + 1;
      tutorSequence.set(group, sequence);
      panel.innerHTML = wordBankTutorHtml(null, true);
      const stream = streamFeedbackText(panel);
      void explainAnswer(settings, request, (text) => { if (tutorSequence.get(group) === sequence) stream(text); })
        .then((result) => {
          if (tutorSequence.get(group) !== sequence) return;
          const explanation = { ...storedExplanation(result, settings), answerValue: request.userAnswer, answerCorrect: false };
          const current = savedAnswers[firstKey];
          if (current && !(result.source === 'fallback' && current.explanation?.source === 'ai')) {
            current.explanation = explanation;
            saveAnswer(user.uid, chapterNum, activeAttempt.id, firstKey, current, progressData).catch((err) => console.error('Failed to save word bank explanation', err));
          }
          panel.innerHTML = wordBankTutorHtml(current?.explanation ?? explanation, false, aiFailedNote(settings.provider, result.source, result.error));
        })
        .catch((err) => {
          console.error(err);
          if (tutorSequence.get(group) === sequence) panel.innerHTML = wordBankTutorHtml(null, false, 'Unable to get an AI explanation. Try again from the chat.');
        });
    };
    root.querySelectorAll<HTMLElement>('.word-analysis-group-chat').forEach((button) => button.addEventListener('click', () => {
      const group = button.closest<HTMLElement>('.word-analysis-group');
      const keys = [...(group?.querySelectorAll<HTMLElement>('.question-card') ?? [])].map((card) => card.dataset.qkey ?? '');
      const firstKey = keys[0];
      const first = firstKey ? questionByKey.get(firstKey) : undefined;
      if (!group || !firstKey || !first) return;
      const request = wordBankRequest(keys);
      openChatPanel({
        uid: user.uid,
        chapterNum,
        attemptId: activeAttempt.id,
        questionKey: firstKey,
        request,
        seedExplanation: savedAnswers[firstKey]?.explanation ?? { text: request.fallbackExplanation || 'Every answer in this word bank is correct.', source: 'fallback', provider: 'none', updatedAt: Date.now() },
        bookRef: bookRefFor(currentChapter, first.section),
        onExplanationRegenerated: (updated) => {
          const current = savedAnswers[firstKey];
          if (!current) return;
          current.explanation = { ...updated, answerValue: request.userAnswer, answerCorrect: request.wasCorrect };
          saveAnswer(user.uid, chapterNum, activeAttempt.id, firstKey, current, progressData).catch((err) => console.error('Failed to save word bank explanation', err));
          group.querySelector<HTMLElement>('.word-analysis-group-ai')!.innerHTML = wordBankTutorHtml(current.explanation, false);
        },
      });
    }));
    wireWordAnalysis(root, (drafts, graded) => {
      const now = Date.now();
      for (const { workspace, values } of drafts) {
        const key = workspace.closest<HTMLElement>('.question-card')?.dataset.qkey;
        if (!key) continue;
        const previous = savedAnswers[key];
        savedAnswers[key] = {
          value: '', correct: false, updatedAt: now, wordAnalysisPartial: values,
          ...(graded ? { wordAnalysisGraded: true } : {}),
          ...(previous?.explanation ? { explanation: previous.explanation } : {}),
        };
      }
      saveChapterProgress(user.uid, chapterNum, progressData).catch((err) => console.error('Failed to save word bank progress', err));
      updateScoreBadge();
    }, (group, asked) => wireWordBankTutor(group, asked));

    const attemptSelect = root.querySelector<HTMLSelectElement>('#attempt-select');
    attemptSelect?.addEventListener('change', () => {
      progressData.currentAttemptId = attemptSelect.value;
      saveChapterProgress(user.uid, chapterNum, progressData).catch((err) =>
        console.error('Failed to switch attempt', err),
      );
      renderCurrentAttempt();
    });

    root.querySelector('#new-attempt-btn')?.addEventListener('click', () => {
      const newAtt = createNewAttempt(progressData.attempts);
      progressData.attempts.push(newAtt);
      progressData.currentAttemptId = newAtt.id;
      saveChapterProgress(user.uid, chapterNum, progressData).catch((err) =>
        console.error('Failed to create new attempt', err),
      );
      renderCurrentAttempt();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    root.querySelector('#delete-attempt-btn')?.addEventListener('click', () => {
      if (progressData.attempts.length <= 1) return;
      if (!confirm(`Delete Attempt ${activeAttempt.number}? All answers and follow-ups for this attempt will be removed.`)) {
        return;
      }
      progressData.attempts = progressData.attempts.filter((a) => a.id !== activeAttempt.id);
      progressData.currentAttemptId = progressData.attempts[progressData.attempts.length - 1].id;
      saveChapterProgress(user.uid, chapterNum, progressData).catch((err) =>
        console.error('Failed to delete attempt', err),
      );
      renderCurrentAttempt();
    });

    // On arrival, land on the first unanswered question instead of the top of a half-done chapter.
    if (resumeOnOpen) {
      resumeOnOpen = false;
      const cards = [...root.querySelectorAll<HTMLElement>('.question-card, [data-table-column]')];
      const isAnswered = (card: HTMLElement) => card.classList.contains('is-correct') || card.classList.contains('is-incorrect');
      const next = cards.find((card) => !isAnswered(card));
      if (next && cards.some(isAnswered)) {
        next.scrollIntoView({ block: 'center' });
        next.querySelector<HTMLElement>('input, select')?.focus({ preventScroll: true });
      }
    }
  }

  let resumeOnOpen = true;
  renderCurrentAttempt();
}

/** A section made only of tile-built word analyses shares one word bank per group of questions.
 *  Mixed sections (cram reviews) keep a bank per question. */
function isSharedWordBankSection(chapter: ChapterQuiz, section: QuizSection): boolean {
  return section.questions.length > 0
    && section.questions.every((q) => !q.choices?.length && !q.image && isWordAnalysisAnswer(chapter.chapter, q.answers[0] ?? ''));
}

/** Word banks of at most five questions, sized evenly so no bank is left with one or two
 *  (51 questions: banks of 4 and 5). */
function wordBankGroups<T>(questions: T[]): T[][] {
  const count = Math.ceil(questions.length / 5);
  return Array.from({ length: count }, (_, index) =>
    questions.slice(Math.round((index * questions.length) / count), Math.round(((index + 1) * questions.length) / count)));
}

function renderSection(
  chapter: ChapterQuiz,
  section: QuizSection,
  saved: Record<string, AnswerRecord>,
  bookMatches: ChapterMatches | null,
  questionOrder?: number[],
): string {
  const ref = bookRefFor(chapter, section);
  if (section.mode === 'declension-table') {
    return renderDeclensionTableSection(chapter, section, saved, bookMatches, questionOrder);
  }
  if (section.mode === 'pluralization-table') {
    return renderPluralizationTableSection(chapter, section, saved, bookMatches);
  }
  // Drag-and-drop sections keep the ordinary question cards (so grading, saving and feedback are
  // shared) but swap the text box for a drop slot fed from one bank of the section's answers.
  const drag = section.mode === 'drag-drop';
  // A shared reference figure stays beside the question list while it scrolls. This layout is
  // independent of answer mode, so image questions keep their existing input/choice behavior.
  const imageSection = !drag && Boolean(section.figure);
  const wordAnalysis = !drag && section.questions.some((q) => isWordAnalysisAnswer(chapter.chapter, q.answers[0] ?? ''));
  // Every all-tile word-analysis section uses one finite bank for each group of up to five.
  const sharedWordBank = isSharedWordBankSection(chapter, section);
  const bank = drag ? shuffled([...new Set(section.questions.map((q) => q.answers[0] ?? ''))]) : [];
  const questionHtml = (q: QuizQuestion): string => {
            const key = questionKey(section.id, q.number);
            const savedRecord = saved[key];
            const choices = shuffled(q.choices ?? []);
            const selected = new Set(q.multipleAnswers ? deserializeMultipleAnswers(savedRecord?.value ?? '') : [savedRecord?.value]);
            const placed = savedRecord?.value ?? '';
            const analysisParts = isWordAnalysisAnswer(chapter.chapter, q.answers[0] ?? '') ? splitWordAnalysisAnswer(q.answers[0]!) : null;
            const placedParts = analysisParts ? savedRecord?.wordAnalysisPartial ?? splitWordAnalysisAnswer(placed) : null;
            const analysisElements = analysisParts?.slice(0, -1) ?? [];
            const analysisTiles = analysisParts && !sharedWordBank ? wordAnalysisTileBank(chapter.chapter, q.answers[0]!, analysisParts) : [];
            return `
              <li class="question-card${q.image ? ' has-question-image' : ''}${savedRecord && !savedRecord.wordAnalysisPartial ? (savedRecord.correct ? ' is-correct' : ' is-incorrect') : ''}" data-qkey="${key}">
                ${q.image ? `<a class="question-image-panel" href="${escapeHtml(q.image.src)}" target="_blank" rel="noopener noreferrer" title="Open original picture"><img class="question-image${q.image.fullPage ? ' question-image-full-page' : ''}" src="${escapeHtml(q.image.src)}" alt="${escapeHtml(q.image.alt)}" loading="lazy" decoding="async" /></a>` : ''}
                ${q.image ? '<div class="question-main">' : ''}
                ${analysisParts ? '' : `<p class="question-prompt" id="prompt-${escapeHtml(key)}">${escapeHtml(q.prompt)}</p>`}
                ${choices.length && q.multipleAnswers ? '<p class="hint">Select all that apply.</p>' : ''}
                <div class="answer-row">
                  ${choices.length
                    ? `<div class="choice-options" role="${q.multipleAnswers ? 'group' : 'radiogroup'}" aria-labelledby="prompt-${escapeHtml(key)}">${choices.map((choice) => `<label class="choice-option"><input class="choice-input" type="${q.multipleAnswers ? 'checkbox' : 'radio'}" name="choice-${escapeHtml(key)}" value="${escapeHtml(choice)}"${selected.has(choice) ? ' checked' : ''} /><span>${escapeHtml(choice)}</span></label>`).join('')}</div>`
                    : analysisParts
                      ? `<div class="word-analysis-workspace" data-definition="${escapeHtml(analysisParts.at(-1) ?? '')}" data-draft="${Boolean(savedRecord?.wordAnalysisPartial)}"><div class="word-analysis-slots" aria-label="Build the word elements">${analysisElements.map((_, index) => `<button type="button" class="drop-slot word-analysis-slot" data-index="${index}" data-value="${escapeHtml(placedParts?.[index] ?? '')}"${sharedWordBank ? ` data-expected="${escapeHtml(analysisElements[index] ?? '')}"` : ''} aria-label="Word element ${index + 1}">${escapeHtml(placedParts?.[index] || 'Drop a tile')}</button>${index < analysisElements.length - 1 ? '<span aria-hidden="true">+</span>' : '<span aria-hidden="true">=</span>'}`).join('')}<span class="word-analysis-definition">${escapeHtml(analysisParts.at(-1) ?? '')}</span></div>${sharedWordBank ? '' : `<div class="drag-bank word-analysis-bank" role="group" aria-label="Word element choices">${analysisTiles.map((tile) => `<button type="button" class="drag-chip word-analysis-chip" draggable="true" data-value="${escapeHtml(tile)}">${escapeHtml(tile)}</button>`).join('')}</div>`}<input class="answer-input" type="hidden" value="${escapeHtml(placed)}" /></div>`
                    : drag
                      ? `<button type="button" class="drop-slot" data-value="${escapeHtml(placed)}" aria-labelledby="prompt-${escapeHtml(key)}">${escapeHtml(placed || 'Drop a label here')}</button><input class="answer-input" type="hidden" value="${escapeHtml(placed)}" />`
                      : `<input class="answer-input" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Your answer" value="${escapeHtml(placed)}" />`}
                  <button class="check-btn btn btn-primary">Check</button>
                  <button type="button" class="icon-btn chat-btn question-chat-btn" title="Chat about this question" aria-label="Chat about this question">${iconChat}<span class="action-btn-text">Chat</span></button>
                </div>
                <div class="feedback">${savedRecord && !savedRecord.wordAnalysisPartial ? feedbackHtml(savedRecord.correct, q.answers, q.explanation, savedRecord.explanation ?? null, ref, bookMatches?.[key] ?? null) : ''}</div>
                ${q.image ? '</div>' : ''}
              </li>`;
  };
  let groupStart = 0;
  const questionContent = sharedWordBank
    ? wordBankGroups(section.questions).map((group, index) => {
        const first = groupStart + 1;
        groupStart += group.length;
        const tiles = shuffled(group.flatMap((q) => splitWordAnalysisAnswer(q.answers[0]!).slice(0, -1)));
        const graded = group.some((q) => saved[questionKey(section.id, q.number)]?.wordAnalysisGraded);
        return `<li class="word-analysis-group is-incomplete"${graded ? ' data-graded="true"' : ''}><div class="word-analysis-shared-bank"><strong>Word bank ${index + 1}</strong><div class="drag-bank word-analysis-bank" role="group" aria-label="Word bank for questions ${first} to ${groupStart}">${tiles.map((tile) => `<button type="button" class="drag-chip word-analysis-chip" draggable="true" data-value="${escapeHtml(tile)}">${escapeHtml(tile)}</button>`).join('')}</div><span class="word-analysis-bank-empty" hidden>All tiles placed</span><span class="word-analysis-bank-legacy hint" hidden>Replace older choices that are not in this bank before checking the group.</span></div><ol class="question-list word-analysis-group-questions">${group.map(questionHtml).join('')}</ol><div class="word-analysis-group-feedback"><div class="word-analysis-group-ai"></div><button type="button" class="icon-btn chat-btn question-chat-btn word-analysis-group-chat" title="Chat about this word bank" aria-label="Chat about this word bank">${iconChat}<span class="action-btn-text">Chat</span></button></div></li>`;
      }).join('')
    : section.questions.map(questionHtml).join('');
  return `
    <section class="quiz-section${drag ? ' drag-section' : ''}${imageSection ? ' image-section' : ''}${wordAnalysis ? ' word-analysis-section' : ''}">
      <h2>${escapeHtml(section.title)}</h2>
      ${section.instructions ? `<p class="section-instructions">${escapeHtml(section.instructions)}</p>` : ''}
      ${wordAnalysis ? `<p class="hint">${sharedWordBank ? 'Each word bank serves up to five questions. Click a tile to fill the first empty slot from top to bottom, or drag it to any slot in the group. Click a placed tile to return it. Fill every slot to check the group.' : 'Click a tile to fill the next empty slot, or drag tiles to arrange them. Click a placed tile to remove it. Extra tiles are distractors.'}</p>` : ''}
      ${
        section.example
          ? `<div class="worked-example"><strong>Example:</strong> ${escapeHtml(section.example.prompt)} <span class="example-answer">${escapeHtml(section.example.answer)}</span></div>`
          : ''
      }
      ${drag ? '<div class="drag-side">' : ''}
      ${imageSection ? '<div class="image-question-layout">' : ''}
      ${imageSection ? '<div class="image-side">' : ''}
      ${section.figure ? sectionFigureHtml(section.figure) : ''}
      ${imageSection ? '</div>' : ''}
      ${drag ? `<div class="drag-bank" role="group" aria-label="Labels to place">${bank.map((label) => `<button type="button" class="drag-chip" draggable="true" data-value="${escapeHtml(label)}">${escapeHtml(label)}</button>`).join('')}</div></div>` : ''}
      <ol class="question-list">
        ${questionContent}
      </ol>
      ${imageSection ? '</div>' : ''}
    </section>
  `;
}

/** Renders the one-of-a-kind 0.7 worksheet: each declension/gender column is
 * checked independently instead of presenting a stack of ordinary question cards. */
function renderDeclensionTableSection(
  chapter: ChapterQuiz,
  section: QuizSection,
  saved: Record<string, AnswerRecord>,
  bookMatches: ChapterMatches | null,
  questionOrder?: number[],
): string {
  const ref = bookRefFor(chapter, section);
  const caseRows = ['Singular — Nominative', 'Singular — Genitive', 'Plural — Nominative', 'Plural — Genitive'];
  const orderedQuestions = (questionOrder?.length === section.questions.length
    ? questionOrder.map((number) => section.questions.find((question) => question.number === number)).filter((question): question is QuizQuestion => Boolean(question))
    : section.questions);
  const isShuffled = orderedQuestions.some((question, index) => question.number !== section.questions[index]?.number);
  const mnemonic = section.mnemonic;
  const mnemonicTable = mnemonic && mnemonic.columnCues.length === section.questions.length
    ? `<div class="mnemonic-table-wrap">
        <div class="mnemonic-table-heading"><strong>Your mnemonic</strong><span>Swipe sideways →</span></div>
        <p class="mnemonic-sentence">${escapeHtml(mnemonic.sentence)}</p>
        <div class="guide-table-scroll mnemonic-table-scroll">
          <table class="guide-table mnemonic-table">
            <thead>
              <tr><th scope="col">Declension</th>${section.questions.map((question) => `<th scope="col">${escapeHtml(question.prompt.replace(' declension', '').replace('consonant stem', 'C-stem').replace('masculine/feminine', 'M/F').replace('masculine', 'M').replace('feminine', 'F').replace('neuter', 'N'))}</th>`).join('')}</tr>
              <tr class="mnemonic-column-cues"><th scope="row">Gender cue</th>${mnemonic.columnCues.map((cue) => `<td>${escapeHtml(cue)}</td>`).join('')}</tr>
            </thead>
            <tbody>${mnemonic.rows.map((row, rowIndex) => `<tr><th scope="row">${escapeHtml(row.label)}</th>${section.questions.map((question, columnIndex) => {
              const ending = question.tableAnswers?.[rowIndex] ?? '—';
              return `<td><span class="mnemonic-cue">${escapeHtml(row.cues[columnIndex] ?? '—')}</span><span class="mnemonic-ending">${ending === '—' ? 'varies' : `-${escapeHtml(ending)}`}</span></td>`;
            }).join('')}</tr>`).join('')}</tbody>
          </table>
        </div>
        <p class="mnemonic-table-hint">Cue word on top; exact ending underneath. A dash means the nominative singular varies.</p>
      </div>`
    : '';
  const choicesByRow = caseRows.map((_, rowIndex) => [...new Set(
    orderedQuestions.map((question) => question.tableAnswers?.[rowIndex]).filter((answer): answer is string => Boolean(answer)),
  )]);
  return `
    <section class="quiz-section declension-table-section">
      <h2>${escapeHtml(section.title)}</h2>
      ${section.instructions ? `<p class="section-instructions">${escapeHtml(section.instructions)}</p>` : ''}
      ${mnemonicTable}
      <p class="declension-table-key"><strong>How to use it:</strong> Choose a form in each of the four cells under a declension/gender column, then check that column. The app records each column separately and asks the AI tutor to explain the pattern. The choices provide recall cues while avoiding spelling-entry errors.</p>
      <div class="declension-table-actions">
        <button type="button" class="btn btn-ghost btn-icon-text" data-declension-action="shuffle" data-declension-section="${escapeHtml(section.id)}">Shuffle columns</button>
        <button type="button" class="btn btn-ghost btn-icon-text" data-declension-action="unshuffle" data-declension-section="${escapeHtml(section.id)}"${isShuffled ? '' : ' disabled'}>Unshuffle</button>
      </div>
      <div class="guide-table-scroll declension-entry-scroll">
        <table class="guide-table declension-entry-table">
          <thead><tr>
            <th>Case / number</th>
            ${orderedQuestions.map((q) => {
              const key = questionKey(section.id, q.number);
              return `<th data-table-column="${key}" class="declension-column-heading"><span>${escapeHtml(q.prompt)}</span><div class="declension-column-actions"><button type="button" class="check-btn btn btn-primary" data-table-check="${key}">Check column</button><button type="button" class="icon-btn chat-btn question-chat-btn" title="Chat about this column" aria-label="Chat about this column">${iconChat}<span class="action-btn-text">Chat</span></button></div></th>`;
            }).join('')}
          </tr></thead>
          <tbody>
            ${caseRows.map((caseName, rowIndex) => `<tr><th scope="row">${escapeHtml(caseName)}</th>${orderedQuestions.map((q) => {
              const key = questionKey(section.id, q.number);
              const expected = q.tableAnswers ?? [];
              const candidateValues = saved[key]?.value ? saved[key]!.value.split(' | ') : [];
              const savedValues = candidateValues.length === expected.length ? candidateValues : [];
              const value = savedValues[rowIndex] ?? '';
              const choices = [...(choicesByRow[rowIndex] ?? [])];
              for (let i = choices.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [choices[i], choices[j]] = [choices[j]!, choices[i]!];
              }
              const previousValue = value && !choices.includes(value)
                ? `<option value="${escapeHtml(value)}" selected>Previously entered: ${escapeHtml(value)}</option>`
                : '';
              return `<td><select class="declension-cell-input" data-table-qkey="${key}" data-cell-index="${rowIndex}" aria-label="${escapeHtml(q.prompt)} ${escapeHtml(caseName)}"><option value=""${value ? '' : ' selected'}>Choose…</option>${previousValue}${choices.map((choice) => `<option value="${escapeHtml(choice)}"${value === choice ? ' selected' : ''}>${choice === '—' ? '— (varies)' : escapeHtml(choice)}</option>`).join('')}</select></td>`;
            }).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </div>
      <div class="declension-column-feedback-grid" aria-live="polite">
        ${orderedQuestions.map((q) => {
          const key = questionKey(section.id, q.number);
          const savedRecord = saved[key];
          const expected = q.tableAnswers ?? [];
          const savedValues = savedRecord?.value.split(' | ') ?? [];
          const usableRecord = savedRecord && savedValues.length === expected.length ? savedRecord : undefined;
          return `<article class="declension-column-feedback" data-table-feedback="${key}">
            <h3>${escapeHtml(q.prompt)}</h3>
            <div class="feedback">${usableRecord
              ? feedbackHtml(usableRecord.correct, [q.answers[0] ?? expected.join(', ')], q.explanation, usableRecord.explanation ?? null, ref, bookMatches?.[key] ?? null)
              : '<p class="hint">Choose a form in all four cells above, then check this column.</p>'}</div>
          </article>`;
        }).join('')}
      </div>
    </section>
  `;
}

function renderPluralizationTableSection(
  chapter: ChapterQuiz,
  section: QuizSection,
  saved: Record<string, AnswerRecord>,
  bookMatches: ChapterMatches | null,
): string {
  const ref = bookRefFor(chapter, section);
  const headers = ['Singular ending', 'Plural ending', 'Singular example', 'Plural example'];
  const choicesByCell = headers.map((_, cellIndex) => [...new Set(
    section.questions.map((question) => question.tableAnswers?.[cellIndex]).filter((answer): answer is string => Boolean(answer)),
  )]);
  return `
    <section class="quiz-section pluralization-table-section">
      <h2>${escapeHtml(section.title)}</h2>
      ${section.instructions ? `<p class="section-instructions">${escapeHtml(section.instructions)}</p>` : ''}
      <p class="declension-table-key"><strong>How to use it:</strong> Choose answers for all four cells in a row, then check that row. The table deliberately mixes endings and full word examples so you practise both singular-to-plural rules and the forms that use them.</p>
      <div class="pluralization-starter"><strong>Start here:</strong> The first pattern is <em>vertebra → vertebrae</em> (<code>-a → -ae</code>). For any row you do not recognize, press <strong>Reveal clue</strong> to see its singular example, then select the matching ending and plural form.</div>
      <div class="guide-table-scroll pluralization-entry-scroll">
        <table class="guide-table pluralization-entry-table">
          <thead><tr><th>#</th>${headers.map((header) => `<th>${header}</th>`).join('')}<th>Check</th></tr></thead>
          <tbody>
            ${section.questions.map((question, rowIndex) => {
              const key = questionKey(section.id, question.number);
              const expected = question.tableAnswers ?? [];
              const candidateValues = saved[key]?.value ? saved[key]!.value.split(' | ') : [];
              const savedValues = candidateValues.length === expected.length ? candidateValues : [];
              return `<tr data-plural-row="${key}">
                <th scope="row"><span>${rowIndex + 1}</span><button type="button" class="pluralization-clue-btn" data-plural-clue="${key}">Reveal clue</button><span class="pluralization-clue" data-plural-clue-text="${key}" hidden>Singular: ${escapeHtml(expected[2] ?? '')}</span></th>
                ${headers.map((header, cellIndex) => {
                  const value = savedValues[cellIndex] ?? '';
                  const choices = [...(choicesByCell[cellIndex] ?? [])];
                  for (let i = choices.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [choices[i], choices[j]] = [choices[j]!, choices[i]!];
                  }
                  const previousValue = value && !choices.includes(value)
                    ? `<option value="${escapeHtml(value)}" selected>Previously entered: ${escapeHtml(value)}</option>`
                    : '';
                  return `<td><select class="pluralization-cell-input" data-plural-qkey="${key}" data-cell-index="${cellIndex}" aria-label="${escapeHtml(question.prompt)} ${escapeHtml(header)}"><option value=""${value ? '' : ' selected'}>Choose…</option>${previousValue}${choices.map((choice) => `<option value="${escapeHtml(choice)}"${value === choice ? ' selected' : ''}>${escapeHtml(choice)}</option>`).join('')}</select></td>`;
                }).join('')}
                <td><div class="pluralization-row-actions"><button type="button" class="check-btn btn btn-primary" data-plural-check="${key}">Check row</button><button type="button" class="icon-btn chat-btn question-chat-btn" title="Chat about this row" aria-label="Chat about this row">${iconChat}<span class="action-btn-text">Chat</span></button></div></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
      <div class="pluralization-feedback-grid" aria-live="polite">
        ${section.questions.map((question) => {
          const key = questionKey(section.id, question.number);
          const expected = question.tableAnswers ?? [];
          const savedRecord = saved[key];
          const savedValues = savedRecord?.value.split(' | ') ?? [];
          const usableRecord = savedRecord && savedValues.length === expected.length ? savedRecord : undefined;
          return `<article class="pluralization-feedback" data-plural-feedback="${key}">
            <h3>Row ${escapeHtml(String(question.number))}</h3>
            <div class="feedback">${usableRecord
              ? feedbackHtml(usableRecord.correct, [question.answers[0] ?? expected.join(' | ')], question.explanation, usableRecord.explanation ?? null, ref, bookMatches?.[key] ?? null)
              : '<p class="hint">Choose a form for each cell, then check the row.</p>'}</div>
          </article>`;
        }).join('')}
      </div>
    </section>
  `;
}

export function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/**
 * Drag a label onto a slot, or tap a label and then a slot (touch and keyboard). Placing a label
 * fills the card's hidden answer input and presses its Check button, so `wireQuestion` grades it.
 */
function wireDragDrop(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>('.drag-section').forEach((sectionEl) => {
    const chips = [...sectionEl.querySelectorAll<HTMLButtonElement>('.drag-chip')];
    const slots = [...sectionEl.querySelectorAll<HTMLButtonElement>('.drop-slot')];
    let picked: string | null = null;
    const refresh = (): void => {
      const used = new Set(slots.map((slot) => slot.dataset.value));
      for (const chip of chips) {
        chip.classList.toggle('is-picked', chip.dataset.value === picked);
        chip.classList.toggle('is-used', used.has(chip.dataset.value));
        chip.setAttribute('aria-pressed', String(chip.dataset.value === picked));
      }
    };
    const place = (slot: HTMLButtonElement, value: string | null | undefined): void => {
      const card = slot.closest<HTMLElement>('.question-card');
      const input = card?.querySelector<HTMLInputElement>('.answer-input');
      const checkBtn = card?.querySelector<HTMLButtonElement>('.check-btn');
      // A drop carries arbitrary text, so only bank labels count. A disabled Check button means
      // the last placement is still being explained; a second check would race it.
      if (!value || !input || !checkBtn || checkBtn.disabled || !chips.some((chip) => chip.dataset.value === value)) return;
      input.value = value;
      slot.dataset.value = value;
      slot.textContent = value;
      picked = null;
      refresh();
      checkBtn.click();
    };
    for (const chip of chips) {
      chip.addEventListener('click', () => {
        picked = picked === chip.dataset.value ? null : chip.dataset.value ?? null;
        refresh();
      });
      chip.addEventListener('dragstart', (event) => event.dataTransfer?.setData('text/plain', chip.dataset.value ?? ''));
    }
    for (const slot of slots) {
      slot.addEventListener('click', () => place(slot, picked));
      slot.addEventListener('dragover', (event) => {
        event.preventDefault();
        slot.classList.add('is-over');
      });
      slot.addEventListener('dragleave', () => slot.classList.remove('is-over'));
      slot.addEventListener('drop', (event) => {
        event.preventDefault();
        slot.classList.remove('is-over');
        place(slot, event.dataTransfer?.getData('text/plain'));
      });
    }
    refresh();
  });
}

function isWordAnalysisAnswer(chapter: number, answer: string): boolean {
  const test = testForChapter(chapter)?.test;
  return ((test !== undefined && test >= 1 && test <= 7) || UNTESTED_CHAPTERS.includes(chapter))
    && /^\S+ \([^)]+\)(?: \+ \S+ \([^)]+\))+ = .+$/.test(answer);
}

function splitWordAnalysisAnswer(answer: string): string[] {
  const [elements = '', meaning = ''] = answer.split(' = ');
  return [...elements.split(' + '), meaning];
}

/** Add competing word-element tiles from the same test so each analysis requires real selection. */
function wordAnalysisTileBank(chapterNumber: number, answer: string, correctParts: string[]): string[] {
  const test = testForChapter(chapterNumber)?.test;
  const otherParts = loadedChapters()
    .filter((candidate) => test === undefined ? candidate.chapter === chapterNumber : testForChapter(candidate.chapter)?.test === test)
    .flatMap((candidate) => candidate.sections.flatMap((section) => section.questions))
    .map((question) => question.answers[0] ?? '')
    .filter((candidate) => candidate !== answer && isWordAnalysisAnswer(chapterNumber, candidate))
    .map(splitWordAnalysisAnswer);
  const correct = new Set(correctParts);
  const allElements = [...new Set(otherParts.flatMap((parts) => parts.slice(0, -1)).filter((part) => !correct.has(part)))];
  const distractors = new Set<string>();
  for (const part of correctParts.slice(0, -1)) {
    const partType = /\(([^)]+)\)$/.exec(part)?.[1];
    const sameType = allElements.filter((candidate) => /\(([^)]+)\)$/.exec(candidate)?.[1] === partType);
    const candidates = shuffled([...new Set([...sameType, ...allElements])]);
    for (const candidate of candidates) {
      if (candidate !== part && distractors.size < correctParts.length * 2) distractors.add(candidate);
      if (distractors.size >= correctParts.length * 2) break;
    }
  }

  return shuffled([...correctParts.slice(0, -1), ...distractors]);
}

/** The labeled worksheet diagram a section's questions refer back to. */
export function sectionFigureHtml(figure: QuizFigure): string {
  return `
    <figure class="section-figure">
      <img src="${escapeHtml(figure.src)}" alt="${escapeHtml(figure.alt)}" loading="lazy" decoding="async" />
      ${figure.caption ? `<figcaption>${escapeHtml(figure.caption)}</figcaption>` : ''}
    </figure>
  `;
}

function normalizeDeclensionCell(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[āáà]/g, 'a')
    .replace(/[ēéè]/g, 'e')
    .replace(/[īíì]/g, 'i')
    .replace(/[ōóò]/g, 'o')
    .replace(/[ūúù]/g, 'u')
    .replace(/^[-–—]+/, '')
    .replace(/\s+/g, '')
    .replace(/\s*\/\s*/g, '/');
}

function declensionCellCorrect(value: string, expected: string): boolean {
  const actual = normalizeDeclensionCell(value);
  const answer = normalizeDeclensionCell(expected);
  if (answer === '—' || answer === '') return actual === '' || ['-', 'dash', 'none', 'na', 'n/a'].includes(actual);
  if (answer === 'i/e' || answer === 'e/i') return actual === 'i/e' || actual === 'e/i' || actual === 'i' || actual === 'e';
  return actual === answer;
}

function normalizePluralizationCell(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[āáà]/g, 'a')
    .replace(/[ēéè]/g, 'e')
    .replace(/[īíì]/g, 'i')
    .replace(/[ōóò]/g, 'o')
    .replace(/[ūúù]/g, 'u')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ');
}

function pluralizationCellCorrect(value: string, expected: string): boolean {
  return normalizePluralizationCell(value) === normalizePluralizationCell(expected);
}

function wireDeclensionTable(
  root: HTMLElement,
  chapter: ChapterQuiz,
  section: QuizSection,
  user: User,
  chapterNum: number,
  progressData: ChapterProgressData,
  attemptId: string,
  savedAnswers: Record<string, AnswerRecord>,
  bookMatches: ChapterMatches | null,
  folderId: string | null,
  onAnswerSaved: () => void,
): void {
  const ref = bookRefFor(chapter, section);
  for (const question of section.questions) {
    const key = questionKey(section.id, question.number);
    const column = root.querySelector<HTMLElement>(`[data-table-column="${cssEscape(key)}"]`);
    if (!column) continue;
    const inputs = [...root.querySelectorAll<HTMLSelectElement>(`[data-table-qkey="${cssEscape(key)}"]`)];
    const checkBtn = column.querySelector<HTMLButtonElement>('[data-table-check]');
    const feedback = root.querySelector<HTMLDivElement>(`[data-table-feedback="${cssEscape(key)}"] .feedback`);
    if (!checkBtn || !feedback) continue;
    const expected = question.tableAnswers ?? [];
    const savedRecord = savedAnswers[key];
    const savedValues = savedRecord?.value.split(' | ') ?? [];
    const usableRecord = savedRecord && savedValues.length === expected.length ? savedRecord : undefined;
    if (usableRecord) {
      column.classList.toggle('is-correct', usableRecord.correct);
      column.classList.toggle('is-incorrect', !usableRecord.correct);
      checkBtn.textContent = usableRecord.correct ? 'Checked' : 'Check again';
      inputs.forEach((input, index) => {
        const cellCorrect = declensionCellCorrect(savedValues[index] ?? '', expected[index] ?? '');
        input.classList.toggle('is-cell-correct', cellCorrect);
        input.classList.toggle('is-cell-incorrect', !cellCorrect);
      });
    }
    const explainRequest = (value: string, wasCorrect: boolean): ExplainRequest => ({
      chapterTitle: `${chapterLabel(chapter)}: ${chapter.title}`,
      sectionTitle: section.title,
      instructions: section.instructions,
      prompt: `${question.prompt}. The learner filled four cells in order: singular nominative, singular genitive, plural nominative, plural genitive. Identify each incorrect cell, state its corrected ending, and give one short memory cue.`,
      userAnswer: value,
      correctAnswers: [question.answers[0] ?? expected.join(', ')],
      fallbackExplanation: question.explanation,
      wasCorrect,
    });
    const renderFeedback = (record: AnswerRecord, note?: string | null): void => {
      feedback.innerHTML = feedbackHtml(
        record.correct,
        [question.answers[0] ?? expected.join(', ')],
        question.explanation,
        record.explanation ?? null,
        ref,
        bookMatches?.[key] ?? null,
        note,
      );
    };
    const runCheck = async (): Promise<void> => {
      const values = inputs.map((input) => input.value);
      if (values.some((value) => !value)) {
        column.classList.remove('is-correct', 'is-incorrect');
        inputs.forEach((input) => {
          input.classList.remove('is-cell-correct');
          input.classList.toggle('is-cell-incorrect', !input.value);
        });
        feedback.innerHTML = '<p class="hint">Choose a form in all four cells before checking this column.</p>';
        return;
      }
      const value = values.join(' | ');
      const correct = expected.length === inputs.length && expected.every((answer, index) => declensionCellCorrect(values[index] ?? '', answer));
      column.classList.toggle('is-correct', correct);
      column.classList.toggle('is-incorrect', !correct);
      inputs.forEach((input, index) => {
        const cellCorrect = declensionCellCorrect(values[index] ?? '', expected[index] ?? '');
        input.classList.toggle('is-cell-correct', cellCorrect);
        input.classList.toggle('is-cell-incorrect', !cellCorrect);
      });
      checkBtn.disabled = true;
      checkBtn.textContent = correct ? 'Checked' : 'Check again';
      const record: AnswerRecord = {
        value,
        correct,
        updatedAt: Date.now(),
        ...(savedAnswers[key]?.explanation ? { explanation: savedAnswers[key].explanation } : {}),
      };
      savedAnswers[key] = record;
      saveAnswer(user.uid, chapterNum, attemptId, key, record, progressData).catch((err) => console.error('Failed to save table row', err));
      logAnswer({ s: 'quiz', ok: correct, c: chapterNum, k: key });
      onAnswerSaved();
      feedback.innerHTML = feedbackHtml(correct, [question.answers[0] ?? expected.join(', ')], question.explanation, null, ref, bookMatches?.[key] ?? null, null, correct ? 'Adding some context…' : 'Getting explanation…');
      if (correct) {
        renderFeedback(record);
        checkBtn.disabled = false;
        return;
      }
      const settings = getAiSettings();
      const stopWebLlmTracking = trackWebLlmProgressForElement(settings.provider, feedback);
      const result = await explainAnswer(settings, explainRequest(value, correct), streamFeedbackText(feedback));
      stopWebLlmTracking();
      record.explanation = storedExplanation(result, settings);
      saveAnswer(user.uid, chapterNum, attemptId, key, record, progressData).catch((err) => console.error('Failed to save table explanation', err));
      renderFeedback(record, aiFailedNote(settings.provider, result.source, result.error));
      checkBtn.disabled = false;
    };
    const openChat = (): void => {
      const record = savedAnswers[key];
      openChatPanel({
        uid: user.uid,
        chapterNum,
        attemptId,
        questionKey: key,
        request: explainRequest(record?.value ?? '', record?.correct ?? false),
        seedExplanation: record?.explanation ?? { text: question.explanation, source: 'fallback', provider: 'none', updatedAt: Date.now() },
        bookRef: ref,
        onExplanationRegenerated: (updated) => {
          // Attach to the latest answer: a re-check while chatting must not be reverted.
          const current = savedAnswers[key] ?? record;
          if (!current) return;
          current.explanation = updated;
          saveAnswer(user.uid, chapterNum, attemptId, key, current, progressData).catch((err) => console.error('Failed to save table explanation', err));
          renderFeedback(current);
        },
      });
    };
    feedback.addEventListener('click', (event) => {
      const target = event.target as HTMLElement;
      if (target.closest('.chat-btn')) openChat();
      if (target.closest('.regen-btn')) runCheck().catch((err) => console.error('Failed to regenerate table column', err));
      const previewBtn = target.closest<HTMLElement>('.book-ref-preview');
      if (previewBtn && bookMatches?.[key]?.length && folderId) {
        openBookPanel({
          folderId,
          locations: bookMatches[key],
          index: Number(previewBtn.dataset.match ?? 0),
          citation: formatBookRef(ref),
        });
      }
    });
    column.querySelector('.question-chat-btn')?.addEventListener('click', openChat);
    checkBtn.addEventListener('click', () => runCheck().catch((err) => console.error('Failed to check table column', err)));
  }
}

function wirePluralizationTable(
  root: HTMLElement,
  chapter: ChapterQuiz,
  section: QuizSection,
  user: User,
  chapterNum: number,
  progressData: ChapterProgressData,
  attemptId: string,
  savedAnswers: Record<string, AnswerRecord>,
  bookMatches: ChapterMatches | null,
  folderId: string | null,
  onAnswerSaved: () => void,
): void {
  const ref = bookRefFor(chapter, section);
  for (const question of section.questions) {
    const key = questionKey(section.id, question.number);
    const row = root.querySelector<HTMLElement>(`[data-plural-row="${cssEscape(key)}"]`);
    const feedback = root.querySelector<HTMLDivElement>(`[data-plural-feedback="${cssEscape(key)}"] .feedback`);
    if (!row || !feedback) continue;
    const inputs = [...row.querySelectorAll<HTMLSelectElement>('[data-plural-qkey]')];
    const checkBtn = row.querySelector<HTMLButtonElement>('[data-plural-check]');
    if (!checkBtn) continue;
    const clueButton = row.querySelector<HTMLButtonElement>('[data-plural-clue]');
    const clueText = row.querySelector<HTMLElement>('[data-plural-clue-text]');
    clueButton?.addEventListener('click', () => {
      if (!clueText) return;
      const revealed = clueText.hidden;
      clueText.hidden = !revealed;
      clueButton.textContent = revealed ? 'Hide clue' : 'Reveal clue';
    });
    const expected = question.tableAnswers ?? [];
    const explainRequest = (value: string, wasCorrect: boolean): ExplainRequest => ({
      chapterTitle: `${chapterLabel(chapter)}: ${chapter.title}`,
      sectionTitle: section.title,
      instructions: section.instructions,
      prompt: `${question.prompt}. The four cells are singular ending, plural ending, singular example and plural example. Identify each incorrect cell, state its corrected form, and give one short memory cue.`,
      userAnswer: value,
      correctAnswers: [question.answers[0] ?? expected.join(' | ')],
      fallbackExplanation: question.explanation,
      wasCorrect,
    });
    const renderFeedback = (record: AnswerRecord, note?: string | null): void => {
      feedback.innerHTML = feedbackHtml(
        record.correct,
        [question.answers[0] ?? expected.join(' | ')],
        question.explanation,
        record.explanation ?? null,
        ref,
        bookMatches?.[key] ?? null,
        note,
      );
    };
    const savedRecord = savedAnswers[key];
    if (savedRecord && savedRecord.value.split(' | ').length === expected.length) {
      row.classList.toggle('is-correct', savedRecord.correct);
      row.classList.toggle('is-incorrect', !savedRecord.correct);
      checkBtn.textContent = savedRecord.correct ? 'Checked' : 'Check again';
      const savedValues = savedRecord.value.split(' | ');
      inputs.forEach((input, index) => {
        const cellCorrect = pluralizationCellCorrect(savedValues[index] ?? '', expected[index] ?? '');
        input.classList.toggle('is-cell-correct', cellCorrect);
        input.classList.toggle('is-cell-incorrect', !cellCorrect);
      });
    }
    const runCheck = async (): Promise<void> => {
      const values = inputs.map((input) => input.value);
      const value = values.join(' | ');
      const correct = expected.length === inputs.length && expected.every((answer, index) => pluralizationCellCorrect(values[index] ?? '', answer));
      row.classList.toggle('is-correct', correct);
      row.classList.toggle('is-incorrect', !correct);
      inputs.forEach((input, index) => {
        const cellCorrect = pluralizationCellCorrect(values[index] ?? '', expected[index] ?? '');
        input.classList.toggle('is-cell-correct', cellCorrect);
        input.classList.toggle('is-cell-incorrect', !cellCorrect);
      });
      checkBtn.disabled = true;
      checkBtn.textContent = correct ? 'Checked' : 'Check again';
      const record: AnswerRecord = {
        value,
        correct,
        updatedAt: Date.now(),
        ...(savedAnswers[key]?.explanation ? { explanation: savedAnswers[key].explanation } : {}),
      };
      savedAnswers[key] = record;
      saveAnswer(user.uid, chapterNum, attemptId, key, record, progressData).catch((err) => console.error('Failed to save pluralization row', err));
      logAnswer({ s: 'quiz', ok: correct, c: chapterNum, k: key });
      onAnswerSaved();
      feedback.innerHTML = feedbackHtml(correct, [question.answers[0] ?? expected.join(' | ')], question.explanation, null, ref, bookMatches?.[key] ?? null, null, correct ? 'Adding some context…' : 'Getting explanation…');
      if (correct) {
        renderFeedback(record);
        checkBtn.disabled = false;
        return;
      }
      const settings = getAiSettings();
      const stopWebLlmTracking = trackWebLlmProgressForElement(settings.provider, feedback);
      const result = await explainAnswer(settings, explainRequest(value, correct), streamFeedbackText(feedback));
      stopWebLlmTracking();
      record.explanation = storedExplanation(result, settings);
      saveAnswer(user.uid, chapterNum, attemptId, key, record, progressData).catch((err) => console.error('Failed to save pluralization explanation', err));
      renderFeedback(record, aiFailedNote(settings.provider, result.source, result.error));
      checkBtn.disabled = false;
    };
    const openChat = (): void => {
      const record = savedAnswers[key];
      openChatPanel({
        uid: user.uid,
        chapterNum,
        attemptId,
        questionKey: key,
        request: explainRequest(record?.value ?? '', record?.correct ?? false),
        seedExplanation: record?.explanation ?? { text: question.explanation, source: 'fallback', provider: 'none', updatedAt: Date.now() },
        bookRef: ref,
        onExplanationRegenerated: (updated) => {
          // Attach to the latest answer: a re-check while chatting must not be reverted.
          const current = savedAnswers[key] ?? record;
          if (!current) return;
          current.explanation = updated;
          saveAnswer(user.uid, chapterNum, attemptId, key, current, progressData).catch((err) => console.error('Failed to save pluralization explanation', err));
          renderFeedback(current);
        },
      });
    };
    feedback.addEventListener('click', (event) => {
      const target = event.target as HTMLElement;
      if (target.closest('.chat-btn')) openChat();
      if (target.closest('.regen-btn')) runCheck().catch((err) => console.error('Failed to regenerate pluralization row', err));
      const previewBtn = target.closest<HTMLElement>('.book-ref-preview');
      if (previewBtn && bookMatches?.[key]?.length && folderId) {
        openBookPanel({
          folderId,
          locations: bookMatches[key],
          index: Number(previewBtn.dataset.match ?? 0),
          citation: formatBookRef(ref),
        });
      }
    });
    row.querySelector('.question-chat-btn')?.addEventListener('click', openChat);
    checkBtn.addEventListener('click', () => runCheck().catch((err) => console.error('Failed to check pluralization row', err)));
  }
}

function trackWebLlmProgressForElement(provider: string, feedback: HTMLElement): () => void {
  if (provider !== 'webllm') return () => {};
  const slot = feedback.querySelector('.webllm-progress-slot');
  return slot ? watchWebLlmProgress((state) => { slot.innerHTML = state && !state.ready ? webLlmProgressHtml(state) : ''; }) : () => {};
}

/** Updates a pending explanation as a streaming provider produces it. `textSoFar`
 * is the whole answer from the attempt currently running, so a provider that
 * fails over to the next slot replaces its half-written text instead of
 * prefixing it. */
function streamFeedbackText(feedback: HTMLElement): (textSoFar: string) => void {
  return (textSoFar: string) => {
    const target = feedback.querySelector<HTMLElement>('.feedback-explanation');
    if (!target) return;
    target.classList.remove('is-pending');
    target.textContent = textSoFar;
  };
}

function wireQuestion(
  root: HTMLElement,
  chapter: ChapterQuiz,
  section: QuizSection,
  number: number,
  answers: string[],
  explanation: string,
  prompt: string,
  user: User,
  chapterNum: number,
  progressData: ChapterProgressData,
  attemptId: string,
  savedAnswers: Record<string, AnswerRecord>,
  bookMatches: ChapterMatches | null,
  folderId: string | null,
  scheduled: Set<string>,
  onAnswerSaved?: () => void,
): void {
  const key = questionKey(section.id, number);
  const cardId = itemCardId(chapterNum, section.id, number);
  const card = root.querySelector<HTMLElement>(`[data-qkey="${cssEscape(key)}"]`);
  if (!card) return;
  const input = card.querySelector<HTMLInputElement>('.answer-input');
  const choiceInputs = Array.from(card.querySelectorAll<HTMLInputElement>('.choice-input'));
  const multipleAnswers = section.questions.find((question) => question.number === number)?.multipleAnswers === true && choiceInputs.length > 0;
  const checkBtn = card.querySelector('.check-btn') as HTMLButtonElement;
  const wordAnalysis = Boolean(card.querySelector('.word-analysis-workspace'));
  let explanationSequence = 0;
  let latestSavedExplanation = 0;
  const pendingWordAnswers = new Set<string>();
  // Every question is on screen at once, so time since render is mostly idle. Retrieval latency runs
  // from the first keystroke instead; a pasted or autofilled answer has none and is rated without it.
  let typedAt: number | undefined;
  input?.addEventListener('input', () => {
    typedAt ??= Date.now();
  });
  if (choiceInputs.length) {
    checkBtn.disabled = !choiceInputs.some((choice) => choice.checked);
    choiceInputs.forEach((choice) => choice.addEventListener('change', () => {
      typedAt ??= Date.now();
      checkBtn.disabled = !choiceInputs.some((option) => option.checked);
    }));
  }
  const feedback = card.querySelector('.feedback') as HTMLDivElement;
  // Keep the same response nodes alive when the current verdict is re-rendered,
  // so in-flight streams keep updating their own panels.
  let wordAnalysisResponses: HTMLDivElement | null = null;
  type WordAnalysisResponse = { panel: HTMLDivElement; value: string; correct: boolean; explanation?: AiExplanation };
  const wordResponses = new Map<string, WordAnalysisResponse>();
  const setFeedback = (html: string): void => {
    feedback.innerHTML = html;
    if (wordAnalysisResponses) {
      feedback.querySelector(':scope > .feedback-ai-box, :scope > .feedback-ai-actions')?.remove();
      feedback.append(wordAnalysisResponses);
    }
  };
  const bookRef = bookRefFor(chapter, section);
  const bookMatch = bookMatches?.[key] ?? null;

  const explainRequest = (userAnswer: string, wasCorrect: boolean): ExplainRequest => ({
    chapterTitle: `${chapterLabel(chapter)}: ${chapter.title}`,
    sectionTitle: section.title,
    instructions: section.instructions,
    prompt,
    userAnswer: multipleAnswers ? formatMultipleAnswers(userAnswer) : userAnswer,
    correctAnswers: answers,
    fallbackExplanation: explanation,
    wasCorrect,
  });

  /** Writes the explanation onto the latest stored answer so it survives a reload. It never
   *  restores the verdict of the older answer that asked for it. */
  const commitExplanation = (record: AnswerRecord, explanationRecord: AiExplanation): void => {
    const current = savedAnswers[key] ?? record;
    current.explanation = wordAnalysis && current !== record
      ? { ...explanationRecord, text: `For your answer ${record.value}:\n\n${explanationRecord.text}` }
      : explanationRecord;
    savedAnswers[key] = current;
    saveAnswer(user.uid, chapterNum, attemptId, key, current, progressData).catch((err) =>
      console.error('Failed to save explanation', err),
    );
  };

  const renderFeedback = (record: AnswerRecord, note?: string | null): void => {
    setFeedback(feedbackHtml(
      record.correct,
      answers,
      explanation,
      record.explanation ?? null,
      bookRef,
      bookMatch,
      note,
    ));
  };

  /**
   * While a WebLLM model is still downloading/compiling, keeps whatever
   * `.webllm-progress-slot` is currently in `feedback` filled with a live
   * progress bar instead of leaving the pending state looking stuck.
   */
  const trackWebLlmProgress = (providerKind: string, target: HTMLElement = feedback): (() => void) => {
    if (providerKind !== 'webllm') return () => {};
    return watchWebLlmProgress((state) => {
      const slot = target.querySelector('.webllm-progress-slot');
      if (slot) slot.innerHTML = state && !state.ready ? webLlmProgressHtml(state) : '';
    });
  };

  /** Gives local thinking models visible activity while their response is generated. */
  const trackLmStudioThinking = (providerKind: string, enabled: boolean, target: HTMLElement = feedback): (() => void) => {
    if (providerKind !== 'lmstudio' || !enabled) return () => {};
    const startedAt = Date.now();
    const render = () => {
      const slot = target.querySelector('.lmstudio-thinking-slot');
      if (!slot) return;
      const elapsed = Math.max(1, Math.floor((Date.now() - startedAt) / 1000));
      slot.innerHTML = `<div class="lmstudio-thinking" role="status"><span>LM Studio is thinking&hellip; ${elapsed}s</span><div class="lmstudio-thinking-bar" aria-hidden="true"><i></i></div></div>`;
    };
    render();
    const timer = window.setInterval(render, 1000);
    routeSignal().addEventListener('abort', () => window.clearInterval(timer), { once: true });
    return () => window.clearInterval(timer);
  };

  const renderWordResponse = (response: WordAnalysisResponse, note?: string | null): void => {
    const { panel, value, explanation: result } = response;
    panel.innerHTML = `<div class="feedback-ai-header"><span class="feedback-badge-ai">${result?.source === 'ai' ? 'AI Tutor' : 'Built-in explanation'}</span>${result?.model ? `<span class="feedback-meta">${escapeHtml(result.model)}</span>` : ''}</div><p class="feedback-meta">Explanation for: ${escapeHtml(value)}</p>${result ? `<p class="feedback-explanation">${renderAiText(result.text)}</p>` : ''}${note ? `<p class="feedback-ai-warning">${escapeHtml(note)}</p>` : ''}<div class="feedback-actions"><button type="button" class="icon-btn regen-btn" title="Regenerate AI explanation" aria-label="Regenerate AI explanation">${iconRegenerate}</button><button type="button" class="icon-btn chat-btn" title="Ask a follow-up" aria-label="Ask a follow-up">${iconChat}</button></div>`;
  };

  const explainWordAnalysis = async (value: string, correct: boolean, previous?: AiExplanation): Promise<void> => {
    if (pendingWordAnswers.has(value)) return;
    const settings = getAiSettings();
    if (settings.provider === 'none') {
      const response = wordResponses.get(value);
      if (response) renderWordResponse(response, 'Choose an AI provider under AI settings to regenerate this explanation.');
      return;
    }
    pendingWordAnswers.add(value);
    const sequence = ++explanationSequence;
    let response = wordResponses.get(value);
    if (!response) {
      const panel = document.createElement('div');
      panel.className = 'feedback-ai-box word-analysis-ai-response';
      response = { panel, value, correct, explanation: previous };
      const responseState = response;
      panel.addEventListener('click', (event) => {
        const target = event.target as HTMLElement;
        if (target.closest('.regen-btn')) {
          event.stopPropagation();
          void explainWordAnalysis(responseState.value, responseState.correct).catch((err) => console.error(err));
        } else if (target.closest('.chat-btn')) {
          event.stopPropagation();
          openChat({ value: responseState.value, correct: responseState.correct, updatedAt: Date.now() }, responseState.explanation);
        }
      });
      wordResponses.set(value, response);
    }
    const { panel } = response;
    panel.innerHTML = `<div class="feedback-ai-header"><span class="feedback-badge-ai">AI Tutor</span></div><p class="feedback-meta">Explanation for: ${escapeHtml(value)}</p><p class="feedback-explanation is-pending">Getting explanation…</p><div class="lmstudio-thinking-slot"></div><div class="webllm-progress-slot"></div>`;
    if (!wordAnalysisResponses) {
      wordAnalysisResponses = document.createElement('div');
      wordAnalysisResponses.className = 'feedback-ai-box word-analysis-ai-responses';
      feedback.querySelector(':scope > .feedback-ai-box, :scope > .feedback-ai-actions')?.remove();
      feedback.append(wordAnalysisResponses);
    }
    if (panel.parentElement !== wordAnalysisResponses) wordAnalysisResponses.append(panel);
    const stopWebLlmTracking = trackWebLlmProgress(settings.provider, panel);
    const stopLmStudioThinking = trackLmStudioThinking(settings.provider, settings.lmStudioThinking === true, panel);
    try {
      const result = await explainAnswer(settings, explainRequest(value, correct), streamFeedbackText(panel));
      const explanationRecord = storedExplanation(result, settings);
      const note = aiFailedNote(settings.provider, result.source, result.error);
      // A failed retry must not discard the answer already shown or saved.
      if (result.source === 'fallback' && response.explanation?.source === 'ai') {
        renderWordResponse(response, note?.replace('showing the built-in explanation instead.', 'showing the previous explanation instead.') ?? 'AI explanation unavailable — showing the previous explanation.');
        return;
      }
      response.explanation = explanationRecord;
      renderWordResponse(response, note);
      // Newer submitted requests win persistence even if an older one finishes last.
      // Every response remains visible in its own panel during this session.
      if (sequence > latestSavedExplanation && savedAnswers[key]) {
        latestSavedExplanation = sequence;
        const current = savedAnswers[key];
        commitExplanation(current, { ...explanationRecord, answerValue: value, answerCorrect: correct, text: `For your answer ${value}:\n\n${explanationRecord.text}` });
      }
    } catch (error) {
      renderWordResponse(response, 'Unable to get an AI explanation. Please try again.');
      throw error;
    } finally {
      pendingWordAnswers.delete(value);
      stopWebLlmTracking();
      stopLmStudioThinking();
    }
  };

  // Typed and multiple-choice questions: grading never waits for the AI. Each wrong answer
  // asks for its own explanation; the newest one to arrive is shown beside the latest
  // verdict, including after a correct retry.
  const pendingExplanations = new Map<string, number>(); // answer value → request sequence
  let latestExplanationRequest = 0;
  const showCurrent = (note?: string | null): void => {
    const current = savedAnswers[key];
    if (!current) return;
    const waiting = [...pendingExplanations.values()].includes(latestExplanationRequest);
    setFeedback(feedbackHtml(current.correct, answers, explanation, current.explanation ?? null, bookRef, bookMatch, note, waiting ? 'Getting explanation…' : undefined));
  };
  const requestExplanation = async (value: string, wasCorrect: boolean): Promise<void> => {
    const settings = getAiSettings();
    if (pendingExplanations.has(value) || settings.provider === 'none') {
      showCurrent();
      return;
    }
    const sequence = ++explanationSequence;
    pendingExplanations.set(value, sequence);
    latestExplanationRequest = sequence;
    showCurrent();
    const stream = streamFeedbackText(feedback);
    const stopWebLlmTracking = trackWebLlmProgress(settings.provider);
    const stopLmStudioThinking = trackLmStudioThinking(settings.provider, settings.lmStudioThinking === true);
    let note: string | null = null;
    try {
      // Only the newest request streams, so overlapping requests never mix their text.
      const result = await explainAnswer(settings, explainRequest(value, wasCorrect), (text) => {
        if (sequence === latestExplanationRequest) stream(text);
      });
      const current = savedAnswers[key];
      const keepPrevious = result.source === 'fallback' && current?.explanation?.source === 'ai';
      if (sequence === latestExplanationRequest) {
        note = aiFailedNote(settings.provider, result.source, result.error);
        if (keepPrevious) note = note?.replace('showing the built-in explanation instead.', 'showing the previous explanation instead.') ?? null;
      }
      // An older request that finishes last cannot replace a newer explanation.
      if (current && !keepPrevious && sequence > latestSavedExplanation) {
        latestSavedExplanation = sequence;
        commitExplanation(current, { ...storedExplanation(result, settings), answerValue: value, answerCorrect: wasCorrect });
      }
    } catch (error) {
      if (sequence === latestExplanationRequest) note = 'Unable to get an AI explanation. Please try again.';
      throw error;
    } finally {
      pendingExplanations.delete(value);
      stopWebLlmTracking();
      stopLmStudioThinking();
      showCurrent(note);
    }
  };

  const runCheck = async () => {
    if (card.closest('.word-analysis-group.is-incomplete')) return;
    const selectedChoices = choiceInputs.filter((choice) => choice.checked).map((choice) => choice.value);
    if (choiceInputs.length && !selectedChoices.length) return;
    const value = choiceInputs.length
      ? multipleAnswers ? serializeMultipleAnswers(selectedChoices) : selectedChoices[0] ?? ''
      : input?.value ?? '';
    const correct = multipleAnswers ? isCorrectMultiple(selectedChoices, answers) : isCorrect(value, answers);
    // Taken before the awaits below so the AI explanation's latency never counts as thinking time.
    const ms = typedAt === undefined ? undefined : Date.now() - typedAt;
    typedAt = undefined;
    card.classList.toggle('is-correct', correct);
    card.classList.toggle('is-incorrect', !correct);

    // A new check saves the answer to the active attempt
    const record: AnswerRecord = {
      value,
      correct,
      updatedAt: Date.now(),
      ...(savedAnswers[key]?.explanation ? { explanation: savedAnswers[key].explanation } : {}),
    };
    savedAnswers[key] = record;
    saveAnswer(user.uid, chapterNum, attemptId, key, record, progressData).catch((err) =>
      console.error('Failed to save progress', err),
    );
    if (scheduled.has(cardId)) {
      logAnswer({ s: 'quiz', ok: correct, c: chapterNum, k: key });
    } else {
      scheduled.add(cardId); // synchronous: Enter has no re-entrancy guard, so a second check must see it
      void answerCard(cardId, correct, { s: 'quiz', c: chapterNum, k: key, ms });
    }
    onAnswerSaved?.();

    if (!wordAnalysis) {
      // The verdict shows now; a correct answer asks the AI nothing and keeps the latest
      // wrong answer's explanation, even one still on its way.
      if (correct) showCurrent();
      else await requestExplanation(value, false);
      return;
    }
    // The built-in answer & explanation are displayed immediately above any AI status
    setFeedback(feedbackHtml(correct, answers, explanation, null, bookRef, bookMatch));
    if (correct) {
      renderFeedback(record);
      return;
    }
    const settings = getAiSettings();
    // Re-completing a shared word bank re-grades unchanged rows; reuse their explanation.
    // A shared word bank gets one tutor reply for the whole group (see wireWordBankTutor).
    if (settings.provider === 'none' || card.closest('.word-analysis-group')) {
      renderFeedback(record);
      return;
    }
    await explainWordAnalysis(value, correct);
  };

  const regenerate = async () => {
    const record = savedAnswers[key];
    if (!record) return;
    const settings = getAiSettings();
    if (settings.provider === 'none') {
      renderFeedback(record, 'Choose an AI provider under AI settings to regenerate this explanation.');
      return;
    }
    if (wordAnalysis) {
      const savedExplanation = record.explanation;
      // Older saved responses carry their original answer in a text prefix.
      const oldPrefix = /^For your answer ([\s\S]*?):\n\n/.exec(savedExplanation?.text ?? '');
      const value = savedExplanation?.answerValue ?? oldPrefix?.[1] ?? record.value;
      const correct = savedExplanation?.answerCorrect ?? (value === record.value ? record.correct : isCorrect(value, answers));
      const previous = savedExplanation && oldPrefix
        ? { ...savedExplanation, text: savedExplanation.text.slice(oldPrefix[0].length) }
        : savedExplanation;
      await explainWordAnalysis(value, correct, previous);
      return;
    }
    // Regenerate the explanation for the answer it explains, which after a correct
    // retry is the earlier wrong answer, not the current one.
    await requestExplanation(record.explanation?.answerValue ?? record.value, record.explanation?.answerCorrect ?? record.correct);
  };

  const openChat = (responseRecord?: AnswerRecord, responseExplanation?: AiExplanation) => {
    const record = responseRecord ?? savedAnswers[key];
    const seed: AiExplanation = responseExplanation ?? record?.explanation ?? {
      text: explanation,
      source: 'fallback',
      provider: 'none',
      updatedAt: Date.now(),
    };
    openChatPanel({
      uid: user.uid,
      chapterNum,
      attemptId,
      questionKey: key,
      request: explainRequest(record?.value ?? '', record?.correct ?? false),
      seedExplanation: seed,
      bookRef,
      onExplanationRegenerated: (updated) => {
        if (record) {
          latestSavedExplanation = ++explanationSequence;
          commitExplanation(record, updated);
          if (wordAnalysis) renderFeedback(savedAnswers[key] ?? record);
          else showCurrent();
        }
      },
    });
  };

  feedback.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (target.closest('.regen-btn')) {
      regenerate().catch((err) => console.error(err));
      return;
    }
    if (target.closest('.chat-btn')) {
      openChat();
      return;
    }
    const previewBtn = target.closest<HTMLElement>('.book-ref-preview');
    if (previewBtn && bookMatch?.length && folderId) {
      openBookPanel({
        folderId,
        locations: bookMatch,
        index: Number(previewBtn.dataset.match ?? 0),
        citation: formatBookRef(bookRef),
      });
    }
  });
  card.querySelector('.question-chat-btn')?.addEventListener('click', () => openChat());

  checkBtn.addEventListener('click', () => {
    runCheck().catch((err) => console.error(err));
  });
  input?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runCheck().catch((err) => console.error(err));
    }
  });
}

/**
 * The stored explanation for a finished AI request. It records the provider and
 * model that actually answered, which is not the active one once a fallback slot
 * took over.
 */
function storedExplanation(result: ExplainResult, settings: AiSettings): AiExplanation {
  const model = result.model ?? activeModel(settings);
  return {
    text: result.text,
    source: result.source,
    provider: result.provider ?? settings.provider,
    updatedAt: Date.now(),
    ...(model ? { model } : {}),
  };
}

function aiFailedNote(provider: string, source: 'ai' | 'fallback', error?: string): string | null {
  if (provider === 'none' || source !== 'fallback' || !error) return null;
  return `AI explanation unavailable (${error}) — showing the built-in explanation instead.`;
}

/**
 * The "look it up in the book" block that sits under the AI helper. A question
 * usually turns up in several places in the book, so every relevant passage is
 * listed (best match first) rather than only the top one.
 */
function bookRefHtml(ref: BookRef, matches: BookMatch[] | null): string {
  // Passages and whole documents are independent, and a course question has
  // both: the passage list needs an imported page index so it is absent until
  // the book is imported, while the document list comes from the authored
  // `sources`. Only the first block repeats the citation line.
  const list = matches ?? [];
  const cite = `<span class="book-ref-cite">${escapeHtml(formatBookRef(ref))}</span>`;
  const blocks: string[] = [];

  if (list.length) {
    const previews = list
      .map(
        (match, i) => `
      <button type="button" class="book-ref-preview" data-match="${i}" title="Open this passage in the book">
        <span class="book-ref-quote">${escapeHtml(match.preview)}</span>
        <span class="book-ref-open">Open at part ${match.chunk}, page ${match.page} &rarr;</span>
      </button>`,
      )
      .join('');
    blocks.push(`
    <div class="book-ref">
      <span class="book-ref-icon">${iconBook}</span>
      <span class="book-ref-body">
        <span class="book-ref-label">In the book${list.length > 1 ? ` · ${list.length} passages` : ''}</span>
        ${cite}
        ${previews}
      </span>
    </div>
  `);
  }

  if (ref.sources?.length) {
    const docs = ref.sources
      .map(
        (doc) => `
      <a class="source-doc" href="${encodeURI(doc.file)}" target="_blank" rel="noopener noreferrer">
        <span class="source-doc-title">${escapeHtml(doc.title)}</span>
        ${doc.note ? `<span class="source-doc-note">${escapeHtml(doc.note)}</span>` : ''}
        <span class="source-doc-open">Open &rarr;</span>
      </a>`,
      )
      .join('');
    const count = ref.sources.length;
    blocks.push(`
    <div class="book-ref">
      <span class="book-ref-icon">${iconBook}</span>
      <span class="book-ref-body">
        <span class="book-ref-label">In the course files${count > 1 ? ` · ${count} documents` : ''}</span>
        ${blocks.length ? '' : cite}
        ${docs}
      </span>
    </div>
  `);
  }

  if (!blocks.length) {
    // Med terms before its book is imported: the citation still orients you.
    blocks.push(`
    <div class="book-ref">
      <span class="book-ref-icon">${iconBook}</span>
      <span class="book-ref-body">
        <span class="book-ref-label">In the book</span>
        ${cite}
      </span>
    </div>
  `);
  }

  return blocks.join('');
}

/** The verdict plus the built-in answer and explanation: the part of the feedback that needs no AI or book data. */
export function builtinFeedbackHtml(correct: boolean, correctAnswers: string[], builtinExplanation: string): string {
  const verdict = correct
    ? `<div class="feedback-verdict feedback-correct"><span class="verdict-icon">&#10003;</span> Correct</div>`
    : `<div class="feedback-verdict feedback-incorrect"><span class="verdict-icon">&#10007;</span> Not quite</div>`;

  const builtinAnswerBlock = `
    <div class="feedback-builtin-answer">
      <span class="builtin-label">Built-in answer:</span>
      <strong class="builtin-answer-value">${escapeHtml(correctAnswers.join(' / '))}</strong>
    </div>
  `;

  const builtinExplanationBlock = builtinExplanation
    ? `
      <div class="feedback-builtin-explanation">
        <span class="builtin-label">Built-in explanation:</span>
        <p class="builtin-explanation-text">${escapeHtml(builtinExplanation)}</p>
      </div>
    `
    : '';

  return `
    <div class="feedback-builtin-card">
      ${verdict}
      ${builtinAnswerBlock}
      ${builtinExplanationBlock}
    </div>
  `;
}

function feedbackHtml(
  correct: boolean,
  correctAnswers: string[],
  builtinExplanation: string,
  explanation: AiExplanation | null,
  bookRef: BookRef,
  bookMatch: BookMatch[] | null,
  note?: string | null,
  pendingText?: string,
): string {
  // Everything AI-related (pending text, answer, failure note, actions) is one
  // element so the feedback grid keeps it in the right-hand column.
  const warning = !correct && note ? `<p class="feedback-ai-warning">${escapeHtml(note)}</p>` : '';
  const askButtons = `
        <button type="button" class="icon-btn regen-btn" title="Ask AI to explain" aria-label="Ask AI to explain">${iconRegenerate} <span class="action-btn-text">Ask AI</span></button>
        <button type="button" class="icon-btn chat-btn" title="Ask follow-up" aria-label="Ask follow-up">${iconChat} <span class="action-btn-text">Chat</span></button>`;
  let aiBlock = '';
  if (pendingText) {
    aiBlock = `
      <div class="feedback-ai-box is-pending">
        <div class="feedback-ai-header"><span class="feedback-badge-ai">AI Tutor</span></div>
        <p class="feedback-explanation is-pending">${escapeHtml(pendingText)}</p>
        <div class="lmstudio-thinking-slot"></div>
        <div class="webllm-progress-slot"></div>
      </div>
    `;
  } else if (explanation && explanation.source === 'ai') {
    // Name the answer this explanation is about: after a retry it is not the current one.
    // Word-analysis explanations already carry that in a "For your answer" prefix.
    const explained = explanation.answerValue && !explanation.text.startsWith('For your answer ')
      ? deserializeMultipleAnswers(explanation.answerValue).join(', ') || explanation.answerValue
      : '';
    aiBlock = `
      <div class="feedback-ai-box">
        <div class="feedback-ai-header">
          <span class="feedback-badge-ai">AI Tutor</span>
          ${explanation.model ? `<span class="feedback-meta">${escapeHtml(explanation.model)}</span>` : ''}
        </div>
        ${explained ? `<p class="feedback-meta">Explanation for your answer: ${escapeHtml(explained)}</p>` : ''}
        <p class="feedback-explanation">${renderAiText(explanation.text)}</p>
        ${warning}
        <div class="feedback-actions">
          <button type="button" class="icon-btn regen-btn" title="Regenerate AI explanation" aria-label="Regenerate AI explanation">${iconRegenerate}</button>
          <button type="button" class="icon-btn chat-btn" title="Ask a follow-up" aria-label="Ask a follow-up">${iconChat}</button>
        </div>
      </div>
    `;
  } else if (!correct && warning) {
    aiBlock = `
      <div class="feedback-ai-box">
        <div class="feedback-ai-header"><span class="feedback-badge-ai">AI Tutor</span></div>
        ${warning}
        <div class="feedback-ai-actions">${askButtons}</div>
      </div>
    `;
  } else if (!correct) {
    aiBlock = `<div class="feedback-ai-actions">${askButtons}</div>`;
  }

  return `
    ${builtinFeedbackHtml(correct, correctAnswers, builtinExplanation)}
    ${aiBlock}
    ${bookRefHtml(bookRef, bookMatch)}
  `;
}

function cssEscape(value: string): string {
  return value.replace(/["\\]/g, '\\$&');
}

function quizScoreBadgeHtml(correctCount: number, totalQ: number, pct: number): string {
  return `
    <div class="quiz-score-badge">
      <span class="score-fraction">${correctCount} / ${totalQ}</span>
      <span class="score-pct">${pct}%</span>
    </div>`;
}

function quizNavWidgetHtml(scoreBadgeHtml = ''): string {
  const aiEnabled = getAiSettings().provider !== 'none';
  return `
    <div class="quiz-nav-widget" role="group" aria-label="Quiz navigation and AI shortcuts">
      ${scoreBadgeHtml}
      <button type="button" class="quiz-nav-btn" id="nav-to-top" title="Scroll to top (Z)" aria-label="Scroll to top" aria-keyshortcuts="z">${iconArrowUp}<kbd class="quiz-nav-key">Z</kbd></button>
      <button type="button" class="quiz-nav-btn" id="nav-to-next" title="Jump to the next unanswered question (X)" aria-label="Jump to the next unanswered question" aria-keyshortcuts="x">${iconArrowDown}<kbd class="quiz-nav-key">X</kbd></button>
      <button type="button" class="quiz-nav-btn" id="nav-playlist" title="Open study playlist" aria-label="Open study playlist">${iconList}</button>
      <button type="button" class="quiz-nav-btn" id="nav-ai-toggle" title="${aiEnabled ? 'Disable AI' : 'Enable AI'}" aria-label="${aiEnabled ? 'Disable AI' : 'Enable AI'}">${aiEnabled ? iconEye : iconEyeOff}</button>
      <button type="button" class="quiz-nav-btn" id="nav-ai-settings" title="Change AI model" aria-label="Change AI model">${iconGear}</button>
    </div>
  `;
}

function openQuizPlaylist(
  widget: HTMLElement,
  playlist: PlaylistItem[],
  currentId: string,
  done: Set<string>,
  persistDone: () => void,
): void {
  const existing = widget.querySelector('.quiz-playlist-popover');
  if (existing) {
    existing.remove();
    return;
  }
  const popover = document.createElement('section');
  popover.className = 'quiz-playlist-popover';
  popover.setAttribute('aria-label', 'Study playlist');
  const renderPopoverList = () => {
    const list = popover.querySelector('.playlist-list-slot');
    if (list) list.innerHTML = playlistListHtml(playlist, currentId, undefined, done);
  };
  popover.innerHTML = `<h2>Study playlist</h2><p class="hint">Prioritized from most to least useful before your test.</p><div class="playlist-list-slot">${playlistListHtml(playlist, currentId, undefined, done)}</div>`;
  popover.addEventListener('click', (e) => {
    const checkBtn = (e.target as HTMLElement).closest<HTMLElement>('[data-playlist-toggle]');
    if (!checkBtn) return;
    e.preventDefault();
    const itemId = checkBtn.dataset.playlistToggle!;
    if (done.has(itemId)) done.delete(itemId);
    else done.add(itemId);
    persistDone();
    renderPopoverList();
  });
  widget.appendChild(popover);
  const closeOnOutside = (event: PointerEvent): void => {
    if (!popover.contains(event.target as Node) && !widget.querySelector('#nav-playlist')?.contains(event.target as Node)) {
      document.removeEventListener('pointerdown', closeOnOutside);
      popover.remove();
    }
  };
  document.addEventListener('pointerdown', closeOnOutside, { signal: routeSignal() });
}

/** A compact editor anchored to the quiz controls, so changing AI never leaves the attempt. */
function openQuizAiSettings(widget: HTMLElement, user: User): void {
  widget.querySelector('.quiz-ai-popover')?.remove();
  const current = getAiSettings();
  const quickProviders: Array<[string, string]> = [
    ['none', 'None (built-in explanations)'],
    ['webllm', 'WebLLM (browser)'],
    ['ollama', 'Ollama (local)'],
    ['lmstudio', 'LM Studio (local)'],
    ['openai', 'OpenAI API'],
    ['anthropic', 'Anthropic API'],
    ['gemini', 'Google Gemini API'],
    ['openrouter', 'OpenRouter — free models'],
    ['groq', 'Groq'],
    ['huggingface', 'Hugging Face Inference Providers'],
    ['cerebras', 'Cerebras'],
    ['nvidia', 'NVIDIA NIM'],
    ['mistral', 'Mistral'],
    ['pollinations', 'Pollinations'],
  ];
  if (!quickProviders.some(([id]) => id === current.provider)) {
    quickProviders.push([current.provider, `${current.provider} (catalog entry)`]);
  }

  const popover = document.createElement('section');
  popover.className = 'quiz-ai-popover';
  popover.setAttribute('aria-label', 'Quick AI settings');
  popover.innerHTML = `
    <h2>AI settings</h2>
    <label>Provider
      <select id="quick-ai-provider">
        ${quickProviders.map(([id, label]) => `<option value="${escapeHtml(id)}"${id === current.provider ? ' selected' : ''}>${escapeHtml(label)}</option>`).join('')}
      </select>
    </label>
    <div class="quick-ai-fields"></div>
    <div class="quick-ai-actions">
      <button type="button" class="btn btn-ghost" data-quick-ai="close">Close</button>
      <button type="button" class="btn btn-primary" data-quick-ai="save">Save</button>
    </div>
    <p class="quick-ai-status hint" aria-live="polite"></p>
  `;
  widget.appendChild(popover);

  const select = popover.querySelector('#quick-ai-provider') as HTMLSelectElement;
  const fields = popover.querySelector('.quick-ai-fields') as HTMLDivElement;
  const status = popover.querySelector('.quick-ai-status') as HTMLParagraphElement;
  let closeOnOutside: ((event: PointerEvent) => void) | null = null;
  let closeOnEscape: ((event: KeyboardEvent) => void) | null = null;

  const close = (): void => {
    if (closeOnOutside) document.removeEventListener('pointerdown', closeOnOutside);
    if (closeOnEscape) document.removeEventListener('keydown', closeOnEscape);
    popover.remove();
  };

  let modelFetchSerial = 0;
  const fetchQuickModels = (kind: string): void => {
    if (kind === 'none' || kind === 'webllm' || !isDirectChatProvider(kind)) return;
    const modelInput = fields.querySelector('#quick-ai-model') as HTMLSelectElement | null;
    const modelStatus = fields.querySelector('.quick-ai-model-status') as HTMLParagraphElement | null;
    if (!modelInput || !modelStatus) return;
    const requestId = ++modelFetchSerial;
    modelStatus.textContent = 'Fetching models…';
    const profile = getAiSettingsForProvider(kind);
    void fetchAvailableModels({
      ...profile,
      provider: kind,
      apiKey: findGlobalApiKey(getAiSettings(), kind)?.apiKey ?? profile.apiKey,
    })
      .then((models) => {
        if (requestId !== modelFetchSerial || !popover.isConnected) return;
        const selected = models.includes(modelInput.value) ? modelInput.value : models[0] ?? modelInput.value;
        modelInput.innerHTML = models.length
          ? models.map((model) => `<option value="${escapeHtml(model)}"${model === selected ? ' selected' : ''}>${escapeHtml(model)}</option>`).join('')
          : `<option value="${escapeHtml(selected)}">${escapeHtml(selected)}</option>`;
        modelStatus.textContent = models.length
          ? `Found ${models.length} model${models.length === 1 ? '' : 's'} — selected ${selected}.`
          : 'No models were returned by this endpoint.';
      })
      .catch((err) => {
        if (requestId !== modelFetchSerial || !popover.isConnected) return;
        modelStatus.textContent = `Could not fetch models: ${err instanceof Error ? err.message : String(err)}`;
      });
  };

  const renderFields = (): void => {
    const kind = select.value;
    const profile = getAiSettingsForProvider(kind);
    if (kind === 'none') {
      fields.innerHTML = '<p class="hint">Use built-in explanations only.</p>';
      return;
    }
    if (kind === 'webllm') {
      fields.innerHTML = `<label>Model<input id="quick-ai-webllm-model" value="${escapeHtml(profile.webllmModel ?? 'Llama-3.2-1B-Instruct-q4f32_1-MLC')}" /></label><p class="hint">Runs locally in this browser. Use the full settings page for the model catalog and download controls.</p>`;
      return;
    }
    if (!isDirectChatProvider(kind)) {
      fields.innerHTML = '<p class="hint">This catalog entry needs its own integration. Choose a direct provider here; the full settings page shows its setup notes.</p>';
      return;
    }
    const selectedModel = profile.model ?? '';
    fields.innerHTML = `
      <label>Model<span class="model-row"><select id="quick-ai-model">${selectedModel ? `<option value="${escapeHtml(selectedModel)}">${escapeHtml(selectedModel)}</option>` : '<option value="">Choose a model</option>'}</select><button type="button" class="btn btn-ghost" id="quick-ai-fetch-models">Fetch models</button></span></label>
      <p class="hint">Provider URL and API key are managed in AI Settings.</p>
      <p class="quick-ai-model-status hint" aria-live="polite">Fetching models…</p>
      ${kind === 'lmstudio' ? `<label class="toggle-label"><input id="quick-ai-thinking" type="checkbox"${profile.lmStudioThinking ? ' checked' : ''} /> Enable model thinking</label>` : ''}`;
    fields.querySelector('#quick-ai-fetch-models')?.addEventListener('click', () => fetchQuickModels(kind));
    fetchQuickModels(kind);
  };

  select.addEventListener('change', () => {
    status.textContent = '';
    renderFields();
  });
  renderFields();

  popover.querySelector('[data-quick-ai="close"]')?.addEventListener('click', close);
  popover.querySelector('[data-quick-ai="save"]')?.addEventListener('click', () => {
    const provider = select.value;
    const profile = getAiSettingsForProvider(provider);
    const next: AiSettings = provider === 'none' ? { provider } : { ...profile, provider };
    if (provider === 'webllm') {
      next.webllmModel = (fields.querySelector('#quick-ai-webllm-model') as HTMLInputElement | null)?.value.trim();
    } else if (provider !== 'none' && isDirectChatProvider(provider)) {
      const model = (fields.querySelector('#quick-ai-model') as HTMLSelectElement | null)?.value.trim();
      if (model) next.model = model;
      if (provider === 'lmstudio') next.lmStudioThinking = (fields.querySelector('#quick-ai-thinking') as HTMLInputElement | null)?.checked ?? false;
    } else if (provider !== 'none') {
      status.textContent = 'Choose a direct provider to save settings from this panel.';
      return;
    }
    setAiSettings(next);
    status.textContent = 'Saving…';
    void saveRemoteAiSettings(user.uid, getAiSettings())
      .then(() => {
        status.textContent = 'Saved.';
        const toggle = widget.querySelector('#nav-ai-toggle') as HTMLButtonElement | null;
        if (toggle) {
          const enabled = getAiSettings().provider !== 'none';
          toggle.innerHTML = enabled ? iconEye : iconEyeOff;
          toggle.title = enabled ? 'Disable AI' : 'Enable AI';
          toggle.setAttribute('aria-label', toggle.title);
        }
        setTimeout(close, 450);
      })
      .catch(() => {
        status.textContent = 'Saved on this device; account sync failed.';
      });
  });

  closeOnOutside = (event: PointerEvent) => {
    if (!popover.contains(event.target as Node) && !widget.querySelector('#nav-ai-settings')?.contains(event.target as Node)) close();
  };
  closeOnEscape = (event: KeyboardEvent) => {
    if (event.key === 'Escape') close();
  };
  document.addEventListener('pointerdown', closeOnOutside, { signal: routeSignal() });
  document.addEventListener('keydown', closeOnEscape, { signal: routeSignal() });
}

/** Wires the fixed bottom-right nav/AI widget. Small enough state changes (the AI
 * toggle) are applied in place rather than triggering a full re-render, so the
 * user's scroll position and open feedback panels are left undisturbed. */
function wireQuizNavWidget(
  root: HTMLElement,
  user: User,
  playlist: PlaylistItem[],
  currentId: string,
  playlistDone: Set<string>,
  persistPlaylistDone: () => void,
): void {
  const widget = root.querySelector<HTMLElement>('.quiz-nav-widget');
  if (!widget) return;

  let lastDownClick = 0;
  let slideTimer: number | undefined;

  widget.querySelector('#nav-to-top')?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  widget.querySelector('#nav-to-next')?.addEventListener('click', (event) => {
    const button = event.currentTarget as HTMLButtonElement;
    const now = Date.now();
    if (now - lastDownClick < 650) {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
      lastDownClick = 0;
    } else {
      const cards = [...root.querySelectorAll<HTMLElement>('.question-card, [data-table-column]')];
      const open = (card: HTMLElement) => !card.classList.contains('is-correct') && !card.classList.contains('is-incorrect');
      // Step on from the card in focus (else the one nearest mid-screen), so skipped
      // questions above it do not pull X back to the top.
      const mid = window.innerHeight / 2;
      const distance = (card: HTMLElement) => {
        const r = card.getBoundingClientRect();
        return r.top <= mid && r.bottom >= mid ? 0 : Math.min(Math.abs(r.top - mid), Math.abs(r.bottom - mid));
      };
      const focused = cards.findIndex((card) => card.contains(document.activeElement));
      const here =
        focused !== -1
          ? focused
          : cards.reduce((best, card, i) => (distance(card) < distance(cards[best]!) ? i : best), 0);
      // ponytail: wraps to the first unanswered card when none lie below.
      const next = cards.slice(here + 1).find(open) ?? cards.find(open);
      if (next) {
        next.scrollIntoView({ behavior: 'smooth', block: 'center' });
        next.querySelector('input')?.focus();
      }
      lastDownClick = now;
    }
    button.classList.remove('is-sliding');
    void button.offsetWidth;
    button.classList.add('is-sliding');
    if (slideTimer) window.clearTimeout(slideTimer);
    slideTimer = window.setTimeout(() => button.classList.remove('is-sliding'), 500);
  });

  // Z = scroll to top, X = next unanswered. The listeners outlive this view's DOM
  // (no teardown hook), so each one drops itself once its widget is detached.
  const onKey = (e: KeyboardEvent) => {
    if (!widget.isConnected) {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', fitWidget);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
    const key = e.key.toLowerCase();
    if (key === 'z') widget.querySelector<HTMLButtonElement>('#nav-to-top')?.click();
    else if (key === 'x') widget.querySelector<HTMLButtonElement>('#nav-to-next')?.click();
  };
  document.addEventListener('keydown', onKey, { signal: routeSignal() });

  // Scale the widget so it fits the blank margin right of the quiz column.
  // Phones (no reserved margin, matches the 720px CSS breakpoint) keep it full
  // size and let it overlap the questions.
  const phone = window.matchMedia('(max-width: 720px)');
  function fitWidget(): void {
    if (!widget) return;
    if (!widget.isConnected) {
      window.removeEventListener('resize', fitWidget);
      return;
    }
    const screen = root.querySelector<HTMLElement>('.quiz-screen');
    const margin = screen ? window.innerWidth - screen.getBoundingClientRect().right : 0;
    const byWidth = phone.matches ? 1 : (margin - 12) / widget.offsetWidth;
    const byHeight = (window.innerHeight - 24) / widget.offsetHeight;
    const scale = Math.min(1, byHeight, Math.max(0.45, byWidth));
    widget.style.setProperty('--nav-scale', scale.toFixed(3));
  }
  fitWidget();
  window.addEventListener('resize', fitWidget, { signal: routeSignal() });

  widget.querySelector('#nav-playlist')?.addEventListener('click', () => openQuizPlaylist(widget, playlist, currentId, playlistDone, persistPlaylistDone));

  widget.querySelector('#nav-ai-settings')?.addEventListener('click', () => openQuizAiSettings(widget, user));

  widget.querySelector('#nav-ai-toggle')?.addEventListener('click', (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    const settings = getAiSettings();
    if (settings.provider === 'none') {
      const restored = (localStorage.getItem(LAST_AI_PROVIDER_KEY) as AiProviderKind | null) ?? 'webllm';
      setAiSettings({ ...getAiSettingsForProvider(restored), provider: restored });
    } else {
      localStorage.setItem(LAST_AI_PROVIDER_KEY, settings.provider);
      setAiSettings({ ...settings, provider: 'none' });
    }
    const nowEnabled = getAiSettings().provider !== 'none';
    btn.innerHTML = nowEnabled ? iconEye : iconEyeOff;
    btn.title = nowEnabled ? 'Disable AI' : 'Enable AI';
    btn.setAttribute('aria-label', btn.title);
    void saveRemoteAiSettings(user.uid, getAiSettings()).catch(() => {});
  });
}
