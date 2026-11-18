// Node 24: pure grading and persistence checks, with no browser or backend.
import assert from 'node:assert/strict';
import {
  deserializeMultipleAnswers,
  formatMultipleAnswers,
  isCorrect,
  isCorrectMultiple,
  serializeMultipleAnswers,
} from '../src/grading.ts';

const correct = ['First correct choice', 'Second correct choice'];
assert.equal(isCorrectMultiple([...correct].reverse(), correct), true, 'checkbox order must not affect grading');
assert.equal(isCorrectMultiple([correct[0]], correct), false, 'a partial answer must fail');
assert.equal(isCorrectMultiple([...correct, 'Distractor'], correct), false, 'an extra choice must fail');
assert.equal(isCorrectMultiple([correct[0], 'Distractor'], correct), false, 'an equally sized incorrect set must fail');
assert.equal(isCorrectMultiple([], correct), false, 'an empty selection must fail');
assert.equal(isCorrectMultiple([], []), false, 'an empty answer key must not pass');
assert.equal(isCorrectMultiple([' FIRST   CORRECT CHOICE ', 'second correct choice'], correct), true, 'use existing whitespace/case normalization');
assert.equal(isCorrectMultiple([...correct, correct[0]], correct), true, 'duplicate values are the same choice');
assert.equal(isCorrectMultiple([...correct, ' '], correct), false, 'blank choices must fail');

const punctuation = ['A, B', 'A "quoted" choice', 'Choice [with brackets]', 'Line\nbreak'];
const stored = serializeMultipleAnswers(punctuation);
assert.equal(typeof stored, 'string', 'AnswerRecord.value must remain a string');
assert.deepEqual(deserializeMultipleAnswers(stored), punctuation, 'restore every complete choice, including punctuation');
assert.equal(formatMultipleAnswers(stored), punctuation.map((choice) => `• ${choice}`).join('\n'), 'AI receives readable choices instead of serialized JSON');
for (const invalid of ['', 'unfinished [', 'null', '"One choice"', '{}', '["Choice", 42]']) {
  assert.deepEqual(deserializeMultipleAnswers(invalid), [], `ignore malformed or wrong-shaped stored value: ${invalid}`);
}
assert.equal(formatMultipleAnswers(''), '');
assert.deepEqual(deserializeMultipleAnswers(serializeMultipleAnswers([])), []);

// Ordinary radio and typed questions still accept any listed alternative.
assert.equal(isCorrect(correct[0], correct), true);
assert.equal(isCorrect(' FIRST   CORRECT CHOICE ', correct), true);
assert.equal(isCorrect('Distractor', correct), false);
assert.equal(isCorrect('', correct), false);
assert.equal(isCorrect(serializeMultipleAnswers(correct), correct), false);

console.log('Multiple-answer checks passed: exact-set grading, string persistence, restored choices, readable AI input, and unchanged single-answer grading.');
