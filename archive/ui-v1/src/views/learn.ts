import { escapeHtml } from '../dom';
import { isDue } from '../scheduler';
import { answerCard, loadTermCards } from '../srsStore';
import { logAnswer } from '../studyStore';
import {
  MASTERY,
  answerMatches,
  exampleBlanks,
  goalTarget,
  mergeQueue,
  nextLevel,
  progressCounts,
  type LearnGoal,
  type QuestionType,
} from './learnLogic';
import { routeSignal } from '../routeScope';
import { LANGUAGE, loadStudyStars, saveStudyStars, shuffle, studyDeckFolder, type StudyCard } from './flashcards';

type Side = 'term' | 'definition';
type Grading = 'forgiving' | 'strict';

interface LearnOptions {
  answerSide: Side;
  questionTypes: QuestionType[];
  grading: Grading;
  retypeMissed: boolean;
  shuffle: boolean;
  starredOnly: boolean;
  reviewOnly: boolean;
  textToSpeech: boolean;
}

interface Question {
  card: StudyCard;
  type: QuestionType;
  prompt: string;
  answer: string;
  choices?: string[];
  statement?: string;
  truth?: boolean;
  context?: string;
  /** Same-kind cards sharing this exact meaning that no clue can tell apart; any of them is correct. */
  accept?: string[];
}

interface Feedback {
  correct: boolean;
  level: number;
  previous: number;
  picked: string;
  written: boolean;
}

interface RoundItem { id: string; correct: boolean }

interface SavedLearn {
  version: 1;
  ids: string[];
  levels: Record<string, number>;
  queue: string[];
  completed: string[];
  scheduled: string[];
  goal: LearnGoal;
  options: LearnOptions;
  answered: number;
  round: RoundItem[];
}

const SESSION_KEY = 'frev-learn-session';
const ROUND_SIZE = 7;
const DEFAULT_OPTIONS: LearnOptions = {
  answerSide: 'term',
  questionTypes: ['multipleChoice', 'trueFalse', 'written', 'flashcard'],
  grading: 'forgiving',
  retypeMissed: false,
  shuffle: true,
  starredOnly: false,
  reviewOnly: false,
  textToSpeech: false,
};

const readJson = <T>(key: string, fallback: T): T => {
  try { return JSON.parse(localStorage.getItem(key) ?? '') as T; } catch { return fallback; }
};

const speak = (text: string): void => {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  speechSynthesis.speak(new SpeechSynthesisUtterance(text));
};

export async function startLearn(host: HTMLElement, cards: StudyCard[], uid: string): Promise<() => void> {
  const signal = routeSignal();
  const byId = new Map(cards.map((card) => [card.id, card]));
  const ids = cards.map((card) => card.id);
  const saved = readJson<SavedLearn | null>(SESSION_KEY, null);
  const stars = loadStudyStars();
  const fsrs = await loadTermCards(uid);

  let goal: LearnGoal = saved?.goal === 'cram' ? 'cram' : 'master';
  let options: LearnOptions = { ...DEFAULT_OPTIONS, ...saved?.options };
  let levels: Record<string, number> = {};
  const reviewIds = new Set<string>();
  for (const card of cards) {
    const record = fsrs[card.id];
    const local = saved?.levels?.[card.id] ?? 0;
    if ((record?.last_review !== null && record && (isDue(record) || record.scheduled_days < 2))
      || (local > 0 && local < MASTERY)) reviewIds.add(card.id);
    levels[card.id] = !record || record.last_review === null
      ? local
      : isDue(record) || record.scheduled_days < 2 ? Math.min(local, 1) : MASTERY;
  }

  const eligibleIds = (): string[] => ids.filter((id) =>
    (!options.starredOnly || stars.has(id)) && (!options.reviewOnly || reviewIds.has(id)));
  let completed = new Set((saved?.completed ?? []).filter((id) => byId.has(id)));
  let queue = mergeQueue(eligibleIds(), saved?.queue ?? [], [...completed]);
  let scheduled = new Set((saved?.scheduled ?? []).filter((id) => byId.has(id)));
  let answered = saved?.answered ?? 0;
  let round = (saved?.round ?? []).filter((item) => byId.has(item.id)).slice(-ROUND_SIZE);
  let question: Question | null = null;
  let feedback: Feedback | null = null;
  let shownAt = 0;
  let revealed = false;
  let checkpoint = round.length >= ROUND_SIZE && queue.length > 0;
  let showGoal = true;
  let showOptions = false;
  let needsRetype = false;

  function save(): void {
    const state: SavedLearn = {
      version: 1,
      ids,
      levels,
      queue,
      completed: [...completed],
      scheduled: [...scheduled],
      goal,
      options,
      answered,
      round,
    };
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(state));
      saveStudyStars(stars);
    } catch { /* progress still lives in FSRS */ }
  }

  function restart(resetLevels = true): void {
    const active = eligibleIds();
    if (resetLevels) for (const id of active) levels[id] = 0;
    completed = new Set();
    scheduled = new Set();
    answered = 0;
    round = [];
    queue = options.shuffle ? shuffle(active) : active;
    checkpoint = false;
    feedback = null;
    question = null;
    save();
  }

  function chooseType(level: number): QuestionType {
    const enabled = options.questionTypes.length ? options.questionTypes : ['multipleChoice'];
    const order: QuestionType[] = level > 0
      ? ['written', 'flashcard', 'trueFalse', 'multipleChoice']
      : ['multipleChoice', 'trueFalse', 'flashcard', 'written'];
    const available = order.filter((type) => enabled.includes(type));
    return available[answered % available.length] ?? 'multipleChoice';
  }

  function makeQuestion(card: StudyCard): Question {
    const answerSide = options.answerSide;
    const promptSide: Side = answerSide === 'term' ? 'definition' : 'term';
    const answer = card[answerSide];
    const prompt = answerSide === 'term' ? card.learnPrompt ?? card[promptSide] : card[promptSide];
    let type = chooseType(levels[card.id] ?? 0);
    const result: Question = { card, type, prompt, answer };
    if (answerSide === 'term') {
      const bareTerm = card.term.replace(/\s+\([^()]*\)$/, '').trim();
      const colliding = cards.filter((candidate) => answerMatches(candidate.learnPrompt ?? candidate.definition, prompt, false));
      if (colliding.length > 1) {
        const sameKind = colliding.filter((candidate) => candidate.kind === card.kind);
        const sameLanguage = card.language ? colliding.filter((candidate) => candidate.language === card.language) : [];
        if (card.kind && sameKind.length === 1 && card.kind !== 'word') result.prompt = `${prompt} — ${card.kind}`;
        else if (card.language && sameLanguage.length === 1) result.prompt = `${prompt} — ${LANGUAGE[card.language]}`;
        else if (card.kind && sameKind.length === 1) result.prompt = `${prompt} — ${card.kind}`;
        else {
          const needsExample = colliding.filter((candidate) => {
            const uniqueKind = candidate.kind && colliding.filter((other) => other.kind === candidate.kind).length === 1;
            const uniqueLanguage = candidate.language && colliding.filter((other) => other.language === candidate.language).length === 1;
            return !uniqueKind && !uniqueLanguage;
          });
          const examplesFor = (candidate: StudyCard): string[] => {
            const related = (candidate.kind === 'prefix' || candidate.kind === 'combining form' || candidate.kind === 'suffix')
              ? (candidate.related ?? []).filter((example) => candidate.term.split(/[,;·]/).map((part) => part.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean)
                .some((piece) => candidate.kind === 'suffix'
                  ? example.toLocaleLowerCase().endsWith(piece.toLocaleLowerCase())
                  : example.toLocaleLowerCase().startsWith(piece.toLocaleLowerCase())))
              : [];
            return [...(candidate.examples ?? []), ...related];
          };
          const cues = exampleBlanks(bareTerm, examplesFor(card));
          result.context = cues.find((cue) => needsExample.filter((candidate) =>
            exampleBlanks(candidate.term.replace(/\s+\([^()]*\)$/, ''), examplesFor(candidate)).includes(cue)).length === 1);
          if (!result.context) {
            result.accept = sameKind.map((candidate) => candidate[answerSide]);
            result.prompt += ' (any form with this meaning counts)';
          }
        }
      }
      if (bareTerm) {
        const escaped = bareTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const expression = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'giu');
        result.prompt = result.prompt.replace(expression, '_____');
        if (result.context) result.context = result.context.replace(expression, '_____');
      }
    }
    const distinct = shuffle(cards.filter((candidate) => candidate.id !== card.id)
      .map((candidate) => candidate[answerSide])
      .filter((value, index, all) => value.trim() && all.findIndex((other) => answerMatches(other, value, false)) === index
        && !answerMatches(value, answer, false) && !(result.accept ?? []).some((form) => answerMatches(value, form, false))));
    if (type === 'multipleChoice') {
      result.choices = shuffle([answer, ...distinct.slice(0, 3)]);
      if (result.choices.length < 2) type = result.type = 'written';
    } else if (type === 'trueFalse') {
      const truth = distinct.length === 0 || Math.random() >= 0.5;
      result.truth = truth;
      result.statement = truth ? answer : distinct[0];
    }
    return result;
  }

  function ask(): void {
    feedback = null;
    needsRetype = false;
    revealed = false;
    const card = byId.get(queue[0] ?? '');
    question = card ? makeQuestion(card) : null;
    shownAt = Date.now();
    save();
    paint();
    if (question && options.textToSpeech) window.setTimeout(() => speak(question!.prompt), 80);
  }

  function grade(picked: string, known?: boolean): void {
    if (!question || feedback) return;
    const expected = question.type === 'trueFalse' ? String(question.truth) : question.answer;
    const strict = options.grading === 'strict';
    const correct = known ?? (answerMatches(picked, expected, strict)
      || (question.type !== 'trueFalse' && !!question.accept?.some((form) => answerMatches(picked, form, strict))));
    const previous = levels[question.card.id] ?? 0;
    feedback = { correct, previous, level: nextLevel(previous, correct), picked, written: question.type === 'written' };
    needsRetype = feedback.written && !correct && options.retypeMissed;
    paint();
  }

  function commit(): void {
    if (!question || !feedback || needsRetype) return;
    const { card } = question;
    levels[card.id] = feedback.level;
    const event = { s: 'learn' as const, f: studyDeckFolder(), k: card.id, ms: Date.now() - shownAt };
    const terminal = feedback.correct && feedback.level >= goalTarget(goal);
    const firstMiss = !feedback.correct && !scheduled.has(card.id);
    if (terminal || firstMiss) {
      scheduled.add(card.id);
      void answerCard(card.id, feedback.correct, event);
    } else logAnswer({ ...event, ok: feedback.correct });

    queue.shift();
    if (feedback.correct && feedback.level >= goalTarget(goal)) {
      completed.add(card.id);
      if (feedback.level >= MASTERY) reviewIds.delete(card.id);
    } else {
      completed.delete(card.id);
      if (!feedback.correct) reviewIds.add(card.id);
      queue.push(card.id);
    }
    round.push({ id: card.id, correct: feedback.correct });
    answered++;
    feedback = null;
    question = null;
    if (round.length >= ROUND_SIZE && queue.length) {
      checkpoint = true;
      save();
      paint();
    } else ask();
  }

  function continueRound(): void {
    round = [];
    checkpoint = false;
    ask();
  }

  function applySettings(): void {
    const form = host.querySelector<HTMLFormElement>('#learn-options');
    if (!form) return;
    const data = new FormData(form);
    const types = (['multipleChoice', 'trueFalse', 'written', 'flashcard'] as QuestionType[])
      .filter((type) => data.has(type));
    if (!types.length) return alert('Choose at least one question type.');
    const starredOnly = data.has('starredOnly');
    if (starredOnly && !ids.some((id) => stars.has(id))) return alert('Star at least one card first.');
    const reviewOnly = data.has('reviewOnly');
    if (reviewOnly && !ids.some((id) => reviewIds.has(id) && (!starredOnly || stars.has(id)))) return alert('No cards in this selection need review.');
    options = {
      answerSide: data.get('answerSide') === 'definition' ? 'definition' : 'term',
      questionTypes: types,
      grading: data.get('grading') === 'strict' ? 'strict' : 'forgiving',
      retypeMissed: data.has('retypeMissed'),
      shuffle: data.has('shuffle'),
      starredOnly,
      reviewOnly,
      textToSpeech: data.has('textToSpeech'),
    };
    const active = eligibleIds();
    completed = new Set([...completed].filter((id) => active.includes(id)));
    queue = mergeQueue(active, queue, [...completed]);
    showOptions = false;
    save();
    ask();
  }

  function progressHeader(): string {
    const active = eligibleIds();
    const counts = progressCounts(active, levels);
    const pct = active.length ? Math.round(completed.size / active.length * 100) : 0;
    const segments = Array.from({ length: ROUND_SIZE }, (_, index) => {
      const item = round[index];
      return `<span class="learn-segment${item ? (item.correct ? ' is-correct' : ' is-wrong') : index === round.length ? ' is-current' : ''}"></span>`;
    }).join('');
    return `<div class="learn-topbar">
      <a class="btn btn-ghost" href="#/wordbank">✕ Exit</a>
      <div class="learn-buckets" aria-label="${counts.fresh} new, ${counts.learning} learning, ${counts.mastered} mastered">
        <span>New ${counts.fresh}</span><span>Learning ${counts.learning}</span><span>Mastered ${counts.mastered}</span>
      </div>
      <button class="btn btn-ghost" data-action="options">Options</button>
    </div>
    <div class="learn-round-progress"><span>${round.length}</span>${segments}<span>${Math.min(ROUND_SIZE, queue.length + round.length)}</span></div>
    <div class="learn-total"><span style="width:${pct}%"></span></div>`;
  }

  function questionHtml(): string {
    if (!question) return '';
    const starred = stars.has(question.card.id);
    const label = question.type === 'multipleChoice' ? 'Multiple choice'
      : question.type === 'trueFalse' ? 'True or false'
      : question.type === 'flashcard' ? 'Flashcard' : 'Write the answer';
    let controls = '';
    if (question.type === 'multipleChoice') {
      controls = `<div class="test-options">${question.choices!.map((choice, index) => {
        const correct = feedback && answerMatches(choice, question!.answer, options.grading === 'strict');
        const picked = feedback?.picked === choice;
        const key = 'zxcv'[index];
        return `<button class="test-opt${correct ? ' is-correct' : picked ? ' is-wrong' : ''}" data-choice="${index}" aria-keyshortcuts="${key} ${index + 1}"${feedback ? ' disabled' : ''}><span class="test-opt-key">${key?.toUpperCase() ?? index + 1}</span><span>${escapeHtml(choice)}</span></button>`;
      }).join('')}</div>`;
    } else if (question.type === 'trueFalse') {
      controls = `<div class="learn-statement">${escapeHtml(question.statement ?? '')}</div><div class="test-tf">
        <button class="test-opt" data-bool="true" aria-keyshortcuts="z"${feedback ? ' disabled' : ''}><span class="test-opt-key">Z</span> True</button>
        <button class="test-opt" data-bool="false" aria-keyshortcuts="x"${feedback ? ' disabled' : ''}><span class="test-opt-key">X</span> False</button></div>`;
    } else if (question.type === 'flashcard') {
      controls = revealed
        ? `<div class="learn-revealed">${escapeHtml(question.answer)}</div><div class="learn-self-grade"><button class="btn btn-ghost" data-known="false" aria-keyshortcuts="z">Still learning <kbd class="study-key">Z</kbd></button><button class="btn btn-primary" data-known="true" aria-keyshortcuts="x">I know this <kbd class="study-key">X</kbd></button></div>`
        : '<button class="btn btn-primary learn-show-answer" data-action="reveal" aria-keyshortcuts="Space Enter">Show answer <kbd class="study-key">Space / Enter</kbd></button>';
    } else {
      controls = `<div class="test-write"><input class="test-write-input${feedback ? (feedback.correct ? ' is-correct' : ' is-wrong') : ''}" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type the answer…" value="${escapeHtml(feedback?.picked ?? '')}"${feedback ? ' disabled' : ''}/>${feedback ? '' : '<button class="btn btn-primary" data-action="submit" aria-keyshortcuts="Enter">Submit <kbd class="study-key">Enter</kbd></button>'}</div>`;
    }
    const message = !feedback ? '' : feedback.correct
      ? feedback.level >= goalTarget(goal) ? 'Correct — mastered' : 'Correct — learning'
      : `Not yet — ${escapeHtml(question.answer)}`;
    const retype = needsRetype ? '<label class="learn-retype">Retype the correct answer<input class="test-write-input" id="learn-retype" autocomplete="off" /></label>' : '';
    return `<div class="test-card learn-card">
      <div class="learn-card-tools"><span class="test-q-label">${label}</span><span><button class="learn-icon" data-action="audio" aria-label="Read aloud">🔊</button><button class="learn-icon${starred ? ' is-starred' : ''}" data-action="star" aria-label="${starred ? 'Unstar' : 'Star'} card">${starred ? '★' : '☆'}</button></span></div>
      <div class="test-prompt">${escapeHtml(question.prompt)}${question.context ? `<span class="learn-context">Complete the example: ${escapeHtml(question.context)}</span>` : ''}</div>${controls}
      <div class="test-feedback"><div class="test-feedback-msg${feedback ? (feedback.correct ? ' is-correct' : ' is-wrong') : ''}">${message}${retype}</div>
        ${!feedback && question.type !== 'flashcard' ? '<button class="btn btn-ghost" data-action="dont-know">Don\'t know?</button>' : ''}
        ${feedback ? `${feedback.written && !feedback.correct ? '<button class="btn btn-ghost" data-action="override">I was right</button>' : ''}<button class="btn btn-primary" data-action="next" aria-keyshortcuts="Enter"${needsRetype ? ' disabled' : ''}>Next → <kbd class="study-key">Enter</kbd></button>` : ''}
      </div></div>`;
  }

  function goalHtml(): string {
    const counts = progressCounts(ids, levels);
    return `<div class="learn-goal-card"><p class="study-label">Word bank · ${cards.length} cards</p><h1>Choose a goal for this session</h1>
      <p class="hint">Saved progress: ${counts.learning} learning · ${counts.mastered} mastered</p>
      <div class="learn-goals"><button class="learn-goal${goal === 'cram' ? ' is-active' : ''}" data-goal="cram"><b>Cram for a test</b><span>One correct answer per card</span></button>
      <button class="learn-goal${goal === 'master' ? ' is-active' : ''}" data-goal="master"><b>Memorize it all</b><span>Recognition, then recall</span></button></div>
      <button class="btn btn-primary" data-action="start">${saved?.queue?.length ? 'Resume Learn' : 'Start Learn'} →</button></div>`;
  }

  function checkpointHtml(): string {
    const active = eligibleIds();
    const pct = active.length ? Math.round(completed.size / active.length * 100) : 0;
    const correct = round.filter((item) => item.correct).length;
    return `<div class="learn-checkpoint"><h1>${correct === round.length ? 'Nice work, you’re crushing it.' : 'Round complete — keep going.'}</h1>
      <p><b>Total set progress: ${pct}%</b></p><div class="learn-total learn-total-large"><span style="width:${pct}%"></span></div>
      <p class="hint">${correct} correct · ${round.length - correct} to revisit · ${completed.size} of ${active.length} complete</p>
      <h2>Terms studied in this round</h2><div class="learn-round-list">${round.map((item) => {
        const card = byId.get(item.id)!;
        return `<div class="learn-round-item"><span>${item.correct ? '✓' : '↻'}</span><b>${escapeHtml(card.term)}</b><span>${escapeHtml(card.definition)}</span></div>`;
      }).join('')}</div><button class="btn btn-primary" data-action="continue-round" aria-keyshortcuts="Enter">Continue <kbd class="study-key">Enter</kbd></button></div>`;
  }

  function optionsHtml(): string {
    const checked = (value: boolean): string => value ? ' checked' : '';
    return `<div class="learn-modal-backdrop"><form class="learn-options" id="learn-options"><h2>Options</h2>
      <fieldset><legend>Study selection</legend><label><input type="checkbox" name="shuffle"${checked(options.shuffle)}> Shuffle terms</label><label><input type="checkbox" name="starredOnly"${checked(options.starredOnly)}> Study starred terms only</label><label><input type="checkbox" name="reviewOnly"${checked(options.reviewOnly)}> Only study cards that need review</label></fieldset>
      <fieldset><legend>Question types</legend>${([
        ['multipleChoice', 'Multiple choice'], ['trueFalse', 'True / false'], ['written', 'Written'], ['flashcard', 'Flashcards'],
      ] as [QuestionType, string][]).map(([type, label]) => `<label><input type="checkbox" name="${type}"${checked(options.questionTypes.includes(type))}> ${label}</label>`).join('')}</fieldset>
      <fieldset><legend>Answer with</legend><label><input type="radio" name="answerSide" value="term"${checked(options.answerSide === 'term')}> Term</label><label><input type="radio" name="answerSide" value="definition"${checked(options.answerSide === 'definition')}> Meaning</label></fieldset>
      <fieldset><legend>See images with</legend><select disabled><option>No images in this set</option></select></fieldset>
      <fieldset><legend>Grading options</legend><label><input type="radio" name="grading" value="forgiving"${checked(options.grading === 'forgiving')}> Forgive punctuation, accents, - and /</label><label><input type="radio" name="grading" value="strict"${checked(options.grading === 'strict')}> Require the exact answer</label><label><input type="checkbox" name="retypeMissed"${checked(options.retypeMissed)}> Retype missed written answers</label></fieldset>
      <fieldset><legend>Audio</legend><label><input type="checkbox" name="textToSpeech"${checked(options.textToSpeech)}> Text to speech</label></fieldset>
      <div class="learn-mode-links"><a class="btn btn-ghost" href="#/play/spell/wordbank">Start Write mode</a></div>
      <div class="learn-modal-actions"><button type="button" class="btn btn-danger" data-action="restart">Restart Learn</button><span></span><button type="button" class="btn btn-ghost" data-action="cancel-options">Cancel</button><button type="button" class="btn btn-primary" data-action="save-options">Save</button></div>
    </form></div>`;
  }

  function paint(): void {
    let body: string;
    if (showGoal) body = goalHtml();
    else if (checkpoint) body = checkpointHtml();
    else if (!question && !queue.length) body = `<div class="learn-done"><h1>All ${eligibleIds().length} cards complete 🎉</h1><p>You finished every card in this selection.</p><button class="btn btn-primary" data-action="restart">Study again</button></div>`;
    else body = questionHtml();
    host.innerHTML = `<div class="page learn-page">${showGoal ? '' : progressHeader()}${body}</div>${showOptions ? optionsHtml() : ''}`;
    host.querySelector<HTMLInputElement>('.test-write-input:not([disabled])')?.focus();
  }

  const onClick = (event: Event): void => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-goal],[data-choice],[data-bool],[data-known],[data-action]');
    if (!target) return;
    if (target.dataset.goal) {
      const nextGoal = target.dataset.goal as LearnGoal;
      if (goal !== nextGoal) { goal = nextGoal; restart(false); }
      paint();
      return;
    }
    if (target.dataset.choice && question?.choices) return grade(question.choices[Number(target.dataset.choice)] ?? '');
    if (target.dataset.bool) return grade(target.dataset.bool);
    if (target.dataset.known) return grade('', target.dataset.known === 'true');
    switch (target.dataset.action) {
      case 'start':
        if (!queue.length) restart(false);
        showGoal = false;
        checkpoint = round.length >= ROUND_SIZE && queue.length > 0;
        if (checkpoint) paint(); else ask();
        break;
      case 'submit': grade(host.querySelector<HTMLInputElement>('.test-write-input')?.value ?? ''); break;
      case 'dont-know': grade('', false); break;
      case 'reveal': revealed = true; paint(); break;
      case 'next': commit(); break;
      case 'continue-round': continueRound(); break;
      case 'audio': if (question) speak(feedback ? question.answer : question.prompt); break;
      case 'star':
        if (!question) break;
        if (stars.has(question.card.id)) stars.delete(question.card.id); else stars.add(question.card.id);
        save(); paint(); break;
      case 'override':
        if (!feedback) break;
        feedback = { ...feedback, correct: true, level: nextLevel(feedback.previous, true) };
        needsRetype = false; paint(); break;
      case 'options': showOptions = true; paint(); break;
      case 'cancel-options': showOptions = false; paint(); break;
      case 'save-options': applySettings(); break;
      case 'restart': restart(true); showOptions = false; showGoal = false; ask(); break;
    }
  };

  const onInput = (event: Event): void => {
    if ((event.target as HTMLInputElement).id !== 'learn-retype' || !question) return;
    needsRetype = !answerMatches((event.target as HTMLInputElement).value, question.answer, options.grading === 'strict');
    const next = host.querySelector<HTMLButtonElement>('[data-action="next"]');
    if (next) next.disabled = needsRetype;
  };

  const onKey = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement;
    const typing = !!target.closest('input, textarea, select') || target.isContentEditable;
    if (!host.isConnected || event.defaultPrevented || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (showGoal || showOptions) return;
    // Let focused controls handle their own native activation.
    if ((event.key === 'Enter' || event.key === ' ') && target.closest('button, a')) return;
    if (checkpoint) {
      if (!typing && event.key === 'Enter') { event.preventDefault(); continueRound(); }
      return;
    }
    if (event.key === 'Enter' && feedback && !needsRetype) { event.preventDefault(); commit(); }
    else if (event.key === 'Enter' && typing && !feedback) { event.preventDefault(); grade((event.target as HTMLInputElement).value); }
    else if (!typing && !feedback && question) {
      const key = event.key.toLowerCase();
      const index = /^[1-4]$/.test(key) ? Number(key) - 1 : 'zxcv'.indexOf(key);
      if (question.type === 'multipleChoice' && index >= 0 && index < (question.choices?.length ?? 0)) {
        event.preventDefault(); grade(question.choices![index]!);
      } else if (question.type === 'trueFalse' && (key === 'z' || key === 'x')) {
        event.preventDefault(); grade(String(key === 'z'));
      } else if (question.type === 'flashcard') {
        if (!revealed && (key === ' ' || key === 'enter')) {
          event.preventDefault(); revealed = true; paint();
        } else if (revealed && (key === 'z' || key === 'x')) {
          event.preventDefault(); grade('', key === 'x');
        }
      }
    }
  };

  host.addEventListener('click', onClick);
  host.addEventListener('input', onInput);
  document.addEventListener('keydown', onKey, { signal });
  paint();
  return () => {
    document.removeEventListener('keydown', onKey);
    speechSynthesis?.cancel();
  };
}
