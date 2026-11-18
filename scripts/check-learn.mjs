import assert from 'node:assert/strict';
import { answerMatches, exampleBlank, exampleBlanks, goalTarget, mergeQueue, nextLevel, progressCounts } from '../src/views/learnLogic.ts';

assert.equal(answerMatches(' crani/o- ', 'CRANIO', false), true);
assert.equal(answerMatches('crani/o-', 'cranio', true), false);
assert.equal(nextLevel(1, true), 2);
assert.equal(nextLevel(2, false), 0);
assert.equal(goalTarget('cram'), 1);
assert.equal(exampleBlank('-cle', ['ventricle']), 'ventri____');
assert.equal(exampleBlank('-algia', ['Atopalgia']), 'Atop____');
assert.equal(exampleBlank('cata-', ['cataractogenic']), '____ractogenic');
assert.equal(exampleBlank('-gnosia', ['Agnosia']), undefined);
assert.equal(exampleBlank('-ule', []), undefined);
assert.deepEqual(exampleBlanks('-tia', ['dementia', 'inertia']), ['demen____', 'iner____']);
assert.deepEqual(exampleBlanks('-tia, -ce', ['dementia', 'sequence']), ['demen____', 'sequen____']);
assert.deepEqual(exampleBlanks('sinistr/o-', ['sinistrocardia', 'Sinistrolateralis']), ['____cardia', '____lateralis']);
assert.deepEqual(mergeQueue(['a', 'b', 'c'], ['b', 'old', 'b'], ['a']), ['b', 'c']);
assert.deepEqual(progressCounts(['a', 'b', 'c'], { a: 0, b: 1, c: 2 }), { fresh: 1, learning: 1, mastered: 1 });
console.log('Learn logic checks passed.');
