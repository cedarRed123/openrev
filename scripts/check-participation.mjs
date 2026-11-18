// node --experimental-strip-types scripts/check-participation.mjs
import assert from 'node:assert/strict';
import { participationBonus } from '../src/participation.ts';

for (const [ratio, expected] of [
  ['20/27', 200 / 27], ['0/27', 0], ['27/27', 10],
  ['7.4074/10', 7.4074], [' 20 / 27 ', 200 / 27], ['.5/2', 2.5],
]) {
  assert.ok(Math.abs(participationBonus(ratio) - expected) < 1e-12, ratio);
}
for (const ratio of ['', '20', 'abc', '1/0', '0/0', '-1/27', '28/27', '1/2/3', 'Infinity/27']) {
  assert.equal(participationBonus(ratio), null, ratio);
}
// Participation adds to the base grade; it never reduces the tests' weight.
assert.ok(Math.abs(80 + participationBonus('20/27') - 87.4074074074074) < 1e-12);
assert.equal(100 + participationBonus('27/27'), 110);
console.log('Participation: fraction conversion, extra credit, and invalid input checks passed.');
