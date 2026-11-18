// Checks the coverage-gap quizzes (chapter<N>.75): registration, answer keys, leaks, duplicates,
// overlap with existing quizzes, and that History/Terminology lesson links resolve.
import fs from 'fs';
const root = new URL('../', import.meta.url).pathname;
const read = (p) => fs.readFileSync(root + p, 'utf8');
const ids = Array.from({ length: 15 }, (_, i) => `${i + 1}.75`);
let problems = 0;
const bad = (m) => { problems++; console.log('PROBLEM', m); };
const schedule = read('src/data/schedule.ts'), playlist = read('src/playlist.ts'), folders = read('src/folders.ts'), hist = read('src/views/history.ts');
const refresh = read('scripts/refresh-med-book-index.mjs');
const inSched = [...schedule.matchAll(/quizChapters: \[([^\]]*)\]/g)].flatMap((m) => m[1].split(',').map((s) => s.trim()));
const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const toks = (s) => new Set(norm(s).split(' ').filter((w) => w.length > 3));
const jac = (a, b) => { let i = 0; for (const x of a) if (b.has(x)) i++; return i / (a.size + b.size - i || 1); };
// existing corpus
const existing = [];
for (const c of inSched.filter((c) => !ids.includes(c))) {
  const d = JSON.parse(read(`src/data/chapter${c}.json`));
  for (const s of d.sections) for (const q of s.questions) existing.push({ id: `${c}#${s.id}:${q.number}`, t: toks(q.prompt + ' ' + q.answers[0]), p: norm(q.prompt), a: norm(q.answers[0]) });
}
const mine = [];
let nq = 0, nchoice = 0, ntyped = 0;
for (const id of ids) {
  const file = `src/data/chapter${id}.json`;
  if (!fs.existsSync(root + file)) { bad(`${id} missing file`); continue; }
  const d = JSON.parse(read(file));
  if (String(d.chapter) !== id) bad(`${id} chapter field ${d.chapter}`);
  if (!/frev_Chapter_\d+\.pdf/.test(d.sourceFile ?? '')) bad(`${id} sourceFile ${d.sourceFile}`);
  if (inSched.filter((c) => c === id).length !== 1) bad(`${id} scheduled ${inSched.filter((c) => c === id).length}x`);
  if (!new RegExp(`\\b${id.replace('.', '\\.')}:\\s*\\d+`).test(playlist)) bad(`${id} not in playlist importance`);
  if (!folders.includes(id)) bad(`${id} not in folders studyChapters`);
  if (!refresh.includes(`'${id}'`) && Number(id) >= 4) bad(`${id} not in refresh-med-book-index chunk map`);
  const seenSec = new Set();
  for (const s of d.sections) {
    if (seenSec.has(s.id)) bad(`${id} duplicate section id ${s.id}`); seenSec.add(s.id);
    const nums = s.questions.map((q) => q.number);
    if (new Set(nums).size !== nums.length) bad(`${id}#${s.id} duplicate question numbers`);
    for (const q of s.questions) {
      const qid = `${id}#${s.id}:${q.number}`; nq++;
      if (!q.prompt?.trim() || !q.answers?.length || !q.explanation?.trim()) bad(`${qid} empty field`);
      if (!/(Source:|\d+_\d+|\.pdf)/i.test(q.explanation)) bad(`${qid} explanation lacks source reference`);
      if (/\b(previous question|the passage above|the above|following (table|figure))\b/i.test(q.prompt) && !q.image) bad(`${qid} possibly not self-contained`);
      if (q.choices) {
        nchoice++;
        const cn = q.choices.map(norm);
        if (new Set(cn).size !== cn.length) bad(`${qid} duplicate choices`);
        const tf = cn.length === 2 && cn.includes('true') && cn.includes('false');
        if (!tf && (q.choices.length < 3 || q.choices.length > 5)) bad(`${qid} ${q.choices.length} choices`);
        const keyHits = q.choices.filter((c) => q.answers.map(norm).includes(norm(c)));
        if (keyHits.length !== 1) bad(`${qid} ${keyHits.length} option(s) match the answer key`);
        const k = keyHits[0] ?? '';
        if (!tf && k && q.choices.length >= 4) { const others = q.choices.filter((c) => c !== k).map((c) => c.length); if (k.length > 2.2 * Math.max(...others) && k.length > 30) bad(`${qid} key is much longer than distractors`); }
      } else ntyped++;
      for (const a of q.answers) { const na = norm(a); if (na.length > 3 && !/^(true|false)$/.test(na) && (' ' + norm(q.prompt) + ' ').includes(' ' + na + ' ')) bad(`${qid} prompt contains answer "${a}"`); }
      if (q.choices) { const pn = ' ' + norm(q.prompt) + ' '; for (const c of q.choices) { /* distractor leak of key via stem is covered above */ } }
      mine.push({ id: qid, t: toks(q.prompt + ' ' + q.answers[0]), p: norm(q.prompt), a: norm(q.answers[0]) });
    }
  }
}
// duplicate coverage
let near = 0;
const hits = [];
for (const m of mine) {
  for (const e of existing) {
    if (m.p === e.p || (jac(m.t, e.t) >= 0.7 && m.a === e.a)) { near++; hits.push(`${m.id} ~ ${e.id}`); }
  }
}
for (let i = 0; i < mine.length; i++) for (let j = i + 1; j < mine.length; j++) {
  if (mine[i].p === mine[j].p) { near++; hits.push(`${mine[i].id} == ${mine[j].id}`); }
}
if (near) for (const h of hits.slice(0, 40)) bad(`duplicate/overlap ${h}`);
// lesson links to new quizzes resolve
const linkRe = /q\((\d+\.75),\s*'([^']+)',\s*'([^']*)'\)/g;
const termSrc = JSON.stringify(JSON.parse(read('src/data/terminology.json')));
const links = [...hist.matchAll(linkRe)].map((m) => [m[1], m[2], m[3]]);
for (const m of termSrc.matchAll(/\[(\d+\.75),"([^"]+)","([^"]*)"\]/g)) links.push([m[1], m[2], m[3]]);
for (const [c, sec, ranges] of links) {
  const d = JSON.parse(read(`src/data/chapter${c}.json`));
  const s = d.sections.find((x) => x.id === sec);
  if (!s) { bad(`lesson link ${c}/${sec} section missing`); continue; }
  for (const part of ranges.split(',')) { const [a, b] = part.split('-').map(Number); const hi = b ?? a; if (!(a >= 1 && hi <= s.questions.length)) bad(`lesson link ${c}/${sec} range ${part} out of ${s.questions.length}`); }
}
console.log({ quizzes: ids.length, questions: nq, choice: nchoice, typed: ntyped, lessonLinks: links.length, overlapHits: near, problems });
process.exit(problems ? 1 : 0);
