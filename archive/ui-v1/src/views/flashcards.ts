/** Flashcard library, Learn mode, and StudyDeck Match/Test/Write modes. */
import type { User } from "firebase/auth";
import { FLASHCARDS, gameDefinition, loadFlashcards, type TermEntry, type TermFilter } from "../book/terms";
import { NUMBER_KINDS } from "../data/foundations";
import { SCHEDULE } from "../data/schedule";
import { escapeHtml } from "../dom";
import { loadFolderState } from "../folders";
import { iconBook, iconChevron, iconRegenerate } from "../icons";
import { chapters } from "../quizzes";
import { isDue, termCardId } from "../scheduler";
import { answerCard, loadTermCards } from "../srsStore";
import { logStudyActivity } from "../studyStore";
import { onRouteEnd, routeSignal } from "../routeScope";
import { migrateWordBank, type WordBankCardStatus, type WordBankCardStatuses } from "../wordBankProgress";

const DECK_FILTER_KEY = 'frev-study-deck-filter';
const DECK_OVERRIDE_KEY = 'frev-study-deck-override';
const DECK_FOLDER_KEY = 'frev-study-deck-folder';
const STARS_KEY = 'frev-learn-stars';
const SCORES_KEY = 'frev-study-scores';

const matchesKind = (t: Pick<TermEntry, 'kind' | 'filters'>, kind: string): boolean =>
  !kind || (kind === 'number' ? NUMBER_KINDS.has(t.kind)
    : kind === 'metals' || kind === 'science-roots' ? !!t.filters?.includes(kind as TermFilter) : t.kind === kind);
const SET_ID = 'wordbank';

export interface StudyDeckFilter { query: string; kind: string; source: string; tests: number[] }
export interface StudyCard { id: string; term: string; definition: string; learnPrompt?: string; kind?: string; language?: TermEntry['language']; examples?: string[]; related?: string[] }
const LEARN_PROMPTS = new Map<string, string>([
  ['mel/o (limb)-\u0000limb', 'Which Greek combining form means a limb?'],
  ['membr/o-\u0000limb', 'Which Latin combining form means a limb?'],
  ['oct/a-\u0000eight', 'Which Greek combining form means eight?'],
  ['oct/o-\u0000eight', 'Which Latin combining form means eight?'],
  ['kak/o-\u0000bad, faulty', 'Which combining form for “bad” has Greek rather than Latin origin?'],
  ['palma\u0000palm of the hand', 'What is the Latin anatomical term for the palm of the hand?'],
  ['pur/o-\u0000pus', 'Which Latin-derived combining form names pus itself, rather than a purulent state or pus formation?'],
  ['purul/o-\u0000pus formation', 'Which combining form specifically refers to the formation of pus?'],
  ['py/o-\u0000pus', 'Which Greek-derived combining form means pus?'],
  ['road\u0000hod/o', 'Which term names the physical route or path itself, rather than the act of traveling?'],
  ['solid\u0000stere/o', 'Which state of matter is rigid and has a definite shape?'],
  ['thymus\u0000thymus gland', 'Which lymphatic-system organ in the chest behind the breastbone is where T lymphocytes grow and multiply?'],
  ['tom/o-\u0000cut, a section', 'Which combining form means “to cut, section, or slice,” as in medical imaging that produces cross-sectional images?'],
  ['trachel-\u0000neck', 'Which Greek-derived root denotes the neck, rather than the Latin-derived counterpart?'],
  ['trepan/o-\u0000borer; drilling a hole in the skull', 'Which combining form means a borer used specifically to make a hole in the skull?'],
  ['vas/o-\u0000vessel', 'Which combining form can mean a vessel, duct, or the vas deferens, rather than specifically a blood vessel?'],
  ['vascul/o-\u0000blood vessel', 'Which combining form refers specifically to a blood vessel, rather than a general vessel or duct?'],
  ['silica\u0000silic/o', 'Which material is silicon dioxide, also known as quartz?'],
  ['silicon\u0000silic/o', 'Which element has atomic number 14 and symbol Si?'],
  ['man/o-\u0000hand', 'Which Latin combining form refers to the hand?'],
  ['mort/o-\u0000Death', 'Which Latin combining form denotes death?'],
  ['Measurable\u0000Specific, Measurable, Attainable, Realistic, Time-bound', 'In the SMART goal-setting framework, which criterion asks whether progress can be quantified?'],
  ['ment/o-\u0000chin', 'Which combining form completes the term ____labial for a relation to the chin and lips?'],
  ['mentum\u0000chin', 'Which Latin noun names the chin, rather than a combining form used in compounds?'],
  ['nat/o-\u0000buttocks', 'Which Latin combining form names the gluteal region?'],
  ['nerv/o-\u0000nerve', 'Which Latin-derived combining form means a nerve, rather than the Greek form or Latin noun?'],
  ['Oculus\u0000eye', 'Which Latin singular noun denotes the organ used for vision?'],
  ['Outside\u0000EXTER/O', 'Which English synonym means exterior or not inside?'],
  ['Ren\u0000kidney', 'What is the Latin anatomical word for kidney?'],
  ['senil/o-\u0000Elderly, old', 'Which Latin-derived combining form denotes elderly or old, rather than the Greek root for an old person?'],
  ['skill\u0000techne', 'Which English sense of τέχνη names learned ability rather than making or craft?'],
  ['smell\u0000OSM/O', 'Which sense of OSM/O denotes the sensory faculty implicated by anosmia?'],
  ['three-dimensional\u0000STERE/O', 'What geometric property describes an object with length, width, and depth?'],
  ['traveling\u0000HOD/O', 'What word names the act of journeying from one place to another, rather than the route or path itself?'],
  ['Turn\u0000TROP/O', 'Which action describes rotating or changing direction, rather than a general alteration?'],
  ['Venter\u0000belly', 'Which Latin noun means belly, as opposed to the other term in the catalog for the abdomen?'],
  ['vola\u0000palm of the hand', 'Which Latin noun, rather than a combining form, names the palm of the hand?'],
  ['Silica\u0000SILIC/O', 'Which material is silicon dioxide, also known as quartz?'],
  ['Solid\u0000STERE/O', 'Which sense of STERE/O describes a rigid material, rather than a property measured in length, width, and depth?'],
].map(([key, prompt]) => [key.toLocaleLowerCase(), prompt] as [string, string]));

function learnPrompt(term: string, meaning: string): string | undefined {
  return LEARN_PROMPTS.get(`${term.toLocaleLowerCase()}\u0000${meaning.toLocaleLowerCase()}`);
}
interface Score { mode: string; score: number; timeMs: number; completedAt: number }
type Page = { render(host: HTMLElement, setId: string): Promise<(() => void) | void> };

/** Save the selection recipe, not a card snapshot: every mode rebuilds from the current word bank. */
export function saveStudyDeck(filter: StudyDeckFilter, folderId?: string): void {
  try {
    localStorage.setItem(DECK_FILTER_KEY, JSON.stringify(filter));
    localStorage.removeItem(DECK_OVERRIDE_KEY);
    if (folderId) localStorage.setItem(DECK_FOLDER_KEY, folderId);
    else localStorage.removeItem(DECK_FOLDER_KEY);
  } catch { /* modes fall back to the full deck */ }
}

/** The class the current deck was built from, so Learn answers count toward it. */
export function studyDeckFolder(): string | undefined {
  return localStorage.getItem(DECK_FOLDER_KEY) ?? undefined;
}

export function loadStudyStars(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(STARS_KEY) ?? '[]')); } catch { return new Set(); }
}

export function saveStudyStars(stars: Set<string>): void {
  try { localStorage.setItem(STARS_KEY, JSON.stringify([...stars])); } catch { /* stars remain usable this visit */ }
}

function loadDeck(): StudyCard[] {
  let override: [string, string][] = [];
  try {
    override = JSON.parse(localStorage.getItem(DECK_OVERRIDE_KEY) ?? '[]');
  } catch { /* use the live deck */ }
  // "Restudy missed" stores [term, shown definition]; map it back to the stored card so answers keep
  // counting toward the card's own id.
  const byShown = new Map(FLASHCARDS.map((t) => [`${t.term}\u0000${gameDefinition(t)}`, t]));
  let entries: Array<Pick<TermEntry, 'term' | 'meaning'> & Partial<Pick<TermEntry, 'kind' | 'language' | 'examples' | 'related'>>> = override.map(([term, shown]) => byShown.get(`${term}\u0000${shown}`) ?? { term, meaning: shown });
  if (!entries.length) {
    let filter: StudyDeckFilter = { query: '', kind: '', source: '', tests: [] };
    try { filter = { ...filter, ...JSON.parse(localStorage.getItem(DECK_FILTER_KEY) ?? '{}') }; } catch { /* all cards */ }
    const q = filter.query.trim().toLowerCase();
    const tests = new Set(Array.isArray(filter.tests) ? filter.tests : []);
    entries = FLASHCARDS.filter((t) => {
      if (!matchesKind(t, filter.kind)) return false;
      if (filter.source && t.source !== filter.source) return false;
      if (filter.kind !== 'number' && tests.size && !t.tests?.some((n) => tests.has(n))) return false;
      return !q || t.term.toLowerCase().includes(q) || t.meaning.toLowerCase().includes(q)
        || (t.forms ?? []).some((f) => f.toLowerCase().includes(q));
    });
  }
  // Keep every distinct word-bank card. Question builders dedupe their own distractors.
  const seen = new Set<string>();
  const cards: StudyCard[] = [];
  for (const { term, meaning: definition, kind, language, examples, related } of entries) {
    const baseId = termCardId(term, definition);
    const numberLabel = kind && NUMBER_KINDS.has(kind) ? kind : undefined;
    const id = numberLabel && seen.has(baseId) ? `${baseId}|${kind}` : baseId;
    if (!term || !definition.trim() || seen.has(id)) continue;
    seen.add(id);
    const shown = kind ? gameDefinition({ term, meaning: definition, kind }) : definition;
    cards.push({ id, term: numberLabel ? `${term} (${numberLabel})` : term, definition: shown, learnPrompt: learnPrompt(term, definition), kind, language, examples, related });
  }
  return cards;
}

function readScores(): Score[] {
  try { return JSON.parse(localStorage.getItem(SCORES_KEY) ?? '[]'); } catch { return []; }
}

function tone(freq: number, ms: number, type: OscillatorType, gain: number): void {
  const ctx = (tone.ctx ??= new AudioContext());
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + ms / 1000);
  osc.connect(g).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + ms / 1000 + 0.05);
}
tone.ctx = undefined as AudioContext | undefined;

export function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function levenshtein(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 0; i < a.length; i++) {
    const row = [i + 1];
    for (let j = 0; j < b.length; j++) row.push(Math.min(row[j]! + 1, prev[j + 1]! + 1, prev[j]! + (a[i] === b[j] ? 0 : 1)));
    prev = row;
  }
  return prev[b.length]!;
}

function fmtDuration(ms: number): string {
  const cs = Math.floor(ms / 10) % 100;
  const sec = Math.floor(ms / 1000) % 60;
  const min = Math.floor(ms / 60000);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

type Child = Node | string | number | null | false;
function el(tag: string, attrs?: Record<string, unknown> | null, children?: Child | Child[]): HTMLElement {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = String(v);
    else if (k === 'text') node.textContent = String(v);
    else if (k === 'style') Object.assign(node.style, v);
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else node.setAttribute(k, String(v));
  }
  for (const c of [children].flat()) if (c != null && c !== false) node.append(c instanceof Node ? c : String(c));
  return node;
}

/** The two globals the vendored StudyDeck pages read (`app` helpers, `db` storage). */
function installGlobals(): void {
  const app = {
    el,
    shuffle,
    pickRandom: <T>(items: T[], n: number) => shuffle(items).slice(0, n),
    fmtDuration,
    levenshtein,
    navigate: (path: string) => { location.hash = path; },
    toast: (message: string) => console.warn(message),
    confetti: () => {},
    sound: {
      success: () => tone(880, 140, 'sine', 0.16),
      error: () => tone(220, 200, 'sawtooth', 0.12),
      win: () => [660, 880, 1320].forEach((f, i) => setTimeout(() => tone(f, 130, 'sine', 0.14), i * 110)),
    },
    // Called by each vendored mode when a card's answer is decided.
    onAnswer: (card: StudyCard, correct: boolean, mode: 'match' | 'test' | 'write', ms?: number) => {
      void answerCard(card.id, correct, { s: mode, f: studyDeckFolder(), k: card.term, ms });
    },
  };
  const db = {
    getSet: async () => ({ title: 'Word bank' }),
    listCards: async () => loadDeck(),
    recordScore: async (_set: string, mode: string, score: number, timeMs: number) => {
      const all = [...readScores(), { mode, score, timeMs, completedAt: Date.now() }].slice(-200);
      try { localStorage.setItem(SCORES_KEY, JSON.stringify(all)); } catch { /* scores are a nicety */ }
    },
    topScores: async (_set: string, mode: string, n: number) =>
      readScores()
        .filter((s) => s.mode === mode)
        .sort((a, b) => (mode === 'match' ? a.timeMs - b.timeMs : b.score - a.score))
        .slice(0, n),
  };
  Object.assign(window, { app, db });
}

interface Result {
  mode: string; time: number | null; score: number | null; scoreMax: number | null; accuracy: number | null;
  isBest: boolean; playAgainHref: string;
  topScores: { timeMs?: number; score?: number }[];
  missed: { prompt: string; correct: string; user?: string }[] | null;
  missedPairs?: [string, string][];
}

function renderResults(root: HTMLElement): void {
  let r: Result | null = null;
  try { r = JSON.parse(sessionStorage.getItem('sd_lastResult') ?? 'null'); } catch { /* handled below */ }
  if (!r) { location.hash = '#/wordbank'; return; }
  const isMatch = r.mode === 'match';
  const isWrite = r.mode === 'spell';
  // Match: time display. Test / Write: score display.
  const modeLabel = isMatch ? 'Match' : isWrite ? 'Write' : 'Test';
  const bigStat = isMatch ? fmtDuration(r.time ?? 0) : `${r.score}/${r.scoreMax}`;
  const subStat = isMatch ? 'Total time' : `${r.accuracy}% accuracy`;
  root.innerHTML = `
    <div class="guide-screen study-results">
      <p class="study-label">${modeLabel} · Word bank</p>
      <div class="study-big">${bigStat}</div>
      <p class="subtitle">${subStat}${r.isBest ? ' · new personal best' : ''}</p>
      ${r.topScores.length ? `<h3>${isMatch ? 'Best times' : 'Top scores'}</h3><ol class="study-scores">${r.topScores
        .map((s) => `<li>${isMatch ? fmtDuration(s.timeMs ?? 0) : `${s.score}%`}</li>`).join('')}</ol>` : ''}
      ${r.missed?.length ? `<h3>You missed (${r.missed.length})</h3>${r.missed.map((m) => `
        <div class="study-missed"><div>${escapeHtml(m.prompt)}</div>
        <b class="ok">✓ ${escapeHtml(m.correct)}</b><span class="bad">✗ ${escapeHtml(m.user || '(no answer)')}</span></div>`).join('')}` : ''}
      <div class="study-actions">
        <a class="btn btn-primary" href="${escapeHtml(r.playAgainHref)}">Play again</a>
        ${(r.missedPairs?.length ?? 0) >= 2 ? `<button class="btn btn-ghost" id="sd-restudy">Restudy missed</button>` : ''}
        <a class="btn btn-ghost" href="#/wordbank">Back to word bank</a>
      </div>
    </div>`;
  if ((r.missedPairs?.length ?? 0) >= 2) {
    const pairs = r.missedPairs!;
    root.querySelector('#sd-restudy')?.addEventListener('click', () => {
      localStorage.setItem(DECK_OVERRIDE_KEY, JSON.stringify(pairs));
      location.hash = '#/play/learn/wordbank';
    });
  }
}

let teardown: (() => void) | undefined;

const VENDORED: Record<string, () => Promise<unknown>> = {
  match: () => import('../vendor/studydeck/match.js'),
  test: () => import('../vendor/studydeck/test.js'),
  spell: () => import('../vendor/studydeck/spell.js'),
};
const PAGE_GLOBAL: Record<string, string> = { match: 'MatchPage', test: 'TestPage', spell: 'SpellPage' };

/** `#/play/learn|match|test|spell/…` and `#/results`. */
export async function renderStudy(root: HTMLElement, hash: string, user: User): Promise<void> {
  const signal = routeSignal();
  teardown?.();
  teardown = undefined;
  if (hash === '#/results') return renderResults(root);
  const mode = hash.split('/')[2];
  if (mode !== 'learn' && !VENDORED[mode!]) { location.hash = '#/wordbank'; return; }

  installGlobals();
  await loadFlashcards();
  root.innerHTML = '';
  const host = el('div', { class: 'guide-screen study-screen' });
  root.appendChild(host);
  const activitySource = mode === 'learn' ? 'learn' : mode === 'match' ? 'match' : mode === 'test' ? 'test' : 'write';
  if (mode === 'learn') {
    const cards = loadDeck();
    if (cards.length < 2) { location.hash = '#/wordbank'; return; }
    const { startLearn } = await import('./learn');
    const stopActivity = trackModeActivity(host, activitySource);
    const stopLearn = await startLearn(host, cards, user.uid);
    teardown = () => { stopActivity(); stopLearn(); };
    onRouteEnd(() => { teardown?.(); teardown = undefined; }, signal);
    return;
  }
  await VENDORED[mode!]!();
  const page = (window as unknown as Record<string, Page>)[PAGE_GLOBAL[mode!]!]!;
  const stopActivity = trackModeActivity(host, activitySource);
  const stop = await page.render(host, SET_ID);
  teardown = () => { stopActivity(); stop?.(); };
  onRouteEnd(() => { teardown?.(); teardown = undefined; }, signal);
}

function trackModeActivity(host: HTMLElement, source: 'learn' | 'match' | 'test' | 'write'): () => void {
  let last = 0;
  const events = ['pointerdown', 'keydown', 'input', 'change'] as const;
  const onActivity = (): void => {
    const now = Date.now();
    if (now - last < 60_000) return;
    last = now;
    logStudyActivity(source);
  };
  for (const event of events) host.addEventListener(event, onActivity, true);
  return () => { for (const event of events) host.removeEventListener(event, onActivity, true); };
}


type Mode = 'browse' | 'cards';

export const LANGUAGE = { G: 'Greek', L: 'Latin', ML: 'Modern Latin' } as const;
const GENDER = { m: 'masculine', f: 'feminine', n: 'neuter' } as const;
const ORDINAL = ['', '1st', '2nd', '3rd', '4th', '5th'];

const MODE_KEY = 'frev-quiz-wordbank-mode';
const TESTS_KEY = 'frev-quiz-wordbank-tests';
const PAGE_SIZE = 100;

/** Fisher-Yates, so shuffling a large deck stays unbiased. */
export async function renderWordBank(
  root: HTMLElement,
  user: User,
  folderId: string | null,
): Promise<void> {
  const signal = routeSignal();
  root.innerHTML = `<div class="guide-screen"><p class="loading">Building the word bank…</p></div>`;

  const [{ folders }] = await Promise.all([
    loadFolderState(user.uid, chapters.map((c) => c.chapter)),
    loadFlashcards(),
  ]);
  const folder = folderId ? folders.find((f) => f.id === folderId) : folders[0];
  // Term cards are global across folders, so they load even without a folder. The old flags must be
  // migrated in before the first read or they would look like never-seen cards.
  const cards = await migrateWordBank(user.uid).then(() => loadTermCards(user.uid));
  const all = FLASHCARDS;
  // Status is derived from the FSRS card, never stored: understood = scheduled 2+ days out and not yet due.
  const statuses: WordBankCardStatuses = {};
  const stars = loadStudyStars();
  for (const [id, card] of Object.entries(cards)) {
    if (card.last_review !== null) statuses[id] = !isDue(card) && card.scheduled_days >= 2 ? 'known' : 'review';
  }

  let mode: Mode = localStorage.getItem(MODE_KEY) === 'cards' ? 'cards' : 'browse';
  // The search launcher hands a term over as the word bank's first filter.
  let query = sessionStorage.getItem('frev-wordbank-search') ?? '';
  sessionStorage.removeItem('frev-wordbank-search');
  let kindFilter = '';
  let sourceFilter = '';
  // Only the Test 1–7 chips persist across refreshes; ignore stale numbers no longer in the schedule.
  let savedTests: unknown = [];
  try { savedTests = JSON.parse(localStorage.getItem(TESTS_KEY) ?? '[]'); } catch { /* start unfiltered */ }
  const testFilter = new Set<number>(
    (Array.isArray(savedTests) ? savedTests : []).filter((n) => SCHEDULE.some((u) => u.test === n)),
  );
  let deck: TermEntry[] = [];
  let cardIndex = 0;
  let flipped = false;
  let isShuffled = false;
  let showKnown = false;
  let page = 1;
  let searchTimer: number | undefined;

  root.innerHTML = `
    <div class="guide-screen">
      <a href="#/" class="back-link">&larr; Home</a>
      <h1>Word bank</h1>
      <p class="subtitle">
        ${all.length} terms — roots, prefixes, suffixes and combining forms from the
        quizzes and the book.
      </p>
      <div class="guide-tabs" role="tablist">
        <button type="button" class="guide-tab" data-mode="browse">Browse</button>
        <button type="button" class="guide-tab" data-mode="cards">Flashcards</button>
      </div>
      <div class="wb-controls">
        <input type="search" id="wb-search" placeholder="Search term or meaning…" aria-label="Search" />
        <select id="wb-kind" aria-label="Filter by kind">
          <option value="">All kinds</option>
          <option value="number">Numbers</option>
          <option value="medical abbreviation">Medical abbreviations</option>
          <option value="metals">Metals</option>
          <option value="science-roots">Elements &amp; physical qualities</option>
          <option value="prefix">Prefixes</option>
          <option value="suffix">Suffixes</option>
          <option value="root">Roots</option>
          <option value="combining form">Combining forms</option>
          <option value="word">Words</option>
        </select>
        <select id="wb-source" aria-label="Filter by source">
          <option value="">Quiz + book</option>
          <option value="quiz">Quiz only</option>
          <option value="reference">Dictionary only</option>
          <option value="book">Book only</option>
        </select>
        <div class="wb-tests" role="group" aria-label="Filter by test">
          ${SCHEDULE.map((u) => `<label class="wb-test-chip"><input type="checkbox" value="${u.test}" /><span>Test ${u.test}</span></label>`).join('')}
        </div>
        <button type="button" class="btn btn-ghost" data-study="learn">Learn</button>
        <button type="button" class="btn btn-ghost" data-study="match">Match</button>
        <button type="button" class="btn btn-ghost" data-study="test">Test</button>
        <button type="button" class="btn btn-ghost" data-study="spell">Write</button>
        <button type="button" id="wb-shuffle" class="btn btn-ghost btn-icon-text" aria-pressed="false">${iconRegenerate}<span>Shuffle</span></button>
        <label class="wb-show-known"><input type="checkbox" id="wb-show-known" /> Show understood</label>
      </div>
      <div class="wb-body"></div>
    </div>
  `;

  const tabs = root.querySelector<HTMLElement>('.guide-tabs')!;
  const body = root.querySelector<HTMLElement>('.wb-body')!;
  const search = root.querySelector<HTMLInputElement>('#wb-search')!;
  search.value = query;
  const kindSel = root.querySelector<HTMLSelectElement>('#wb-kind')!;
  const sourceSel = root.querySelector<HTMLSelectElement>('#wb-source')!;
  const shuffleBtn = root.querySelector<HTMLButtonElement>('#wb-shuffle')!;
  const showKnownBox = root.querySelector<HTMLInputElement>('#wb-show-known')!;

  root.querySelectorAll<HTMLInputElement>('.wb-tests input').forEach((box) => { box.checked = testFilter.has(Number(box.value)); });

  const idOf = (term: TermEntry): string => termCardId(term.term, term.meaning);

  function filtered(): TermEntry[] {
    const q = query.trim().toLowerCase();
    return all.filter((t) => {
      if (!matchesKind(t, kindFilter)) return false;
      if (sourceFilter && t.source !== sourceFilter) return false;
      if (kindFilter !== 'number' && testFilter.size && !t.tests?.some((n) => testFilter.has(n))) return false;
      if (!q) return true;
      if (t.term.toLowerCase().includes(q) || t.meaning.toLowerCase().includes(q)) return true;
      return (t.forms ?? []).some((f) => f.toLowerCase().includes(q));
    });
  }

  function sourceBadge(t: TermEntry): string {
    if (t.source === 'book') {
      return `<span class="wb-badge wb-badge-book" title="Read from the scanned book by OCR — may contain errors">${iconBook} book</span>`;
    }
    if (t.source === 'reference') {
      return `<span class="wb-badge wb-badge-ref" title="From the curated word-element dictionary">dictionary</span>`;
    }
    return `<span class="wb-badge">quiz</span>`;
  }

  /** Language, noun grammar, other-language equivalent and same-root words — the testable extras. */
  function detailsHtml(t: TermEntry, cls: string): string {
    const grammar = [
      t.kind,
      t.language && LANGUAGE[t.language],
      t.declension && `${ORDINAL[t.declension]} declension`,
      t.gender && GENDER[t.gender],
      t.genitive && `gen. ${t.genitive}`,
      t.plural && `pl. ${t.plural}`,
    ].filter(Boolean);
    const rows = [
      `<span class="wb-detail-grammar">${escapeHtml(grammar.join(' · '))}</span>`,
      t.equivalent && `<span><span class="wb-forms-label">equiv.</span> ${escapeHtml(t.equivalent)}</span>`,
      t.related?.length && `<span><span class="wb-forms-label">same root</span> ${escapeHtml(t.related.join(' · '))}</span>`,
    ].filter(Boolean);
    return rows.length ? `<div class="${cls}">${rows.join('')}</div>` : '';
  }

  /** The element's other attested spellings, e.g. SOM / SOMAT / SOMAT/O. */
  function formsHtml(t: TermEntry, cls: string): string {
    if (!t.forms?.length) return '';
    return `<span class="${cls}"><span class="wb-forms-label">also</span> ${escapeHtml(t.forms.join(' · '))}</span>`;
  }

  function renderBrowse(list: TermEntry[]): void {
    if (!list.length) {
      body.innerHTML = `<p class="hint">No terms match that.</p>`;
      return;
    }
    body.innerHTML = `
      <p class="hint">${list.length} of ${all.length} terms</p>
      <ul class="wb-list">
        ${list
          .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
          .map(
            (t) => `
            <li class="wb-item">
              <div class="wb-item-head">
                <span class="wb-term">${escapeHtml(t.term)}</span>
                <span class="wb-kind">${escapeHtml(t.kind)}</span>
                ${sourceBadge(t)}
              </div>
              ${formsHtml(t, 'wb-forms')}
              <div class="wb-meaning">${escapeHtml(t.meaning)}</div>
              ${detailsHtml(t, 'wb-details')}
              ${t.origin ? `<div class="wb-origin">${escapeHtml(t.origin)}</div>` : ''}
              ${t.examples?.length ? `<div class="wb-examples">${escapeHtml(t.examples.join(' · '))}</div>` : ''}
            </li>`,
          )
          .join('')}
      </ul>
      ${list.length > PAGE_SIZE ? `<nav class="wb-pagination" aria-label="Word bank pages"><button type="button" class="btn btn-ghost" data-page="prev"${page === 1 ? ' disabled' : ''}>Previous</button><span>Page ${page} of ${Math.ceil(list.length / PAGE_SIZE)}</span><button type="button" class="btn btn-ghost" data-page="next"${page * PAGE_SIZE >= list.length ? ' disabled' : ''}>Next</button></nav>` : ''}
    `;
  }

  function renderCards(): void {
    if (!deck.length) {
      body.innerHTML = `<p class="hint">No terms match that — widen the filters to build a deck.</p>`;
      return;
    }
    const card = deck[cardIndex]!;
    const status = statuses[idOf(card)];
    const starred = stars.has(idOf(card));
    const numberKindHint = [...NUMBER_KINDS].find((kind) => card.meaning.trim().endsWith(`(${kind})`));
    const frontKind = numberKindHint ?? card.kind;
    body.innerHTML = `
      <div class="wb-card-wrap">
        <div class="wb-card${flipped ? ' is-flipped' : ''}" id="wb-card" tabindex="0" role="button"
             aria-label="Flash card, click or press space to flip">
          <button type="button" class="wb-card-star${starred ? ' is-starred' : ''}" data-card-star aria-label="${starred ? 'Unstar' : 'Star'} flashcard">${starred ? '★' : '☆'}</button>
          <div class="wb-card-face wb-card-front">
            <span class="wb-card-term">${escapeHtml(card.term)}</span>
            ${formsHtml(card, 'wb-card-forms')}
            <span class="wb-card-kind">${escapeHtml(frontKind)}</span>
          </div>
          <div class="wb-card-face wb-card-back">
            <span class="wb-card-meaning">${escapeHtml(card.meaning)}</span>
            ${detailsHtml(card, 'wb-card-details')}
            ${card.origin ? `<span class="wb-card-origin">${escapeHtml(card.origin)}</span>` : ''}
            ${card.examples?.length ? `<span class="wb-card-examples">${escapeHtml(card.examples.join(' · '))}</span>` : ''}
            ${status === 'review' ? '<span class="wb-card-status wb-card-status-review">Needs review</span>' : ''}
          </div>
        </div>
        <div class="wb-card-nav">
          <button type="button" class="btn btn-ghost" data-card="prev" aria-keyshortcuts="ArrowLeft">${iconChevron}<span>Back</span><kbd class="study-key">←</kbd></button>
          <span class="wb-card-count">${cardIndex + 1} / ${deck.length}</span>
          <button type="button" class="btn btn-ghost" data-card="next" aria-keyshortcuts="ArrowRight"><span>Next</span><kbd class="study-key">→</kbd>${iconChevron}</button>
        </div>
        <p class="hint">Space or click flips · arrow keys move · Z: need to review · X: understood</p>
        <div class="wb-card-status-actions" role="group" aria-label="Flashcard confidence">
          <button type="button" class="btn btn-ghost wb-review-btn" data-card-status="review" aria-keyshortcuts="z">&#10007; Need to review <kbd class="study-key">Z</kbd></button>
          <button type="button" class="btn btn-primary wb-known-btn" data-card-status="known" aria-keyshortcuts="x">&#10003; I understand <kbd class="study-key">X</kbd></button>
        </div>
      </div>
    `;
  }

  function render(): void {
    for (const btn of tabs.querySelectorAll<HTMLElement>('[data-mode]')) {
      btn.classList.toggle('is-active', btn.dataset.mode === mode);
    }
    shuffleBtn.hidden = mode !== 'cards';
    shuffleBtn.setAttribute('aria-pressed', String(isShuffled));
    shuffleBtn.querySelector('span')!.textContent = isShuffled ? 'Unshuffle' : 'Shuffle';
    if (mode === 'browse') {
      renderBrowse(filtered());
    } else {
      renderCards();
    }
  }

  function rebuildDeck(randomize = false): void {
    const candidates = filtered().filter((term) => showKnown || statuses[idOf(term)] !== 'known');
    if (randomize) {
      deck = shuffle(candidates);
      cardIndex = 0;
      flipped = false;
      return;
    }
    deck = candidates.sort((a, b) => a.term.localeCompare(b.term, 'en', { sensitivity: 'base' }));
    cardIndex = 0;
    flipped = false;
  }

  function step(delta: number): void {
    if (!deck.length) return;
    cardIndex = (cardIndex + delta + deck.length) % deck.length;
    flipped = false;
    renderCards();
  }

  tabs.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-mode]');
    if (!btn) return;
    mode = btn.dataset.mode as Mode;
    localStorage.setItem(MODE_KEY, mode);
    if (mode === 'cards') rebuildDeck(isShuffled);
    render();
  });

  body.addEventListener('click', (e) => {
    const pageButton = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-page]');
    if (pageButton) {
      page += pageButton.dataset.page === 'next' ? 1 : -1;
      renderBrowse(filtered());
      return;
    }
    const starButton = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-card-star]');
    if (starButton) {
      const card = deck[cardIndex];
      if (!card) return;
      const id = idOf(card);
      if (stars.has(id)) stars.delete(id); else stars.add(id);
      saveStudyStars(stars);
      renderCards();
      return;
    }
    const statusButton = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-card-status]');
    if (statusButton) {
      const card = deck[cardIndex];
      if (!card) return;
      const status = statusButton.dataset.cardStatus as WordBankCardStatus;
      const id = idOf(card);
      statuses[id] = status;
      // No `ms`: the time from flip to button press is not retrieval latency. `k` stays the pre-FSRS card key.
      void answerCard(id, status === 'known', { s: 'cards', f: folder?.id, k: id.slice(2) }).then((next) => {
        if (next) cards[id] = next;
      });
      // Keep deck order and position: a known card leaves the deck (next card slides into its slot), otherwise step forward.
      if (status === 'known' && !showKnown) deck.splice(cardIndex, 1);
      else cardIndex++;
      cardIndex = deck.length ? cardIndex % deck.length : 0;
      flipped = false;
      renderCards();
      return;
    }
    const nav = (e.target as HTMLElement).closest<HTMLElement>('[data-card]');
    if (nav) {
      step(nav.dataset.card === 'next' ? 1 : -1);
      return;
    }
    if ((e.target as HTMLElement).closest('#wb-card')) {
      flipped = !flipped;
      logStudyActivity();
      renderCards();
    }
  });

  document.addEventListener('keydown', onKeydown, { signal });
  function onKeydown(e: KeyboardEvent): void {
    if (!root.isConnected) {
      document.removeEventListener('keydown', onKeydown);
      return;
    }
    if (mode !== 'cards' || !deck.length || e.defaultPrevented || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target as HTMLElement;
    if (target.closest('input, textarea, select') || target.isContentEditable) return;
    const key = e.key.toLowerCase();
    if (key === 'z' || key === 'x') {
      e.preventDefault();
      body.querySelector<HTMLButtonElement>(`[data-card-status="${key === 'z' ? 'review' : 'known'}"]`)?.click();
      return;
    }
    if (target.closest('button, a')) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      flipped = !flipped;
      logStudyActivity();
      renderCards();
    } else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  }

  // Controller (standard mapping): A flip, X need to review, Y I understand, D-pad or bumpers back/next.
  // Clicks the same buttons the keyboard uses, so stats and deck order stay in one place.
  const padButtons: Record<number, string> = { 0: '#wb-card', 2: '[data-card-status="review"]', 3: '[data-card-status="known"]', 4: '[data-card="prev"]', 14: '[data-card="prev"]', 5: '[data-card="next"]', 15: '[data-card="next"]' };
  const padHeld = new Set<string>();
  requestAnimationFrame(function pollPad(): void {
    if (!root.isConnected || signal.aborted) return;
    for (const pad of navigator.getGamepads?.() ?? []) {
      pad?.buttons.forEach((b, i) => {
        const held = `${pad.index}:${i}`;
        if (!b.pressed) { padHeld.delete(held); return; }
        if (padHeld.has(held)) return;
        padHeld.add(held);
        if (mode === 'cards' && deck.length && padButtons[i]) body.querySelector<HTMLElement>(padButtons[i])?.click();
      });
    }
    requestAnimationFrame(pollPad);
  });

  const refilter = (): void => {
    page = 1;
    if (mode === 'cards') rebuildDeck(isShuffled);
    render();
  };
  search.addEventListener('input', () => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      query = search.value;
      refilter();
    }, 150);
  });
  kindSel.addEventListener('change', () => {
    kindFilter = kindSel.value;
    refilter();
  });
  sourceSel.addEventListener('change', () => {
    sourceFilter = sourceSel.value;
    refilter();
  });
  root.querySelector('.wb-tests')!.addEventListener('change', (e) => {
    const box = e.target as HTMLInputElement;
    if (box.checked) testFilter.add(Number(box.value));
    else testFilter.delete(Number(box.value));
    try { localStorage.setItem(TESTS_KEY, JSON.stringify([...testFilter])); } catch { /* not persisted */ }
    refilter();
  });
  root.querySelectorAll<HTMLButtonElement>('[data-study]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const deck = filtered().filter((t) => t.meaning);
      if (deck.length < 6) return alert('Filter to at least 6 terms with meanings first.');
      saveStudyDeck({ query, kind: kindFilter, source: sourceFilter, tests: [...testFilter] }, folder?.id);
      location.hash = `#/play/${btn.dataset.study}/wordbank`;
    }),
  );
  shuffleBtn.addEventListener('click', () => {
    isShuffled = !isShuffled;
    rebuildDeck(isShuffled);
    render();
  });
  showKnownBox.addEventListener('change', () => {
    showKnown = showKnownBox.checked;
    rebuildDeck(isShuffled);
    render();
  });

  if (mode === 'cards') rebuildDeck(isShuffled);
  render();
}
