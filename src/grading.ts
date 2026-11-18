function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function isCorrect(userInput: string, accepted: string[]): boolean {
  const normalized = normalize(userInput);
  if (!normalized) return false;
  return accepted.some((answer) => normalize(answer) === normalized);
}

/** Checkbox answers are a set of required choices, rather than typed-answer alternatives. */
export function isCorrectMultiple(selected: string[], accepted: string[]): boolean {
  const actual = new Set(selected.map(normalize));
  const expected = new Set(accepted.map(normalize));
  return actual.size > 0 && !actual.has('') && !expected.has('')
    && actual.size === expected.size && [...expected].every((answer) => actual.has(answer));
}

/** Keep the existing string-valued progress record while preserving punctuation in choices. */
export function serializeMultipleAnswers(selected: string[]): string {
  return JSON.stringify(selected);
}

export function deserializeMultipleAnswers(value: string): string[] {
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) && parsed.every((choice) => typeof choice === 'string') ? parsed : [];
  } catch {
    return [];
  }
}

export function formatMultipleAnswers(value: string): string {
  return deserializeMultipleAnswers(value).map((choice) => `• ${choice}`).join('\n');
}
