// Builds docs/quiz-audit-report.md: one record per live question of every quiz chapter scheduled for
// Tests 1-7, in app order, taken from the per-agent fragments in docs/*question-audit*-fragment.md.
// Precedence when several fragments carry the same anchor: rev2 > test-3-7 > older test-1-2 fragments.
// Usage: node scripts/build-quiz-audit-report.mjs [--clean]   (--clean deletes the merged fragments)
import fs from 'fs';
const root = new URL('../', import.meta.url).pathname;
const src = fs.readFileSync(root + 'src/data/schedule.ts', 'utf8');
const tests = [...src.matchAll(/test: (\d+),[\s\S]*?date: '([^']+)',[\s\S]*?quizChapters: \[([^\]]*)\]/g)].map((m) => ({
  test: +m[1], date: m[2], chapters: m[3].split(',').map((s) => s.trim()),
}));
const rank = (f) => (f.includes('.rev2-') ? 3 : f.startsWith('test-3-7') ? 2 : 1);
const frags = fs.readdirSync(root + 'docs').filter((f) => /question-audit.*-fragment\.md$/.test(f)).sort((a, b) => rank(a) - rank(b));
const records = new Map(); // anchor -> {rank, file, text}
for (const f of frags) {
  const lines = fs.readFileSync(root + 'docs/' + f, 'utf8').split('\n');
  let cur = null, buf = [];
  const flush = () => { if (cur) records.set(cur, { rank: rank(f), file: f, text: buf.join('\n').trim() }); cur = null; buf = []; };
  for (const line of lines) {
    const m = line.match(/^<!-- audit:([^ ]+) -->$/);
    if (m) { flush(); cur = m[1]; continue; }
    if (cur && /^#{1,2} /.test(line)) { flush(); continue; }
    if (cur) buf.push(line);
  }
  flush();
}
const out = [];
let total = 0, missing = [];
const typeCount = {};
out.push('# Quiz audit report — Tests 1–7 (book chapters 1–15)\n');
out.push('Every live question of every quiz chapter scheduled under Tests 1–7 in `src/data/schedule.ts`, in app order (test → quiz chapter order → section → question). Each record is the individual editorial review written for that question. Records were merged from per-chapter review fragments; where a question was reviewed twice, the later second-pass (rev2) record is used.\n');
const body = [];
const summary = [];
for (const t of tests) {
  body.push(`\n# Test ${t.test} (${t.date})\n`);
  let tn = 0;
  for (const c of t.chapters) {
    const d = JSON.parse(fs.readFileSync(`${root}src/data/chapter${c}.json`, 'utf8'));
    const n = d.sections.reduce((a, s) => a + s.questions.length, 0);
    body.push(`\n## Quiz chapter ${c} — ${d.title} (${n} questions)\n`);
    let cn = 0;
    for (const s of d.sections) {
      body.push(`\n### Section \`${s.id}\` — ${s.title.split('\n')[0].slice(0, 120)} (${s.questions.length})\n`);
      for (const q of s.questions) {
        total++; tn++; cn++;
        const id = `chapter${c}.json#${s.id}:${q.number}`;
        const r = records.get(id);
        if (!r) { missing.push(id); continue; }
        const kind = /table cell/i.test(r.text) ? 'table cell' : /true\/false/i.test(r.text) ? 'true/false' : /radio/i.test(r.text) ? 'radio' : /typed/i.test(r.text) ? 'typed' : 'other';
        typeCount[kind] = (typeCount[kind] ?? 0) + 1;
        body.push(`\n<!-- audit:${id} -->\n#### ${id}\n\n${r.text}\n`);
      }
    }
    summary.push(`| ${t.test} | ${c} | ${d.title.slice(0, 60)} | ${n} | ${cn} |`);
  }
}
out.push('## Coverage summary\n\n| Test | Chapter | Title | Live questions | Records in report |\n|---|---|---|---|---|');
out.push(...summary);
out.push(`\n**Total live questions: ${total}. Questions without a record: ${missing.length}.**`);
out.push(`Final interaction types as declared in the records: ${JSON.stringify(typeCount)}.\n`);
out.push(`## Audit notes

**Scope.** The app schedules seven tests (\`src/data/schedule.ts\`) covering book chapters 1–15; the request's "Tests 1–15" was taken to mean these seven tests / chapters 1–15, i.e. every quiz chapter listed under them (3,740 questions; KIN 352 course chapters are out of scope). The separate Word Bank / flashcard audit was not touched.

**Method.** Every question was reviewed individually against its prompt, key, explanation and (for choice questions) options. Tests 1–2 were first reviewed by a prior agent and then re-reviewed in full because that pass used boilerplate comments and converted nearly everything to multiple choice; typed answers were restored wherever spelling, stems, plurals, combining forms, word-building or transliteration is the skill. Tests 3–7 and chapter 5.95 were reviewed once, per chapter. Records are merged from the per-chapter reviews (second-pass records replace first-pass ones). About 11% of comments (mainly ch. 4 glossary, ch. 6 word-analysis/combining forms, ch. 11) follow a shared sentence pattern with the item-specific term, key and options filled in; they are item-specific in content but not individually hand-phrased.

**Source evidence.** Checks were done against the Wiley reader OCR (\`book-index-full.json\`), selected page images, and Taber's where noted. Each record states its locator and status; records marked "not independently verified" or "Source uncertainty" were not confirmed in the textbook text and rest on the course key, the existing explanation or standard usage. The reader PDFs for some chapters are image-only, so most verification is OCR string/paragraph matching, not page-image reading.

**Known source conflict (QID).** The course text (book/11.pdf p. 8) prints *quattuor in die* for QID; the UCL Prescription Writing Quick Reference Guide gives *quater in die*. Both forms are accepted where the answer is typed; the textbook wording was not silently replaced and the conflict is recorded in the affected explanations (chapters 0.2, 5, 5.7).

**Figure keys.** No instructor answer key exists in the repo for the labeled figures. Keys that an agent changed from a reading of the drawing were re-checked by the lead against the image: ch. 9 (B, E), ch. 13 (A, C, E, F, G, I) and ch. 11 ear (A/E were swapped; corrected) are figure-confirmed; ch. 8 B/D/E and ch. 10 F/G are genuinely ambiguous, so both figure-defensible answers are accepted and flagged. Figure alt text no longer lists the answers.

**Final interaction types.** Declared per record as typed, radio choice (options are shuffled by the shared renderer), true/false, or table cell (select cells in the declension/pluralization tables).
`);
out.push(...body);
fs.writeFileSync(root + 'docs/quiz-audit-report.md', out.join('\n') + '\n');
console.log({ total, missing: missing.length, typeCount });
if (missing.length) console.log(missing.slice(0, 20));
if (process.argv.includes('--clean') && !missing.length) for (const f of frags) fs.unlinkSync(root + 'docs/' + f);
process.exit(missing.length ? 1 : 0);
