// Usage: node scripts/check-quiz-audit.mjs [chapter ...]   (default: every chapter in schedule.ts)
// Checks: report coverage (one <!-- audit:chapterX.json#section:n --> record per live question),
// choices integrity (answer key present, no duplicates, >=2 choices), prompt leaks.
import fs from 'fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const src = fs.readFileSync(root + 'src/data/schedule.ts', 'utf8');
let chapters = [...src.matchAll(/quizChapters: \[([^\]]*)\]/g)].flatMap((m) => m[1].split(',').map((s) => s.trim()));
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (args.length) chapters = args;
const anchors = new Map();
const reportOnly = fs.existsSync(root + 'docs/quiz-audit-report.md');
for (const f of fs.readdirSync(root + 'docs').filter((f) => (reportOnly ? f === 'quiz-audit-report.md' : /question-audit.*\.md$/.test(f))))
  for (const m of fs.readFileSync(root + 'docs/' + f, 'utf8').matchAll(/<!-- audit:([^ ]+) -->/g))
    anchors.set(m[1], (anchors.get(m[1]) ?? 0) + 1);
const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const skipCoverage = process.argv.includes('--skip-coverage');
let problems = 0, total = 0, covered = 0, withChoices = 0;
const bad = (m) => { problems++; console.log('PROBLEM', m); };
for (const c of chapters) {
  const d = JSON.parse(fs.readFileSync(`${root}src/data/chapter${c}.json`, 'utf8'));
  for (const s of d.sections) for (const q of s.questions) {
    total++;
    const id = `chapter${c}.json#${s.id}:${q.number}`;
    const n = anchors.get(id) ?? 0;
    if (n === 1) covered++; else if (!skipCoverage) bad(`${id} report records=${n}`);
    if (q.choices) {
      withChoices++;
      const cn = q.choices.map(norm);
      if (new Set(cn).size !== cn.length) bad(`${id} duplicate choices`);
      if (q.choices.length < 2) bad(`${id} <2 choices`);
      const hits = q.answers.filter((a) => cn.includes(norm(a)));
      if (!hits.length) bad(`${id} no answer key in choices: ${JSON.stringify(q.answers)}`);
      if (q.multipleAnswers) {
        if (hits.length !== q.answers.length) bad(`${id} checkbox answer missing from choices`);
        if (new Set(q.answers.map(norm)).size !== q.answers.length) bad(`${id} duplicate checkbox answers`);
      } else {
        if (hits.length > 1 && new Set(hits.map(norm)).size > 1) bad(`${id} multiple keys in choices`);
        if (cn.filter((x) => q.answers.map(norm).includes(x)).length > 1) bad(`${id} several choices equal accepted answers`);
      }
      // "True or False" names the response format rather than revealing the key.
      const promptForLeakCheck = cn.length === 2 && cn.includes('true') && cn.includes('false')
        ? q.prompt.replace(/\btrue\s*(?:or|\/)\s*false\b/gi, '') : q.prompt;
      for (const a of q.answers) { const na = norm(a); if (na.length > 3 && (" " + norm(promptForLeakCheck) + " ").includes(" " + na + " ")) bad(`${id} prompt contains answer "${a}"`); }
    }
  }
}
console.log({ chapters: chapters.length, total, covered, withChoices, problems });
process.exit(problems ? 1 : 0);
