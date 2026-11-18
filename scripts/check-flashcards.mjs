// Guards the hard-coded flashcard set (src/data/flashcards.json): no duplicate card ids, no blank
// term or meaning, no course-unit (chapter 100+, KIN 352) card, and every card id from the deck as it
// was derived at runtime before hard-coding (scripts/flashcards-baseline-ids.json) still present, so
// no saved spaced-repetition history is orphaned. The only exceptions are the ids listed, each with its
// reason, in scripts/flashcards-removed-ids.json (merged duplicates, and terms in neither the Wiley book
// nor any course quiz).
import { readFile } from 'node:fs/promises';

const read = async (rel) => JSON.parse(await readFile(new URL(`../${rel}`, import.meta.url), 'utf8'));
const cards = await read('src/data/flashcards.json');
const baseline = await read('scripts/flashcards-baseline-ids.json');
const removed = (await read('scripts/flashcards-removed-ids.json')).ids;
const NUMBER_KINDS = new Set(['Roman numeral', 'Greek cardinal', 'Greek ordinal', 'Counting adverb', 'Latin cardinal', 'Latin ordinal']);
const KINDS = new Set([...NUMBER_KINDS, 'prefix', 'suffix', 'root', 'combining form', 'word', 'medical abbreviation']);
const SOURCES = new Set(['quiz', 'book', 'reference']);

// Same id rule as termCardId (src/scheduler.ts); the games add `|kind` to a repeated number card.
const termCardId = (term, meaning) => `t:${term.toLowerCase()}|${meaning.toLowerCase()}`;
const problems = [];
const ids = new Set();
const seen = new Set();
for (const [i, card] of cards.entries()) {
  const where = `card ${i} (${JSON.stringify(card.term)} = ${JSON.stringify(card.meaning)})`;
  if (typeof card.term !== 'string' || !card.term.trim()) problems.push(`${where}: missing term`);
  if (typeof card.meaning !== 'string' || !card.meaning.trim()) problems.push(`${where}: missing meaning`);
  if (!KINDS.has(card.kind)) problems.push(`${where}: unknown kind ${JSON.stringify(card.kind)}`);
  if (!SOURCES.has(card.source)) problems.push(`${where}: unknown source ${JSON.stringify(card.source)}`);
  if (card.chapter >= 100) problems.push(`${where}: course unit chapter ${card.chapter} (KIN 352) must never be a flashcard`);
  if (card.tests?.some((t) => !Number.isInteger(t) || t < 1 || t > 7)) problems.push(`${where}: bad tests ${card.tests}`);
  // The page calls .join() on these and renders the rest as text: wrong types crash the word bank.
  for (const f of ['examples', 'forms', 'related', 'filters']) {
    if (card[f] !== undefined && !(Array.isArray(card[f]) && card[f].every((v) => typeof v === 'string'))) problems.push(`${where}: ${f} must be a list of strings`);
  }
  for (const f of ['origin', 'plural', 'genitive', 'equivalent']) {
    if (card[f] !== undefined && typeof card[f] !== 'string') problems.push(`${where}: ${f} must be a string`);
  }
  for (const f of ['chunk', 'page', 'chapter', 'declension']) {
    if (card[f] !== undefined && typeof card[f] !== 'number') problems.push(`${where}: ${f} must be a number`);
  }
  if (card.tests !== undefined && !Array.isArray(card.tests)) problems.push(`${where}: tests must be a list`);
  if (card.language !== undefined && !['G', 'L', 'ML'].includes(card.language)) problems.push(`${where}: bad language ${card.language}`);
  if (card.gender !== undefined && !['m', 'f', 'n'].includes(card.gender)) problems.push(`${where}: bad gender ${card.gender}`);
  if (typeof card.term !== 'string' || typeof card.meaning !== 'string') continue;
  const id = termCardId(card.term, card.meaning);
  const key = NUMBER_KINDS.has(card.kind) ? `${id}|${card.kind}` : id;
  if (seen.has(key)) problems.push(`${where}: duplicate id ${key}`);
  seen.add(key);
  ids.add(NUMBER_KINDS.has(card.kind) && ids.has(id) ? `${id}|${card.kind}` : id);
}
const missing = baseline.ids.filter((id) => !ids.has(id) && !removed[id]);
for (const id of missing) problems.push(`baseline card missing (saved progress would be orphaned): ${id}`);
for (const [id, why] of Object.entries(removed)) {
  if (!why?.trim()) problems.push(`removed id without a reason: ${id}`);
  if (ids.has(id)) problems.push(`removed id is back in the set: ${id}`);
  if (!baseline.ids.includes(id)) problems.push(`removed id is not a baseline id: ${id}`);
}
// Every term comes from the Wiley book or a course quiz. A definition may use Taber's wording, but a card must
// not cite Taber's as its source.
for (const card of cards) if (/taber['’]s/i.test(`${card.meaning} ${card.origin ?? ''}`)) problems.push(`card cites Taber's: ${card.term}`);
for (const card of cards) if (/\(old definition\)/i.test(card.term)) problems.push(`"(old definition)" duplicate card: ${card.term}`);

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} problem(s) in src/data/flashcards.json.`);
  process.exit(1);
}
const kept = baseline.ids.filter((id) => ids.has(id)).length;
console.log(`Flashcards: ${cards.length} cards; ${kept} of ${baseline.ids.length} baseline ids present, the other ${baseline.ids.length - kept} removed with a listed reason; ${ids.size - kept} added; no duplicates, blanks, course-unit, Taber's or "(old definition)" cards.`);
