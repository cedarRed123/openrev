import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true } });
try {
  const { COUNTING_REFERENCE, NUMBER_KINDS, numberKind } = await vite.ssrLoadModule('/src/data/foundations.ts');
  const cards = JSON.parse(await readFile(new URL('../src/data/flashcards.json', import.meta.url), 'utf8'));
  // Flashcards and their games are Med Terms only: no card may come from a course unit (chapter 100+).
  const courseCard = cards.find(({ chapter }) => chapter >= 100);
  if (courseCard) throw new Error('Course unit ' + courseCard.chapter + ' produced the flashcard "' + courseCard.term + '"; course units must never feed flashcards.');
  const forms = COUNTING_REFERENCE.map(([, form]) => form).join('|');
  const expected = 'I|V|X|L|C|D|M|IV|IX|XL|XC|CD|CM|HEN/O|MON/O|DY/O|TRI/O|TETR/A|PENT/A|HEX/A|HEPT/A|OKT/A, OCT/A|ENNE/A|DEC/A|HENDEC/A|DODEC/A|HECAT/O, HECT/O|CHILI/O, KIL/O|MYRI/O|PROT/O|DEUTER/O|TRIT/O|TETART/O|BIS|TRIS, TER|TETRAKIS, QUATER|UN/I|DU/O|TRI|QUADR/I|QUINQU/E|SEX/A|SEPT/I|OCT/O|NOV/I|DEC/A|CENT/O|MILL/I|PRIM/I|SECUND/I|TERTI/A|QUART/A|QUINT/A|SEXT/I|SEPTIM/A|OCTAV/A|NON/A|DECIM/O';
  if (forms !== expected) throw new Error('Counting flashcards do not match the required 58 forms.');
  if (numberKind('Roman subtraction') !== 'Roman numeral' || NUMBER_KINDS.has('Roman subtraction')) {
    throw new Error('Subtractive Roman forms must display as Roman numerals.');
  }
  // Every counting form is a card of its own system's kind, with the counting table's meaning.
  const missingNumbers = COUNTING_REFERENCE.filter(([system, form, meaning]) =>
    !cards.some((c) => c.term === form && c.meaning === meaning && c.kind === numberKind(system)));
  if (missingNumbers.length) throw new Error('Counting forms missing from the flashcards: ' + missingNumbers.map(([, form]) => form).join(', '));
  // All 52 rows of the course prescription table (chapter 0.2), 46 of them with their Latin expansion.
  const ABBREVIATIONS = ['p.o.', 'SL', 'PR', 'PV', 'ID', 'IM', 'IV', 'SC', 'ad', 'ad lib.', 'alt.h.', 'ā', 'a.c.', 'a.m.', 'aq.', 'aur.',
    'a.d.', 'a.s.', 'a.u.', 'bis', 'b.i.d.', 'c̄', 'c.c.', 'd', 'd/c', 'Dx', 'et', 'h.', 'h.s.', 'noc.', 'NPO', 'o.d.', 'o.s.', 'o.u.', 'o.m.',
    'o.n.', 'p', 'per', 'p.c.', 'p.m.', 'p.r.n.', 'q', 'q.d.', 'q.h.', 'q.i.d.', 'Rx', 's̄', 'ss', 'S or Sig.', 'stat.', 't.i.d.', 'ut dict.'];
  // Case matters: the SOAP-note list's P (pulse, plan) and D/C are not the prescription table's p and d/c.
  const abbreviations = ABBREVIATIONS.map((abbr) => cards.find((c) => c.kind === 'medical abbreviation' && c.term === abbr));
  const missingAbbr = ABBREVIATIONS.filter((_, i) => !abbreviations[i]);
  if (missingAbbr.length) throw new Error('Prescription abbreviations missing from the flashcards: ' + missingAbbr.join(', '));
  const latinCount = abbreviations.filter(({ meaning }) => meaning.includes(' — ')).length;
  const pv = abbreviations[ABBREVIATIONS.indexOf('PV')];
  const cc = abbreviations[ABBREVIATIONS.indexOf('c.c.')];
  if (ABBREVIATIONS.length !== 52 || latinCount !== 46 || pv.meaning !== 'Per vaginam — Through the vagina' || cc.meaning !== 'Cum cibo — With food') {
    throw new Error('Prescription abbreviation cards must include all 52 answer-key entries, with 46 Latin expansions including PV and C.C.');
  }
  const metals = cards.filter((c) => c.filters?.includes('metals'));
  const science = cards.filter((c) => c.filters?.includes('science-roots'));
  const scienceForms = new Set(science.map(({ term }) => term.toLowerCase().replace(/-$/, '')));
  if (new Set(metals.map(({ term }) => term)).size !== 6 || metals.find(({ term }) => term === 'ferr/o-')?.meaning !== 'iron'
    || !['pyr/o', 'hygr/o', 'therm/o', '-therm', 'psychr/o', 'xer/o'].every((form) => scienceForms.has(form))
    || !['fire, fever', 'moisture, wet, humidity', 'heat, temperature', 'cold', 'dry'].every((meaning) => science.some((term) => term.meaning === meaning))) {
    throw new Error('Chapter 5 metals and scientific-root filters are missing required textbook forms or meanings.');
  }
  // The games show gameDefinition(), never the stored meaning: it must not contain the answer.
  const { FLASHCARDS, gameDefinition } = await vite.ssrLoadModule('/src/book/terms.ts');
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const leaks = FLASHCARDS.filter((c) => {
    if (c.kind !== 'word' && c.kind !== 'medical abbreviation') return false;
    const shown = gameDefinition(c);
    if (c.kind === 'medical abbreviation' && c.meaning.includes(' — ') && shown.includes(c.meaning.split(' — ')[0])) return true;
    return c.term.trim().length > 2 && new RegExp(`(?<!\\p{L})${esc(c.term.trim())}(?!\\p{L})`, 'iu').test(shown) && shown !== c.meaning;
  });
  const abbrShown = gameDefinition(pv);
  if (leaks.length || abbrShown !== 'Through the vagina') {
    throw new Error('Game definitions give the answer away: ' + leaks.map((c) => `${c.term} → ${gameDefinition(c)}`).join('; ') + ` (PV shows "${abbrShown}")`);
  }
  console.log('Word-bank categories: 58 number forms, 52 prescription abbreviations (46 with Latin), 6 metals, Chapter 5 scientific roots, and leak-free game definitions verified.');
} finally {
  await vite.close();
}
