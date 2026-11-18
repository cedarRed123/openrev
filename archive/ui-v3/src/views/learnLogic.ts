export type LearnGoal = 'cram' | 'master';
export type QuestionType = 'multipleChoice' | 'trueFalse' | 'written' | 'flashcard';

export const MASTERY = 2;

export const normalizeAnswer = (value: string): string =>
  value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[-/]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

// A trailing label such as "(old definition)" or "(Latin cardinal)" only names the card; typing the bare term is enough.
const withoutLabel = (value: string): string => value.replace(/\s+\([^()]*\)$/, '');

export const answerMatches = (given: string, expected: string, strict: boolean): boolean => {
  const prep = (value: string): string => strict ? value.trim().toLowerCase() : normalizeAnswer(value);
  const a = prep(given);
  const b = prep(expected);
  if (a === '') return false;
  return a === b || a === prep(withoutLabel(expected)) || prep(withoutLabel(given)) === b;
};

export const nextLevel = (level: number, correct: boolean): number =>
  correct ? Math.min(MASTERY, level + 1) : 0;

export const goalTarget = (goal: LearnGoal): number => goal === 'cram' ? 1 : MASTERY;

export function exampleBlanks(term: string, examples: string[] = []): string[] {
  const pieces = term.split(/[,;·]/).map((part) => part.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
  const cues = new Set<string>();
  for (const example of examples) {
    for (const piece of pieces) {
      const index = example.toLocaleLowerCase().indexOf(piece.toLocaleLowerCase());
      if (index >= 0) {
        const before = example.slice(0, index);
        const after = example.slice(index + piece.length);
        if ((before + after).replace(/[^\p{L}\p{N}]/gu, '').length >= 3) cues.add(`${before}____${after}`);
      }
    }
  }
  return [...cues];
}

export function exampleBlank(term: string, examples: string[] = []): string | undefined {
  return exampleBlanks(term, examples)[0];
}

/** Keep a resumable queue valid while adding newly-created cards and dropping removed ones. */
export function mergeQueue(ids: string[], saved: string[], completed: string[]): string[] {
  const valid = new Set(ids);
  const done = new Set(completed.filter((id) => valid.has(id)));
  const seen = new Set<string>();
  const queue = saved.filter((id) => valid.has(id) && !done.has(id) && !seen.has(id) && !!seen.add(id));
  for (const id of ids) if (!done.has(id) && !seen.has(id)) { seen.add(id); queue.push(id); }
  return queue;
}

export function progressCounts(ids: string[], levels: Record<string, number>): { fresh: number; learning: number; mastered: number } {
  let fresh = 0; let learning = 0; let mastered = 0;
  for (const id of ids) {
    const level = levels[id] ?? 0;
    if (level >= MASTERY) mastered++;
    else if (level > 0) learning++;
    else fresh++;
  }
  return { fresh, learning, mastered };
}
