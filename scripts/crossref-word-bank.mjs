// Cross-references the word bank against a snapshot (default docs/word-bank/snapshot-2026-10-01.json) so a
// cleanup can't lose real terms silently. Every snapshot card must still be in src/data/flashcards.json,
// or be listed in docs/word-bank/cleanup-2026-10-01.json with a category and reason; a removed duplicate must
// name a kept card that exists; and every snapshot term not removed as fake/irrelevant/backwards must still
// have at least one card. Writes docs/word-bank/cross-reference.md and fails on any discrepancy.
import { readFile, writeFile } from 'node:fs/promises';

const read = async (rel) => JSON.parse(await readFile(new URL(`../${rel}`, import.meta.url), 'utf8'));
const snapshotPath = process.argv[2] ?? 'docs/word-bank/snapshot-2026-10-01.json';
const snapshot = await read(snapshotPath);
const cleanup = await read('docs/word-bank/cleanup-2026-10-01.json');
const cards = await read('src/data/flashcards.json');

const key = (c) => `${c.term}|${c.meaning}|${c.kind}`;
const now = new Map(cards.map((c) => [key(c), c]));
const termsNow = new Set(cards.map((c) => c.term.toLowerCase()));
const removed = new Map(cleanup.removed.map((r) => [`${r.term}|${r.meaning}|${r.kind}`, r]));
const TERM_GOES = new Set(['fake', 'irrelevant', 'backwards', 'useless', 'not-in-book-or-quiz']);
const problems = [];
const tally = { kept: 0, removed: {} };

for (const c of snapshot.cards) {
  const k = key(c);
  if (now.has(k)) { tally.kept++; continue; }
  const r = removed.get(k);
  if (!r) { problems.push(`snapshot card missing without a listed reason: ${c.term} = ${c.meaning} [${c.kind}]`); continue; }
  if (!r.reason?.trim()) problems.push(`removal has no reason: ${k}`);
  tally.removed[r.category] = (tally.removed[r.category] ?? 0) + 1;
  if (r.category === 'duplicate' && !(r.keptAs && now.has(r.keptAs))) problems.push(`duplicate removed but its kept card is not in the set: ${k} -> ${r.keptAs}`);
  if (!TERM_GOES.has(r.category) && !termsNow.has(c.term.toLowerCase()) && r.category !== 'duplicate') {
    problems.push(`real term lost: ${c.term} (removed as ${r.category}) has no remaining card`);
  }
}
for (const k of removed.keys()) if (now.has(k)) problems.push(`card listed as removed is still in the set: ${k}`);
const snapKeys = new Set(snapshot.cards.map(key));
const added = cards.filter((c) => !snapKeys.has(key(c)));

const rows = cleanup.removed.map((r) => `| ${r.term} | ${r.meaning.replace(/\|/g, '/')} | ${r.category} | ${r.reason.replace(/\|/g, '/')}${r.keptAs ? ` (kept: ${r.keptAs.split('|').slice(0, 2).join(' = ')})` : ''} |`);
const md = [
  '# Word bank cross-reference', '',
  `Snapshot: \`${snapshotPath}\` (${snapshot.cards.length} cards). Now: \`src/data/flashcards.json\` (${cards.length} cards).`, '',
  `- Kept unchanged: ${tally.kept}`,
  `- Removed: ${cleanup.removed.length} (${Object.entries(tally.removed).map(([k, v]) => `${k} ${v}`).join(', ')})`,
  `- Not in the snapshot (added): ${added.length}${added.length ? ` — ${added.map((c) => `${c.term} = ${c.meaning}`).join('; ')}` : ''}`,
  `- Discrepancies: ${problems.length}`, '',
  '## Removed cards', '', '| Term | Meaning | Category | Reason |', '|---|---|---|---|', ...rows, '',
];
await writeFile(new URL('../docs/word-bank/cross-reference.md', import.meta.url), md.join('\n'));
if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} discrepanc${problems.length === 1 ? 'y' : 'ies'} between the snapshot and the word bank.`);
  process.exit(1);
}
console.log(`Cross-reference OK: ${snapshot.cards.length} snapshot cards → ${tally.kept} kept, ${cleanup.removed.length} removed with reasons (${Object.entries(tally.removed).map(([k, v]) => `${k} ${v}`).join(', ')}), ${added.length} added; no real term lost.`);
