// Run: node --experimental-strip-types scripts/check-search.mjs
import assert from 'node:assert/strict';
import { MAX_PER_GROUP, searchItems } from '../src/search.ts';

const page = (label, href) => ({ group: 'Pages', label, href });
const chapter = (n, title) => ({ group: 'Chapters', label: `Chapter ${n}: ${title}`, keys: String(n), href: `#/quiz/${n}` });
const term = (t, meaning) => ({ group: 'Terms', label: t, detail: meaning, href: '#/wordbank' });

const items = [
  page('Home', '#/'), page('Daily review', '#/review'), page('Study statistics', '#/stats'),
  chapter(7, 'Skeletal system'), chapter(7.1, 'Bones'), chapter(17, 'Heart'),
  term('cardi/o', 'heart'), term('osteo/o', 'bone'),
];

// case-insensitive match on a page name
assert.deepEqual(searchItems(items, 'DAILY').map((i) => i.href), ['#/review']);
// chapter by number: "7.1" finds only chapter 7.1; "7" lists 7 and 7.1 (whole word / prefix) before 17 (anywhere)
assert.deepEqual(searchItems(items, '7.1').map((i) => i.href), ['#/quiz/7.1']);
assert.deepEqual(searchItems(items, '7').map((i) => i.href), ['#/quiz/7', '#/quiz/7.1', '#/quiz/17']);
// term by meaning
assert.deepEqual(searchItems(items, 'bone').map((i) => i.label), ['Chapter 7.1: Bones', 'osteo/o']);
assert.equal(searchItems(items, 'heart').filter((i) => i.group === 'Terms')[0].label, 'cardi/o');
// every token must match
assert.deepEqual(searchItems(items, 'heart bone'), []);
assert.deepEqual(searchItems(items, 'zzz'), []);
// empty query: pages only
assert.deepEqual(searchItems(items, '  ').map((i) => i.group), ['Pages', 'Pages', 'Pages']);
// cap per group
const many = Array.from({ length: 50 }, (_, i) => term(`root${i}`, 'common meaning'));
assert.equal(searchItems(many, 'common').length, MAX_PER_GROUP);
assert.equal(searchItems(many, 'common', 3).length, 3);

console.log('check-search: ok');
