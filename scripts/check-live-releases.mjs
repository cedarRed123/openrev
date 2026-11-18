import assert from 'node:assert/strict';
import { setTimeout as settle } from 'node:timers/promises';
import { createReleaseUpdater, nextReloadAttempt } from '../src/releaseUpdate.ts';

const current = 'a'.repeat(40);
const newer = 'b'.repeat(40);
const latest = 'c'.repeat(40);
const now = 100_000;
const first = nextReloadAttempt(newer, null, now);
const second = nextReloadAttempt(newer, JSON.stringify(first), now + 5000);
const third = nextReloadAttempt(newer, JSON.stringify(second), now + 10_000);
assert.deepEqual(first, { version: newer, count: 1, at: now });
assert.equal(nextReloadAttempt(newer, JSON.stringify(first), now + 1000), undefined);
assert.equal(third?.count, 3);
assert.equal(nextReloadAttempt(newer, JSON.stringify(third), now + 15_000), undefined);
assert.equal(nextReloadAttempt(newer, JSON.stringify(third), now + 70_000)?.count, 1);
assert.equal(nextReloadAttempt(latest, JSON.stringify(third), now + 15_000)?.count, 1);
let visible = false;
let finish;
const prepared = [];
const applied = [];
const updater = createReleaseUpdater(current, {
  isVisible: () => visible,
  prepare: (version) => {
    prepared.push(version);
    return new Promise((resolve) => { finish = resolve; });
  },
  apply: (version) => applied.push(version),
});

try {
  updater.receive(newer);
  await settle(0);
  assert.deepEqual(prepared, [], 'no reload preparation while hidden');
  visible = true;
  updater.check();
  assert.deepEqual(prepared, [newer], 'returning to the foreground prepares the update');
  updater.receive(latest);
  finish(true);
  await settle(5);
  assert.deepEqual(prepared, [newer, latest]);
  assert.deepEqual(applied, [], 'a superseded release never reloads the app');
  visible = false;
  finish(true);
  await settle(5);
  assert.deepEqual(applied, [], 'the page became hidden while the update was preparing');
  visible = true;
  updater.check();
  finish(true);
  await settle(5);
  assert.deepEqual(applied, [latest], 'only the current confirmed release reloads');
  updater.receive(current);
  updater.receive(newer);
  updater.check();
  assert.deepEqual(applied, [latest], 'only one reload per document');
} finally {
  updater.stop();
}
console.log('Live release scheduling, visibility and retry checks passed.');
