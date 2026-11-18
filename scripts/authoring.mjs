import fs from 'node:fs';

// Shared authoring harness for course quiz files that are written by hand
// rather than extracted from the medical-terminology book. Each question is
// one line:  prompt | accepted answer(s) separated by ~ | explanation

export const section = (id, title, instructions, source, text, sources) => ({
  id,
  title,
  instructions,
  ...(sources?.length ? { sources } : {}),
  questions: text
    .trim()
    .split('\n')
    .map((line, i) => {
      const [prompt, answer, explanation] = line.split('|');
      if (!prompt || !answer || !explanation) throw new Error(`Invalid question: ${line}`);
      return {
        number: i + 1,
        prompt,
        answers: answer.split('~'),
        explanation: `${explanation} Source: ${source}.`,
      };
    }),
});

/** Collects units so a build script can declare them in reading order. */
export function unitCollector() {
  const units = [];
  const unit = (chapter, label, sourceFile, title, sections) =>
    units.push({ chapter, label, sourceFile, title, sections });
  return { units, unit };
}

/**
 * `import.meta.glob` casts chapter JSON straight to ChapterQuiz without
 * checking it, so a malformed file compiles fine and fails at runtime. These
 * assertions are the only thing between an authoring slip and a broken quiz.
 */
export function validate(units) {
  const problems = [];
  const seenChapters = new Set();

  for (const u of units) {
    if (seenChapters.has(u.chapter)) problems.push(`duplicate chapter number ${u.chapter}`);
    seenChapters.add(u.chapter);
    if (!u.sections.length) problems.push(`${u.label} has no sections`);

    const seenSections = new Set();
    for (const s of u.sections) {
      if (seenSections.has(s.id)) problems.push(`${u.label}: duplicate section id "${s.id}"`);
      seenSections.add(s.id);
      if (!s.questions.length) problems.push(`${u.label}/${s.id} has no questions`);

      // Progress is stored in Firestore under `${sectionId}__${number}`, so a
      // collision would silently merge two questions' saved answers.
      const seenKeys = new Set();
      for (const q of s.questions) {
        const key = `${s.id}__${q.number}`;
        if (seenKeys.has(key)) problems.push(`${u.label}: duplicate question key ${key}`);
        seenKeys.add(key);
        if (!q.answers.length || q.answers.some((a) => !a.trim()))
          problems.push(`${u.label}/${key}: empty answer`);
        if (!q.prompt.trim()) problems.push(`${u.label}/${key}: empty prompt`);
        if (!q.explanation.trim()) problems.push(`${u.label}/${key}: empty explanation`);
      }
    }
  }

  // A source document that does not exist would render as a dead link, and
  // nothing else in the build would catch it.
  for (const u of units) {
    for (const s of u.sections) {
      for (const doc of s.sources ?? []) {
        if (!fs.existsSync(`public/${doc.file}`)) {
          problems.push(`${u.label}/${s.id}: missing source file public/${doc.file}`);
        }
      }
    }
  }

  // Every other course's chapters must keep their own numbers.
  const ownFiles = new Set(units.map((u) => `chapter${u.chapter}.json`));
  for (const file of fs.readdirSync('src/data').filter((f) => /^chapter.*\.json$/.test(f))) {
    if (ownFiles.has(file)) continue;
    const c = JSON.parse(fs.readFileSync(`src/data/${file}`, 'utf8'));
    if (seenChapters.has(c.chapter)) {
      problems.push(`chapter number ${c.chapter} already used by ${file} (${c.title})`);
    }
  }

  if (problems.length) {
    console.error('Validation failed:\n' + problems.map((p) => `  - ${p}`).join('\n'));
    process.exit(1);
  }
}

export function writeUnits(units) {
  validate(units);
  let total = 0;
  for (const u of units) {
    total += u.sections.reduce((n, s) => n + s.questions.length, 0);
    fs.writeFileSync(`src/data/chapter${u.chapter}.json`, JSON.stringify(u, null, 2) + '\n');
  }
  console.log(
    JSON.stringify(
      {
        units: units.length,
        questions: total,
        perUnit: units.map(
          (u) => `${u.label}: ${u.sections.reduce((n, s) => n + s.questions.length, 0)}`,
        ),
      },
      null,
      2,
    ),
  );
}
