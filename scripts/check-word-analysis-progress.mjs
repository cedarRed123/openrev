// Verify every all-tile word-analysis section shares word banks, and partially assembled
// groups are persisted without becoming graded history.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import ts from 'typescript';
import { testForChapter, UNTESTED_CHAPTERS } from '../src/data/schedule.ts';

const quizSource = await readFile(new URL('../src/views/quiz.ts', import.meta.url), 'utf8');
const between = (start, end) => {
  const from = quizSource.indexOf(start);
  const to = quizSource.indexOf(end, from);
  assert(from >= 0 && to > from, `locate ${start}`);
  return quizSource.slice(from, to);
};
const groupingJs = ts.transpile([
  between('function isWordAnalysisAnswer(', '\nfunction splitWordAnalysisAnswer('),
  between('/** A section made only of tile-built', '\nfunction renderSection('),
].join('\n'), { target: ts.ScriptTarget.ES2022 });
const { isSharedWordBankSection, wordBankGroups } = new Function('testForChapter', 'UNTESTED_CHAPTERS', `${groupingJs}\nreturn { isSharedWordBankSection, wordBankGroups };`)(testForChapter, UNTESTED_CHAPTERS);

const dataDir = new URL('../src/data/', import.meta.url);
const shared = [];
for (const file of (await readdir(dataDir)).filter((name) => /^chapter.*\.json$/.test(name))) {
  const chapter = JSON.parse(await readFile(new URL(file, dataDir), 'utf8'));
  for (const section of chapter.sections) {
    if (!isSharedWordBankSection(chapter, section)) continue;
    shared.push(chapter.chapter);
    const groups = wordBankGroups(section.questions);
    const sizes = groups.map((group) => group.length);
    assert.deepEqual(groups.flat(), section.questions, `chapter ${chapter.chapter}: banks cover every question once, in order`);
    assert(Math.max(...sizes) <= 5 && Math.max(...sizes) - Math.min(...sizes) <= 1, `chapter ${chapter.chapter}: bank sizes ${sizes.join(',')} are at most five and even`);
  }
}
assert.deepEqual(shared.sort((a, b) => a - b), [6, 7, 8, 9, 10, 11, 12, 14, 15], 'every chapter with an all-tile word-analysis section shares its word banks');

const progressSource = await readFile(new URL('../src/progress.ts', import.meta.url), 'utf8');
const helpersStart = progressSource.indexOf('function withoutUndefined');
const helpersEnd = progressSource.indexOf('\nexport function createNewAttempt', helpersStart);
const summaryStart = progressSource.indexOf('function summarizeProgress');
assert(helpersStart >= 0 && helpersEnd > helpersStart && summaryStart > helpersEnd);
const summaryJs = ts.transpile(progressSource.slice(helpersStart, helpersEnd) + '\n' + progressSource.slice(summaryStart), { target: ts.ScriptTarget.ES2022 });
const summarize = new Function(`${summaryJs}\nreturn summarizeProgress;`)();

const answers = {
  incomplete: { value: '', correct: false, updatedAt: 1, wordAnalysisPartial: ['A', ''] },
  fullDraft: { value: 'B + C = definition', correct: true, updatedAt: 2, wordAnalysisPartial: ['B', 'C'] },
  correct: { value: 'right', correct: true, updatedAt: 3 },
  incorrect: { value: 'wrong', correct: false, updatedAt: 4 },
};
const data = { attempts: [{ id: 'a', number: 1, createdAt: 1, updatedAt: 4, answers }], currentAttemptId: 'a' };
assert.deepEqual(summarize([10], new Map([['10', data]]))[10], { answeredCount: 2, correctCount: 1 }, 'both incomplete and full-but-unchecked rows are excluded from totals');
const restored = JSON.parse(JSON.stringify(data));
assert.deepEqual(restored.attempts[0].answers.incomplete.wordAnalysisPartial, ['A', ''], 'draft slot order survives a saved progress round trip');
delete restored.attempts[0].answers.fullDraft.wordAnalysisPartial;
assert.deepEqual(summarize([10], new Map([['10', restored]]))[10], { answeredCount: 3, correctCount: 2 }, 'checking a completed row makes it count once');

const studySource = await readFile(new URL('../src/studyStore.ts', import.meta.url), 'utf8');
const legacyStart = studySource.indexOf('function legacyEvents(');
const legacyEnd = studySource.indexOf('\n/**', legacyStart);
assert(legacyStart >= 0 && legacyEnd > legacyStart);
const legacyJs = ts.transpile(studySource.slice(legacyStart, legacyEnd), { target: ts.ScriptTarget.ES2022 });
const getDocs = async () => ({ docs: [{ id: '10', data: () => data }] });
const legacyEvents = new Function('getDocs', 'collection', 'db', `let legacyCache = null;\n${legacyJs}\nreturn legacyEvents;`)(getDocs, () => null, {});
const events = await legacyEvents('test-user');
assert.deepEqual(events.map((event) => event.k).sort(), ['correct', 'incorrect'], 'draft rows do not become past study events');

console.log('Word-analysis progress checks passed: shared banks in chapters 6-15, even bank sizes, drafts excluded from answers and study events.');
