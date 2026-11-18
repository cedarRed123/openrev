// Exercise the real question handler with a deferred AI provider and in-memory UI/persistence.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import { wireWordAnalysis } from '../src/views/wordAnalysis.ts';
import { escapeHtml, renderAiText } from '../src/dom.ts';

const source = await readFile(new URL('../src/views/quiz.ts', import.meta.url), 'utf8');
const start = source.indexOf('function wireQuestion(');
const streamStart = source.indexOf('function streamFeedbackText(');
const end = source.indexOf('\n/**\n * The stored explanation', start);
assert(streamStart >= 0 && start > streamStart && end > start, 'locate the question handler');
const js = ts.transpile(source.slice(streamStart, end), { target: ts.ScriptTarget.ES2022 });

class Element {
  constructor(dataset = {}) {
    this.listeners = new Map();
    this.dataset = dataset;
    this.classList = { toggle() {}, add() {}, remove() {} };
    this.disabled = false;
    this.value = '';
    this.innerHTML = '';
  }
  set innerHTML(value) {
    for (const child of this.children ?? []) child.parentElement = null;
    this.children = [];
    this.html = value;
  }
  get innerHTML() { return this.html; }
  append(child) {
    if (child.parentElement) child.parentElement.children = child.parentElement.children.filter((item) => item !== child);
    child.parentElement = this;
    this.children.push(child);
  }
  remove() {
    if (this.parentElement) this.parentElement.children = this.parentElement.children.filter((item) => item !== this);
    this.parentElement = null;
  }
  addEventListener(type, listener) {
    const listeners = this.listeners.get(type) ?? [];
    listeners.push(listener);
    this.listeners.set(type, listeners);
  }
  click() { if (!this.disabled) this.emit('click', { target: this }); }
  emit(type, event = {}) {
    for (const listener of this.listeners.get(type) ?? []) listener({ preventDefault() {}, ...event });
  }
  querySelector() { return null; }
  querySelectorAll() { return []; }
}

const check = new Element();
const input = new Element();
const feedback = new Element();
const card = new Element();
card.querySelectorAll = () => [];
card.closest = () => null;
const chips = [new Element({ value: 'A' }), new Element({ value: 'B' }), new Element({ value: 'C' })];
const slots = [new Element({ index: '0', value: '' }), new Element({ index: '1', value: '' })];
const workspace = {
  dataset: { definition: 'definition' },
  querySelectorAll: (selector) => selector === '.word-analysis-chip' ? chips : slots,
  querySelector: () => input,
  closest: () => card,
};
card.querySelector = (selector) => ({ '.answer-input': input, '.check-btn': check, '.feedback': feedback, '.word-analysis-workspace': workspace })[selector] ?? null;
const panels = [];
const root = { querySelector: () => card, querySelectorAll: (selector) => selector === '.word-analysis-workspace' ? [workspace] : [] };
const writes = [];
const requests = [];
const chats = [];
const errors = [];
let provider = 'test';
const context = {
  questionKey: () => 'section:1',
  itemCardId: () => 'card',
  cssEscape: (value) => value,
  bookRefFor: () => null,
  chapterLabel: () => 'Chapter',
  isCorrect: (value, answers) => answers.includes(value),
  isCorrectMultiple: () => false,
  serializeMultipleAnswers: () => '',
  formatMultipleAnswers: (value) => value,
  saveAnswer: async (...args) => { writes.push(structuredClone(args[4])); },
  logAnswer() {},
  answerCard: async () => {},
  feedbackHtml: (correct, _answers, _explanation, ai, _ref, _match, _note, pending) =>
    JSON.stringify({ correct, ai: ai?.text ?? null, pending: pending ?? null }),
  getAiSettings: () => ({ provider }),
  explainAnswer: (_settings, request, onStream) => {
    const entry = { request, onStream };
    requests.push(entry);
    return new Promise((resolve, reject) => { entry.resolve = resolve; entry.reject = reject; });
  },
  storedExplanation: (result) => ({ text: result.text, source: result.source, provider, updatedAt: 1 }),
  aiFailedNote: () => null,
  escapeHtml: (value) => value,
  renderAiText: (value) => value,
  iconRegenerate: '',
  iconChat: '',
  document: { createElement: () => {
    const panel = new Element();
    panel.streamTarget = new Element();
    panel.querySelector = (selector) => selector === '.feedback-explanation' ? panel.streamTarget : null;
    return panel;
  } },
  openChatPanel: (options) => chats.push(options),
  openBookPanel() {},
  formatBookRef: () => '',
  watchWebLlmProgress: () => () => {},
  webLlmProgressHtml: () => '',
  window: globalThis,
  console: { error: (...args) => errors.push(args) },
};
const wireQuestion = new Function(...Object.keys(context), `${js}\nreturn wireQuestion;`)(...Object.values(context));
const saved = {};
wireQuestion(root, { title: 'Chapter' }, { id: 'section', title: 'Section', questions: [{ number: 1 }] },
  1, ['B + A = definition'], 'Built-in explanation', 'Prompt', { uid: 'u' }, 1, {}, 'attempt', saved, null, null, new Set());
wireWordAnalysis(root);

chips[0].click();
chips[1].click();
assert.equal(requests.length, 1, 'wrong answer starts an explanation');
const responseColumn = feedback.children[0];
assert.match(responseColumn?.className ?? '', /\bword-analysis-ai-responses\b/, 'the response column is a direct child of feedback');
assert.match(responseColumn.className, /\bfeedback-ai-box\b/, 'the response column participates in the feedback grid');
panels.push(responseColumn.children[0]);
assert.equal(panels[0]?.parentElement, responseColumn, 'the pending AI panel is inside the response column');
assert.equal(check.disabled, false, 'the question remains editable and checkable while AI is pending');
check.click();
assert.equal(requests.length, 1, 'checking the same answer again does not duplicate a pending request');
const dataTransfer = { setData() {} };
chips[2].emit('dragstart', { dataTransfer });
slots[0].emit('drop', { dataTransfer });
chips[2].emit('dragend', { dataTransfer });
assert.equal(requests.length, 2, 'replacing a tile checks again while the first request is pending');
panels.push(responseColumn.children[1]);
slots[0].emit('dragstart', { dataTransfer });
slots[1].emit('drop', { dataTransfer });
slots[0].emit('dragend', { dataTransfer });
assert.equal(requests.length, 3, 'swapping placed tiles checks again while earlier requests are pending');
panels.push(responseColumn.children[2]);
chips[0].emit('dragstart', { dataTransfer });
slots[1].emit('drop', { dataTransfer });
chips[0].emit('dragend', { dataTransfer });
assert.equal(saved['section:1'].correct, true, 'a corrected answer grades before the old AI response');
assert.equal(saved['section:1'].value, 'B + A = definition');
assert.equal(responseColumn.parentElement, feedback, 'the same response column survives re-rendering the corrected verdict');
assert.deepEqual(responseColumn.children, panels, 'all pending explanations stay in their original column after a re-check');
requests[0].onStream('Earlier explanation streaming');
assert.equal(panels[0].streamTarget.textContent, 'Earlier explanation streaming', 'the original request continues streaming to its own panel');
assert.equal(panels[1].streamTarget.textContent, undefined, 'one request cannot stream into another response');
requests[2].resolve({ source: 'ai', text: 'Explanation of the newest wrong answer' });
await new Promise((resolve) => setTimeout(resolve, 0));
requests[0].resolve({ source: 'ai', text: 'Explanation of the earlier answer' });
requests[1].resolve({ source: 'ai', text: 'Explanation of the middle answer' });
await new Promise((resolve) => setTimeout(resolve, 0));
assert.equal(saved['section:1'].correct, true, 'old AI response cannot replace the latest answer');
assert.equal(saved['section:1'].value, 'B + A = definition');
assert.equal(writes.at(-1).correct, true, 'persisting the explanation cannot restore stale grading');
assert.equal(panels.length, 3, 'each request has its own response display');
assert.match(panels[0].innerHTML, /Explanation of the earlier answer/, 'the earlier explanation remains visible');
assert.match(panels[1].innerHTML, /Explanation of the middle answer/, 'the middle explanation remains visible');
assert.match(panels[2].innerHTML, /Explanation of the newest wrong answer/, 'the newest explanation remains visible');
assert.equal(responseColumn.parentElement, feedback, 'completed explanations remain in the feedback column');
assert.match(saved['section:1'].explanation.text, /Explanation of the newest wrong answer/, 'a late older response does not replace a newer saved explanation');
assert.match(saved['section:1'].explanation.text, /:\n\nExplanation of the newest wrong answer/, 'saved explanation separates its context with actual newlines');

// Re-render a serialized answer with the real feedback renderer, as a reload does.
const renderStart = source.indexOf('export function builtinFeedbackHtml(');
const renderEnd = source.indexOf('\nfunction cssEscape(', renderStart);
assert(renderStart >= 0 && renderEnd > renderStart, 'locate feedback renderer');
const renderJs = ts.transpile(source.slice(renderStart, renderEnd).replace('export function builtinFeedbackHtml', 'function builtinFeedbackHtml'), { target: ts.ScriptTarget.ES2022 });
const renderFeedback = new Function('escapeHtml', 'renderAiText', 'bookRefHtml', 'iconRegenerate', 'iconChat', `${renderJs}\nreturn feedbackHtml;`)(escapeHtml, renderAiText, () => '', '', '');
const restored = JSON.parse(JSON.stringify(writes.at(-1)));
const restoredHtml = renderFeedback(restored.correct, ['B + A = definition'], 'Built-in explanation', restored.explanation, null, null);
assert.match(restoredHtml, /feedback-correct/, 'the restored verdict remains correct');
assert.match(restoredHtml, /For your answer B \+ C = definition:<br><br>Explanation of the newest wrong answer/, 'the real renderer shows the AI response and its original answer after reload');
// AI failure notes and regeneration progress live inside the right-hand AI panel, not below it.
const failedHtml = renderFeedback(false, ['B + A = definition'], 'Built-in explanation', null, null, null, 'AI explanation unavailable');
const [failedBox, failedNote, failedRetry] = ['feedback-ai-box', 'AI explanation unavailable', 'regen-btn'].map((text) => failedHtml.indexOf(text));
assert(failedBox >= 0 && failedBox < failedNote && failedNote < failedRetry, 'a failure note sits inside the AI panel, above its retry button');
assert.match(renderFeedback(true, ['B + A = definition'], 'Built-in explanation', null, null, null, null, 'Streaming explanation…'), /feedback-ai-box is-pending/, 'regenerating a correct answer shows its pending panel');

slots[0].emit('dragstart', { dataTransfer });
slots[1].emit('drop', { dataTransfer });
slots[0].emit('dragend', { dataTransfer });
assert.equal(requests.length, 4);
assert.equal(responseColumn.children.length, 3, 'checking a previously explained answer reuses its panel');
requests[3].resolve({ source: 'ai', text: 'Explanation without a later correction' });
await new Promise((resolve) => setTimeout(resolve, 0));
assert.doesNotMatch(feedback.innerHTML, /Getting explanation/, 'feedback no longer claims to be pending after the request completes');
assert.doesNotMatch(panels[0].innerHTML, /Getting explanation/, 'the completed response panel is no longer pending');
assert.match(panels[0].innerHTML, /Explanation without a later correction/);

chips[2].emit('dragstart', { dataTransfer });
slots[0].emit('drop', { dataTransfer });
chips[2].emit('dragend', { dataTransfer });
assert.equal(requests.length, 5);
requests[4].resolve({ source: 'fallback', text: 'Built-in fallback' });
await new Promise((resolve) => setTimeout(resolve, 0));
assert.match(panels[1].innerHTML, /Explanation of the middle answer/, 'a failed retry preserves its existing AI explanation');
assert.doesNotMatch(panels[1].innerHTML, /Built-in fallback/, 'failed retry does not overwrite a good explanation');
provider = 'none';
slots[0].emit('dragstart', { dataTransfer });
slots[1].emit('drop', { dataTransfer });
slots[0].emit('dragend', { dataTransfer });
assert.equal(requests.length, 5, 'no provider means no AI request');
assert.equal(responseColumn.children.length, 3, 'no provider means no pending AI panel');
assert.doesNotMatch(feedback.innerHTML, /Getting explanation/, 'built-in-only feedback does not show a pending AI response');

// Actions on an earlier response retain its answer context after a correction.
provider = 'test';
const buttonTarget = (selected) => ({ closest: (selector) => selector === selected ? {} : null });
panels[0].emit('click', { target: buttonTarget('.chat-btn'), stopPropagation() {} });
assert.equal(chats.at(-1).request.userAnswer, 'A + B = definition', 'chat refers to the response’s original answer');
assert.equal(chats.at(-1).seedExplanation.text, 'Explanation without a later correction', 'chat uses that response as its seed');
const answerBeforeReset = structuredClone(saved['section:1']);
const panelsBeforeReset = [...responseColumn.children];
const assertSamePanels = (message) => assert(
  responseColumn.children.length === panelsBeforeReset.length && responseColumn.children.every((panel, index) => panel === panelsBeforeReset[index]),
  message,
);
panels[0].emit('click', { target: buttonTarget('.regen-btn'), stopPropagation() {} });
assert.equal(requests.length, 6, 'regeneration starts a new explanation');
assert.equal(requests.at(-1).request.userAnswer, 'A + B = definition', 'regeneration refers to the response’s original answer');
assertSamePanels('reset keeps the same panel instead of appending a duplicate');
panels[0].emit('click', { target: buttonTarget('.regen-btn'), stopPropagation() {} });
assert.equal(requests.length, 6, 'repeated reset while pending does not start another request');
panels[1].emit('click', { target: buttonTarget('.regen-btn'), stopPropagation() {} });
assert.equal(requests.length, 7, 'another answer can regenerate independently');
assert.equal(requests[6].request.userAnswer, 'C + B = definition');
assertSamePanels('independent resets do not add panels');
requests[6].resolve({ source: 'ai', text: 'Other regenerated explanation' });
await new Promise((resolve) => setTimeout(resolve, 0));
requests[5].resolve({ source: 'ai', text: 'Regenerated explanation' });
await new Promise((resolve) => setTimeout(resolve, 0));
assertSamePanels('finished resets retain the original panel identities');
assert.match(panels[0].innerHTML, /Regenerated explanation/, 'reset replaces the original panel content');
assert.doesNotMatch(panels[0].innerHTML, /Explanation without a later correction/, 'the old response is not duplicated');
assert.match(panels[1].innerHTML, /Other regenerated explanation/, 'independent response remains in its own panel');
assert.equal(saved['section:1'].value, answerBeforeReset.value, 'regeneration cannot change the current answer');
assert.equal(saved['section:1'].correct, answerBeforeReset.correct, 'regeneration cannot change the current verdict');
assert.match(saved['section:1'].explanation.text, /Other regenerated explanation/, 'late older reset cannot replace a newer saved response');
panels[0].emit('click', { target: buttonTarget('.chat-btn'), stopPropagation() {} });
assert.equal(chats.at(-1).seedExplanation.text, 'Regenerated explanation', 'chat uses the regenerated response');

panels[0].emit('click', { target: buttonTarget('.regen-btn'), stopPropagation() {} });
assert.equal(requests.length, 8, 'the updated panel can be reset again');
requests[7].reject(new Error('provider unavailable'));
await new Promise((resolve) => setTimeout(resolve, 0));
assertSamePanels('failed reset does not add a duplicate');
assert.equal(errors.length, 1, 'the provider failure is reported');
assert.match(panels[0].innerHTML, /Regenerated explanation/, 'failed reset preserves the previous response');
assert.match(panels[0].innerHTML, /Unable to get an AI explanation/, 'failure is visible with a retry path');
panels[0].emit('click', { target: buttonTarget('.regen-btn'), stopPropagation() {} });
assert.equal(requests.length, 9, 'a failed reset can be retried');
requests[8].resolve({ source: 'fallback', text: 'Fallback after reset' });
await new Promise((resolve) => setTimeout(resolve, 0));
assertSamePanels('fallback also stays in the existing panel');
assert.match(panels[0].innerHTML, /Regenerated explanation/, 'fallback preserves the last successful AI response');
assert.doesNotMatch(panels[0].innerHTML, /Fallback after reset/);

// Re-completing a shared word bank re-grades unchanged rows without a new AI call.
card.closest = (selector) => selector === '.word-analysis-group' ? {} : null;
input.value = 'A + B = definition';
check.click();
await new Promise((resolve) => setTimeout(resolve, 0));
assert.equal(requests.length, 9, 'a shared-bank re-grade reuses the explanation for an unchanged wrong answer');
card.closest = () => null;

// A reloaded answer has a corrected verdict and an explanation for an earlier,
// incorrect answer. Its reset control must reuse that context and replace the
// restored AI panel, including for records saved before answer metadata existed.
async function checkRestoredReset(explanation, label) {
  const restoredFeedback = new Element();
  const restoredPanel = new Element();
  restoredPanel.className = 'feedback-ai-box';
  restoredFeedback.append(restoredPanel);
  restoredFeedback.querySelector = (selector) =>
    selector.includes(':scope > .feedback-ai-box') && restoredPanel.parentElement === restoredFeedback ? restoredPanel : null;
  const restoredCard = new Element();
  const restoredInput = new Element();
  const restoredCheck = new Element();
  const restoredWorkspace = {};
  restoredCard.querySelectorAll = () => [];
  restoredCard.querySelector = (selector) => ({
    '.answer-input': restoredInput,
    '.check-btn': restoredCheck,
    '.feedback': restoredFeedback,
    '.word-analysis-workspace': restoredWorkspace,
  })[selector] ?? null;
  const restoredRoot = { querySelector: () => restoredCard };
  const savedAfterReload = { 'section:1': { value: 'B + A = definition', correct: true, updatedAt: 10, explanation } };
  wireQuestion(restoredRoot, { title: 'Chapter' }, { id: 'section', title: 'Section', questions: [{ number: 1 }] },
    1, ['B + A = definition'], 'Built-in explanation', 'Prompt', { uid: 'u' }, 1, {}, 'attempt', savedAfterReload, null, null, new Set());
  const requestCount = requests.length;
  restoredFeedback.emit('click', { target: buttonTarget('.regen-btn') });
  assert.equal(requests.length, requestCount + 1, `${label}: reset starts one request`);
  assert.equal(requests.at(-1).request.userAnswer, 'A + B = definition', `${label}: reset uses the original wrong answer`);
  assert.equal(requests.at(-1).request.wasCorrect, false, `${label}: reset uses the original verdict`);
  assert.equal(restoredFeedback.children.length, 1, `${label}: restored panel is replaced rather than duplicated`);
  const column = restoredFeedback.children[0];
  assert.equal(column.children.length, 1, `${label}: one pending response is shown`);
  requests.at(-1).resolve({ source: 'ai', text: 'Fresh explanation after reload' });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(savedAfterReload['section:1'].correct, true, `${label}: current verdict remains correct`);
  assert.equal(savedAfterReload['section:1'].value, 'B + A = definition', `${label}: current answer stays in place`);
  assert.equal(savedAfterReload['section:1'].explanation.answerValue, 'A + B = definition', `${label}: regenerated answer context is saved`);
  assert.match(column.children[0].innerHTML, /Fresh explanation after reload/, `${label}: replacement response is visible`);
}
const priorExplanation = { source: 'ai', provider: 'test', updatedAt: 1, text: 'For your answer A + B = definition:\n\nOriginal explanation' };
await checkRestoredReset(priorExplanation, 'legacy record');
await checkRestoredReset({ ...priorExplanation, answerValue: 'A + B = definition', answerCorrect: false }, 'record with metadata');

// Typed questions: grading never waits for the AI, and a wrong answer's late explanation
// is kept beside a correct retry without reverting it.
function typedQuestion() {
  const answerInput = new Element();
  const checkButton = new Element();
  const streamTarget = new Element();
  const typedFeedback = new Element();
  typedFeedback.querySelector = (selector) => selector === '.feedback-explanation' ? streamTarget : null;
  const typedCard = new Element();
  typedCard.closest = () => null;
  typedCard.querySelector = (selector) => ({ '.answer-input': answerInput, '.check-btn': checkButton, '.feedback': typedFeedback })[selector] ?? null;
  const answers = {};
  wireQuestion({ querySelector: () => typedCard }, { title: 'Chapter' }, { id: 'typed', title: 'Section', questions: [{ number: 1 }] },
    1, ['postlimbic'], 'Built-in explanation', 'Prompt', { uid: 'u' }, 1, {}, 'attempt', answers, null, null, new Set());
  return {
    answers, checkButton, streamTarget, feedback: typedFeedback,
    submit: (value) => { answerInput.value = value; answerInput.emit('keydown', { key: 'Enter' }); },
    shown: () => JSON.parse(typedFeedback.innerHTML),
  };
}
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

const firstTry = typedQuestion();
let before = requests.length;
firstTry.submit('postlimbic');
assert.equal(requests.length, before, 'a correct first try asks the AI nothing');
assert.deepEqual(firstTry.shown(), { correct: true, ai: null, pending: null }, 'a correct first try shows no AI panel');

const typed = typedQuestion();
before = requests.length;
typed.submit('postlimbix');
assert.equal(requests.length, before + 1, 'a wrong typed answer asks the AI');
assert.equal(requests.at(-1).request.userAnswer, 'postlimbix');
assert.equal(typed.checkButton.disabled, false, 'the answer stays checkable while the AI works');
typed.submit('postlimbix');
assert.equal(requests.length, before + 1, 'rechecking a pending answer does not ask twice');
typed.submit('postlimbic');
assert.equal(requests.length, before + 1, 'a correct retry asks the AI nothing');
assert.deepEqual(typed.shown(), { correct: true, ai: null, pending: 'Getting explanation…' }, 'the correct verdict shows at once, beside the explanation still on its way');
requests[before].onStream('Why postlimbix');
assert.equal(typed.streamTarget.textContent, 'Why postlimbix', 'the pending explanation keeps streaming beside the correct verdict');
requests[before].resolve({ source: 'ai', text: 'Why postlimbix is wrong' });
await tick();
assert.equal(typed.answers['section:1'].correct, true, 'the late AI response does not revert the correct answer');
assert.equal(typed.answers['section:1'].value, 'postlimbic');
assert.equal(writes.at(-1).correct, true, 'the saved answer stays correct');
assert.equal(writes.at(-1).explanation.text, 'Why postlimbix is wrong', 'the correct answer keeps the wrong answer’s explanation');
assert.equal(writes.at(-1).explanation.answerValue, 'postlimbix', 'the explanation records which answer it explains');
assert.deepEqual(typed.shown(), { correct: true, ai: 'Why postlimbix is wrong', pending: null });

// Overlapping wrong answers: only the newest streams, and an older reply finishing last loses.
typed.submit('postlimbia');
typed.submit('postlimbib');
assert.equal(requests.length, before + 3);
typed.streamTarget.textContent = '';
requests[before + 1].onStream('older text');
assert.equal(typed.streamTarget.textContent, '', 'a superseded request does not stream into the panel');
requests[before + 2].resolve({ source: 'ai', text: 'Explains postlimbib' });
await tick();
assert.equal(typed.shown().pending, null, 'the newest explanation is not hidden behind an older pending one');
requests[before + 1].resolve({ source: 'ai', text: 'Explains postlimbia' });
await tick();
assert.equal(typed.answers['section:1'].explanation.text, 'Explains postlimbib', 'an older reply finishing last does not replace the newer one');
assert.deepEqual(typed.shown(), { correct: false, ai: 'Explains postlimbib', pending: null });

typed.submit('postlimbiq');
requests[before + 3].resolve({ source: 'fallback', text: 'Built-in' });
await tick();
assert.equal(typed.answers['section:1'].explanation.text, 'Explains postlimbib', 'a failed request keeps the last AI explanation');

// Regenerating beside a correct verdict re-explains the wrong answer it is about.
typed.submit('postlimbic');
typed.feedback.emit('click', { target: buttonTarget('.regen-btn') });
assert.equal(requests.length, before + 5);
assert.equal(requests.at(-1).request.userAnswer, 'postlimbib');
assert.equal(requests.at(-1).request.wasCorrect, false);
requests.at(-1).resolve({ source: 'ai', text: 'Regenerated for postlimbib' });
await tick();
assert.equal(typed.answers['section:1'].correct, true, 'regenerating cannot change the current verdict');
assert.deepEqual(typed.shown(), { correct: true, ai: 'Regenerated for postlimbib', pending: null });

const repeated = typedQuestion();
const beforeRepeat = requests.length;
repeated.submit('same mistake');
requests.at(-1).resolve({ source: 'ai', text: 'Explanation for the same mistake' });
await tick();
repeated.submit('same mistake');
assert.equal(requests.length, beforeRepeat + 1, 'repeating a wrong answer after its explanation finishes does not ask again');
assert.equal(repeated.shown().ai, 'Explanation for the same mistake');
repeated.submit('different mistake');
assert.equal(requests.length, beforeRepeat + 2, 'a different wrong answer still asks for an explanation');
requests.at(-1).resolve({ source: 'ai', text: 'Explanation for the different mistake' });
await tick();
repeated.submit('same mistake');
assert.equal(requests.length, beforeRepeat + 3, 'returning to an earlier wrong answer after a different guess asks for an explanation');
requests.at(-1).resolve({ source: 'ai', text: 'Fresh explanation after changing answers' });
await tick();

const enabledLater = typedQuestion();
const beforeEnable = requests.length;
provider = 'none';
enabledLater.submit('same guess');
assert.equal(requests.length, beforeEnable);
provider = 'test';
enabledLater.submit('same guess');
assert.equal(requests.length, beforeEnable + 1, 'an earlier check with AI off cannot suppress the first real request');
requests.at(-1).resolve({ source: 'ai', text: 'Explanation after turning on AI' });
await tick();

console.log('Quiz async explanation checks passed: correction remains usable and older AI response arrives without reverting it.');
