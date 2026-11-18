// Exercise the word-analysis event handlers without a browser dependency (Node 22+).
import assert from 'node:assert/strict';
import { wireWordAnalysis } from '../src/views/wordAnalysis.ts';

class Element {
  constructor(dataset = {}) {
    this.dataset = dataset;
    this.listeners = new Map();
    this.classes = new Set();
    this.classList = {
      add: (name) => this.classes.add(name),
      remove: (...names) => names.forEach((name) => this.classes.delete(name)),
      contains: (name) => this.classes.has(name),
      toggle: (name, force) => force ? this.classes.add(name) : this.classes.delete(name),
    };
    this.disabled = false;
    this.value = '';
  }
  addEventListener(type, listener) {
    const listeners = this.listeners.get(type) ?? [];
    listeners.push(listener);
    this.listeners.set(type, listeners);
  }
  emit(type, event = {}) {
    event.preventDefault ??= () => { event.defaultPrevented = true; };
    for (const listener of this.listeners.get(type) ?? []) listener(event);
    return event;
  }
  click() { if (!this.disabled && !this.hidden) this.emit('click'); }
}

function fixture(definition) {
  const chips = ['A', 'B', 'C', 'D'].map((value) => new Element({ value }));
  const slots = Array.from({ length: 3 }, (_, index) => new Element({ index: String(index), value: '' }));
  const input = new Element();
  const check = new Element();
  let checks = 0;
  check.addEventListener('click', () => checks++);
  const card = { querySelector: (selector) => selector === '.check-btn' ? check : null };
  const workspace = {
    dataset: { definition },
    querySelectorAll: (selector) => selector === '.word-analysis-chip' ? chips : slots,
    querySelector: (selector) => selector === '.answer-input' ? input : null,
    closest: () => card,
  };
  return { workspace, chips, slots, input, check, get checks() { return checks; } };
}

const first = fixture('first definition');
const second = fixture('second definition');
wireWordAnalysis({ querySelectorAll: (selector) => selector === '.word-analysis-workspace' ? [first.workspace, second.workspace] : [] });
const values = (question) => question.slots.map((slot) => slot.dataset.value);
const drag = (from, to) => {
  const data = new Map();
  const dataTransfer = { setData: (type, value) => data.set(type, value), getData: (type) => data.get(type) ?? '' };
  from.emit('dragstart', { dataTransfer });
  to.emit('dragover', { dataTransfer });
  to.emit('drop', { dataTransfer });
  from.emit('dragend', { dataTransfer });
};

first.chips[0].click();
first.chips[1].click();
assert.deepEqual(values(first), ['A', 'B', ''], 'clicks fill leftmost available slots');
first.chips[0].click();
assert.deepEqual(values(first), ['A', 'B', ''], 'a used tile cannot be duplicated');
first.slots[0].click();
assert.deepEqual(values(first), ['', 'B', ''], 'clicking a placed tile removes it');
first.chips[2].click();
assert.deepEqual(values(first), ['C', 'B', ''], 'a click fills the leftmost gap');
assert.equal(first.input.value, '', 'an incomplete answer stays empty');
drag(first.chips[3], first.slots[2]);
assert.deepEqual(values(first), ['C', 'B', 'D'], 'dragging a bank tile still works');
assert.equal(first.input.value, 'C + B + D = first definition');
assert.equal(first.checks, 1, 'completing the answer triggers grading');
drag(first.slots[0], first.slots[1]);
assert.deepEqual(values(first), ['B', 'C', 'D'], 'dragging to an occupied slot swaps tiles');
assert.equal(first.input.value, 'B + C + D = first definition');
first.slots[2].click();
drag(first.slots[0], first.slots[2]);
assert.deepEqual(values(first), ['', 'C', 'B'], 'dragging to an empty slot moves the tile');
assert.equal(first.input.value, '');
second.chips[0].click();
assert.deepEqual(values(second), ['A', '', '']);
drag(first.slots[1], second.slots[1]);
assert.deepEqual(values(second), ['A', '', ''], 'a drag cannot move tiles to a different question');
assert.deepEqual(values(first), ['', 'C', 'B']);
drag(first.chips[3], first.slots[1]);
assert.deepEqual(values(first), ['', 'D', 'B'], 'dragging a bank tile onto an occupied slot replaces it');
assert.equal(first.chips[2].classes.has('is-used'), false, 'the replaced tile returns to the bank');
assert.equal(first.chips[3].classes.has('is-used'), true, 'the replacement is marked as used');
first.check.disabled = true;
first.chips[2].click();
assert.deepEqual(values(first), ['', 'D', 'B'], 'do not change an answer while its check is pending');

// A shared bank contains exactly one chip per slot, including repeated values.
function groupFixture(valuesByRow, bankValues) {
  const chips = bankValues.map((value) => new Element({ value }));
  const rows = valuesByRow.map((initial, rowIndex) => {
    const slots = initial.map((value, index) => new Element({ index: String(index), value }));
    const input = new Element();
    const check = new Element();
    const chat = new Element();
    let checks = 0;
    check.addEventListener('click', () => checks++);
    const card = new Element();
    card.querySelector = (selector) => selector === '.check-btn' ? check : selector === '.question-chat-btn' ? chat : null;
    const workspace = {
      dataset: { definition: `definition ${rowIndex + 1}` },
      querySelectorAll: (selector) => selector === '.word-analysis-slot' ? slots : [],
      querySelector: (selector) => selector === '.answer-input' ? input : null,
      closest: () => card,
    };
    return { workspace, slots, input, check, chat, card, get checks() { return checks; } };
  });
  const empty = new Element();
  const group = new Element();
  group.querySelectorAll = (selector) => selector === '.word-analysis-chip' ? chips : selector === '.word-analysis-workspace' ? rows.map((row) => row.workspace) : [];
  group.querySelector = (selector) => selector === '.word-analysis-bank-empty' ? empty : null;
  return { group, rows, chips, empty };
}
const shared = groupFixture([['', ''], ['', ''], ['', ''], ['', ''], ['', '']], ['A', 'B', 'A', 'C', 'D', 'E', 'F', 'G', 'H', 'I']);
const otherGroup = groupFixture([['', '']], ['X', 'Y']);
const drafts = [];
wireWordAnalysis({ querySelectorAll: (selector) => selector === '.word-analysis-group' ? [shared.group, otherGroup.group] : selector === '.word-analysis-workspace' ? [...shared.rows, ...otherGroup.rows].map((row) => row.workspace) : [] }, (state) => drafts.push(state));
for (const chip of shared.chips.slice(0, -1)) chip.click();
assert.deepEqual(shared.rows.map((row) => row.slots.map((slot) => slot.dataset.value)), [['A', 'B'], ['A', 'C'], ['D', 'E'], ['F', 'G'], ['H', '']], 'clicks fill leftmost empty slots across rows, including duplicate-valued chips');
assert.equal(shared.chips.filter((chip) => !chip.hidden).length, 1, 'each placed occurrence consumes exactly one chip');
assert(shared.rows.every((row) => row.checks === 0 && row.check.disabled), 'no row is checked before the whole group is filled');
assert(shared.rows.every((row) => row.chat.disabled), 'chat cannot reveal feedback before the group is filled');
shared.chips[9].click();
assert.equal(shared.chips.filter((chip) => !chip.hidden).length, 0, 'the shared bank is empty when all tiles are placed');
assert.equal(shared.empty.hidden, false, 'the empty-bank indicator appears');
assert(shared.rows.every((row) => row.checks === 1 && !row.check.disabled), 'completing the group checks every row once');
assert.equal(shared.rows[0].input.value, 'A + B = definition 1');
assert.equal(shared.rows[4].input.value, 'H + I = definition 5');

drag(shared.rows[0].slots[1], shared.rows[1].slots[1]);
assert.deepEqual(shared.rows.slice(0, 2).map((row) => row.slots.map((slot) => slot.dataset.value)), [['A', 'C'], ['A', 'B']], 'placed tiles can swap across questions in the same group');
assert.deepEqual(shared.rows.map((row) => row.checks), [2, 2, 1, 1, 1], 'a full-group swap rechecks only the changed questions');
shared.rows[0].slots[0].click();
assert(shared.rows.every((row) => row.check.disabled && row.chat.disabled), 'removing a tile hides group grading and disables checks until full');
assert.equal(shared.chips.filter((chip) => !chip.hidden).length, 1, 'removing a tile returns exactly one occurrence to the bank');
assert(drafts.at(-1).every((row) => Array.isArray(row.values)), 'an incomplete edit saves drafts for the entire group');
assert.equal(shared.rows[0].input.value, '', 'an incomplete row has no gradable answer');
const available = shared.chips.find((chip) => !chip.hidden);
available.click();
assert(shared.rows.every((row) => row.checks >= 2 && !row.check.disabled), 'refilling the final gap checks the complete group again');
drag(shared.rows[0].slots[0], otherGroup.rows[0].slots[0]);
assert.equal(otherGroup.rows[0].slots[0].dataset.value, '', 'a tile cannot be dragged into another group');

// Existing answers can include old distractors that are not in the new bank.
const legacy = groupFixture([['OLD', 'A'], ['', '']], ['A', 'B', 'C', 'D']);
legacy.rows[0].card.classes.add('is-incorrect');
wireWordAnalysis({ querySelectorAll: (selector) => selector === '.word-analysis-group' ? [legacy.group] : selector === '.word-analysis-workspace' ? legacy.rows.map((row) => row.workspace) : [] });
assert.equal(legacy.rows[0].slots[0].dataset.value, 'OLD', 'an old saved distractor remains visible on load');
assert.equal(legacy.chips.filter((chip) => !chip.hidden).length, 3, 'only the available matching saved tile is consumed');
assert(legacy.rows.every((row) => row.check.disabled && row.checks === 0), 'a partially restored group is not graded');
legacy.rows[0].slots[0].click();
assert.equal(legacy.chips.filter((chip) => !chip.hidden).length, 3, 'removing a legacy distractor does not create an extra bank tile');

const legacyFull = groupFixture([['OLD', 'A'], ['B', 'C']], ['A', 'B', 'C', 'D']);
wireWordAnalysis({ querySelectorAll: (selector) => selector === '.word-analysis-group' ? [legacyFull.group] : selector === '.word-analysis-workspace' ? legacyFull.rows.map((row) => row.workspace) : [] });
assert.equal(legacyFull.chips.filter((chip) => !chip.hidden).length, 1, 'an unmatched legacy answer leaves its missing bank tile available');
assert(legacyFull.rows.every((row) => row.check.disabled && row.checks === 0), 'all slots filled with an old distractor cannot prematurely grade while a tile remains');
legacyFull.rows[0].slots[0].click();
legacyFull.chips[3].click();
assert(legacyFull.rows.every((row) => row.checks === 1), 'replacing a legacy distractor with the remaining tile completes the group');

const restoredDraft = groupFixture([['A', 'B'], ['C', 'D']], ['A', 'B', 'C', 'D']);
restoredDraft.rows.forEach((row) => { row.workspace.dataset.draft = 'true'; });
wireWordAnalysis({ querySelectorAll: (selector) => selector === '.word-analysis-group' ? [restoredDraft.group] : selector === '.word-analysis-workspace' ? restoredDraft.rows.map((row) => row.workspace) : [] });
assert(restoredDraft.chips.every((chip) => chip.hidden), 'a fully restored draft consumes every matching bank tile');
assert(restoredDraft.rows.every((row) => row.checks === 1), 'a full group restored as drafts is checked once');
const restoredChecked = groupFixture([['A', 'B']], ['A', 'B']);
wireWordAnalysis({ querySelectorAll: (selector) => selector === '.word-analysis-group' ? [restoredChecked.group] : selector === '.word-analysis-workspace' ? restoredChecked.rows.map((row) => row.workspace) : [] });
assert.equal(restoredChecked.rows[0].checks, 0, 'a previously checked full group is not graded again on reload');

// The whole bank reports once when it is filled (a tutor may be asked) and once on load (never asked).
const reports = [];
const tutored = groupFixture([['', ''], ['', '']], ['A', 'B', 'C', 'D']);
wireWordAnalysis({ querySelectorAll: (selector) => selector === '.word-analysis-group' ? [tutored.group] : selector === '.word-analysis-workspace' ? tutored.rows.map((row) => row.workspace) : [] }, undefined, (group, asked) => reports.push({ group, asked }));
tutored.chips.slice(0, 3).forEach((chip) => chip.click());
assert.equal(reports.length, 0, 'an unfilled bank never reports');
tutored.chips[3].click();
assert.deepEqual(reports, [{ group: tutored.group, asked: true }], 'filling the bank reports it once, after every row is checked');
assert(tutored.rows.every((row) => row.checks === 1), 'rows are checked before the bank reports');
const loaded = groupFixture([['A', 'B']], ['A', 'B']);
wireWordAnalysis({ querySelectorAll: (selector) => selector === '.word-analysis-group' ? [loaded.group] : selector === '.word-analysis-workspace' ? loaded.rows.map((row) => row.workspace) : [] }, undefined, (group, asked) => reports.push({ group, asked }));
assert.deepEqual(reports.at(-1), { group: loaded.group, asked: false }, 'a filled bank on load reports without asking the tutor');

// After the bank is graded, each slot shows right or wrong, also while fixing; never before.
const marked = groupFixture([['', ''], ['', '']], ['A', 'B', 'C', 'D']);
const expected = [['A', 'B'], ['C', 'D']];
marked.rows.forEach((row, r) => row.slots.forEach((slot, i) => { slot.dataset.expected = expected[r][i]; }));
const markDrafts = [];
wireWordAnalysis({ querySelectorAll: (selector) => selector === '.word-analysis-group' ? [marked.group] : selector === '.word-analysis-workspace' ? marked.rows.map((row) => row.workspace) : [] }, (_drafts, graded) => markDrafts.push(graded));
const marks = () => marked.rows.map((row) => row.slots.map((slot) => slot.classList.contains('is-slot-correct') ? 'ok' : slot.classList.contains('is-slot-wrong') ? 'bad' : '-'));
// Place C first so the rows read [C, B] and [A, D].
[2, 1, 0, 3].forEach((index) => marked.chips[index].click());
assert.deepEqual(markDrafts, [false, false, false], 'drafts before grading are not marked graded');
assert.deepEqual(marks(), [['bad', 'ok'], ['bad', 'ok']], 'a filled bank marks every slot');
marked.rows[0].slots[0].click();
assert.deepEqual(marks(), [['bad', 'ok'], ['bad', 'ok']], 'taking a wrong tile out keeps its slot red and the right ones green');
assert.equal(markDrafts.at(-1), true, 'a draft after grading remembers the bank was graded');
marked.rows[1].slots[0].click();
marked.chips[0].click();
assert.deepEqual(marks(), [['ok', 'ok'], ['bad', 'ok']], 'the right tile turns its slot green while fixing');
marked.chips[2].click();
assert.deepEqual(marks(), [['ok', 'ok'], ['ok', 'ok']], 'a fixed bank is all green');
const unmarked = groupFixture([['', ''], ['', '']], ['A', 'B', 'C', 'D']);
unmarked.rows.forEach((row, r) => row.slots.forEach((slot, i) => { slot.dataset.expected = expected[r][i]; }));
wireWordAnalysis({ querySelectorAll: (selector) => selector === '.word-analysis-group' ? [unmarked.group] : selector === '.word-analysis-workspace' ? unmarked.rows.map((row) => row.workspace) : [] });
unmarked.chips[2].click();
assert(unmarked.rows.every((row) => row.slots.every((slot) => !slot.classList.contains('is-slot-correct') && !slot.classList.contains('is-slot-wrong'))), 'nothing is marked before the bank is first filled');

console.log('Word-analysis checks passed: shared bank inventory, delayed grading, restoration, and drag interactions.');
