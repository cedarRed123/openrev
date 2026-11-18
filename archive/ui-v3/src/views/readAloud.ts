import { iconBack15, iconChevron, iconForward15, iconPause, iconPlay, iconScrollAlong, iconVolume } from '../icons.ts';

/**
 * Reads texts aloud with the browser's own voices (on a Mac, the system voices) from a player bar
 * docked above the phone dock (an opaque slab; styles in readAloud.css, loaded by history.ts because
 * this file is also run by node in scripts/check-scheduler.mjs, which cannot import CSS). The Web Speech API has no clock and no seek, so the playhead is a
 * character offset into the text: a seek restarts speech at the word under that offset, and so does a
 * speed or volume change, because a running utterance keeps the values it started with.
 */

/**
 * One entry of the player's list; `group` is the heading it is filed under (a book chapter). With
 * Scroll along on, `follow` is handed each paragraph (an index into what `load` returned) as speech
 * reaches it, and null when Scroll along is turned off. `jump` is set the first time for a track, when
 * the page may move to wherever that track is shown.
 */
export type Track = {
  group: string;
  title: string;
  load: () => Promise<string[]>;
  follow?: (paragraph: number | null, jump: boolean) => void;
};

// ponytail: one nominal speed for every voice, so the times are estimates. It sets the scale of the
// time labels and of the 15 s jumps only; measure each voice if the labels ever have to be exact.
const CPS = 16;
const SKIP = 15 * CPS;
/** Wait after a cancel before speaking again. Chrome leaves an utterance stuck in its queue when
 *  cancel and speak alternate without a pause, so a burst of seeks collapses into one start. */
const SETTLE_MS = 80;
const RATE_KEY = 'readAloud:rate';
const VOLUME_KEY = 'readAloud:volume';
const MIN_KEY = 'readAloud:minimized';
const FOLLOW_KEY = 'readAloud:follow';
/** Where listening stopped: the reading and the playhead, kept to the whole second. */
const PROGRESS_KEY = 'readAloud:progress';

type Sentence = { text: string; start: number; para: number };
type Progress = { track: string; pos: number };

let tracks: Track[] = [];
let track = 0;
let sentences: Sentence[] = [];
let total = 0;
let pos = 0;
let playing = false;
let scrubbing = false;
let rate = 1;
let volume = 1;
/** Bumped on every restart, so events from an utterance that was cancelled are ignored. */
let run = 0;
let loads = 0;
// Between speech events the playhead is advanced from the last known position at the measured speed.
let anchorPos = 0;
let anchorAt = 0;
let liveCps = CPS;
let sentenceEnd = 0;
/** Held here because Chrome can garbage-collect a speaking utterance and then never fires `end`. */
let current: SpeechSynthesisUtterance | null = null;
let bar: HTMLElement | null = null;
let timer = 0;
let startTimer = 0;
let follow = false;
/** The paragraph last handed to `follow`, and its track, so the page moves once per paragraph. */
let shown = -1;
let shownTrack = -1;
let saved = '';

/** One utterance per sentence: short enough to restart cheaply and to resync the playhead often. */
function toSentences(paragraphs: string[]): Sentence[] {
  const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });
  const out: Sentence[] = [];
  let start = 0;
  paragraphs.forEach((paragraph, para) => {
    for (const { segment } of segmenter.segment(paragraph)) {
      const text = segment.trim();
      if (!text) continue;
      out.push({ text, start, para });
      start += text.length;
    }
  });
  return out;
}

/** The sentence holding `offset` and the start of the word there, so speech never begins mid-word. */
function locate(list: Sentence[], offset: number): { index: number; local: number } {
  const index = Math.max(0, list.findLastIndex((sentence) => sentence.start <= offset));
  const { text, start } = list[index];
  return { index, local: text.lastIndexOf(' ', Math.min(offset - start, text.length - 1)) + 1 };
}

const clock = (chars: number): string => {
  const seconds = Math.floor(chars / CPS);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
};

const stored = (key: string, fallback: number): number => {
  try {
    const value = Number(localStorage.getItem(key) ?? NaN);
    return Number.isFinite(value) ? value : fallback;
  } catch {
    return fallback;
  }
};

const store = (key: string, value: number | string): void => {
  try { localStorage.setItem(key, String(value)); } catch { /* private mode: the setting lasts for this page */ }
};

const trackKey = (item: Track): string => item.group + ' / ' + item.title;

function progress(): Progress | null {
  try {
    const value = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? 'null') as Progress | null;
    return typeof value?.track === 'string' && Number.isFinite(value.pos) ? value : null;
  } catch {
    return null;
  }
}

/** Saves the place, at most once a second while playing. A track still loading keeps the old place. */
function remember(): void {
  if (!total) return;
  const value = JSON.stringify({ track: trackKey(tracks[track]), pos: Math.floor(pos / CPS) * CPS });
  if (value === saved) return;
  saved = value;
  store(PROGRESS_KEY, value);
}

/** Hands the paragraph under the playhead to the track's page while playing (or when `now`). */
function followAlong(now = false): void {
  if (!follow || !total || !(playing || now)) return;
  const { para } = sentences[locate(sentences, pos).index];
  if (para === shown && track === shownTrack) return;
  tracks[track].follow?.(para, track !== shownTrack);
  shown = para;
  shownTrack = track;
}

/** A downloaded Premium or Enhanced English voice when there is one, else the browser's own choice. */
function pickVoice(): SpeechSynthesisVoice | null {
  const english = speechSynthesis.getVoices().filter((voice) => voice.lang.startsWith('en'));
  return english.find((voice) => voice.name.includes('Premium')) ??
    english.find((voice) => voice.name.includes('Enhanced')) ?? null;
}

/** Moves the playhead to `offset` and, when playing, speaks on from there after `settle` ms. */
function speakFrom(offset: number, settle = SETTLE_MS): void {
  const id = ++run;
  clearTimeout(startTimer);
  speechSynthesis.cancel();
  pos = Math.min(Math.max(offset, 0), total);
  // While a track is still loading (no text yet) `playing` holds what the listener asked for.
  if (total && pos >= total) playing = false;
  if (!playing || !total) return paint();

  const { index, local } = locate(sentences, pos);
  const sentence = sentences[index];
  const base = sentence.start + local;
  const text = sentence.text.slice(local);
  const anchor = (at: number): void => { anchorPos = at; anchorAt = performance.now(); };
  let startedAt = performance.now();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-US';
  utterance.voice = pickVoice();
  utterance.rate = rate;
  utterance.volume = volume;
  utterance.onstart = () => {
    if (id !== run) return;
    startedAt = performance.now();
    anchor(base);
  };
  utterance.onboundary = (event) => { if (id === run) anchor(base + event.charIndex); };
  utterance.onend = () => {
    if (id !== run) return;
    // Voices that fire no word boundaries still get a playhead that keeps pace.
    const seconds = (performance.now() - startedAt) / 1000;
    if (seconds > 1) liveCps = text.length / seconds;
    // Nothing is speaking now, so the next sentence (or the next track) needs no settling pause.
    if (sentenceEnd >= total && track + 1 < tracks.length) play(track + 1, true);
    else speakFrom(sentenceEnd, 0);
  };
  // Blocked by the browser, or cancelled by another part of the app: show it as paused.
  utterance.onerror = () => {
    if (id !== run) return;
    playing = false;
    paint();
  };

  sentenceEnd = sentence.start + sentence.text.length;
  anchor(base);
  current = utterance;
  startTimer = window.setTimeout(() => speechSynthesis.speak(current!), settle);
  paint();
}

/**
 * Loads a track at its start (or at the saved place when it is the track listened to last), and
 * plays it when `autoplay` (or the listener meanwhile) says so.
 */
function play(index: number, autoplay: boolean): void {
  const load = ++loads;
  track = index;
  sentences = [];
  total = 0;
  playing = autoplay;
  liveCps = CPS * rate;
  speakFrom(0);
  bar!.querySelector<HTMLSelectElement>('[name="track"]')!.value = String(index);
  void tracks[index].load().then((paragraphs) => {
    if (load !== loads || !bar) return;
    sentences = toSentences(paragraphs);
    const last = sentences.at(-1);
    total = last ? last.start + last.text.length : 0;
    bar.querySelector<HTMLInputElement>('[name="seek"]')!.max = String(total);
    const resume = progress();
    speakFrom(resume?.track === trackKey(tracks[index]) && resume.pos < total ? resume.pos : 0);
  });
}

function paint(): void {
  if (!bar) return;
  const part = <T extends HTMLElement>(selector: string): T => bar!.querySelector<T>(selector)!;
  const seek = part<HTMLInputElement>('[name="seek"]');
  if (!scrubbing) seek.value = String(pos);
  part('[data-now]').textContent = clock(scrubbing ? Number(seek.value) : pos);
  part('[data-total]').textContent = clock(total);
  part('[data-rate]').textContent = part<HTMLInputElement>('[name="rate"]').value + '×';
  for (const input of bar.querySelectorAll<HTMLInputElement>('input[type="range"]')) {
    const span = Number(input.max) - Number(input.min);
    input.style.setProperty('--fill', (span ? ((Number(input.value) - Number(input.min)) / span) * 100 : 0) + '%');
  }
  bar.classList.toggle('is-playing', playing);
  part('[data-act="toggle"]').setAttribute('aria-label', playing ? 'Pause' : 'Play');
  part('[data-act="follow"]').setAttribute('aria-pressed', String(follow));
  part('[data-act="min"]').setAttribute('aria-label', bar.classList.contains('is-min') ? 'Expand player' : 'Minimize player');
}

function tick(): void {
  if (!document.querySelector('.app')) return close(); // signed out: the app shell is gone
  if (playing && !scrubbing) {
    pos = Math.min(sentenceEnd, anchorPos + ((performance.now() - anchorAt) / 1000) * liveCps);
  }
  remember();
  followAlong();
  paint();
}

function close(): void {
  run++;
  loads++;
  playing = false;
  clearTimeout(startTimer);
  speechSynthesis.cancel();
  clearInterval(timer);
  window.removeEventListener('hashchange', closeOffReadings);
  window.removeEventListener('pagehide', close);
  bar?.remove();
  bar = null;
  document.body.classList.remove('has-reader');
  tracks = [];
}

/** The bar outlives the route render, so it has to leave with the readings pages itself. */
function closeOffReadings(): void {
  if (!location.hash.startsWith('#/history')) close();
}

function mount(): HTMLElement {
  rate = stored(RATE_KEY, 1);
  volume = stored(VOLUME_KEY, 1);
  follow = stored(FOLLOW_KEY, 0) === 1;
  const el = document.createElement('div');
  el.className = 'ra-bar panel panel--sign';
  el.classList.toggle('is-min', stored(MIN_KEY, 0) === 1);
  el.setAttribute('role', 'region');
  el.setAttribute('aria-label', 'Reading player');
  el.innerHTML =
    '<label class="ra-title"><span class="ra-label">Listening</span><select name="track" class="picker"></select></label>' +
    '<div class="ra-main"><div class="ra-buttons">' +
    '<button type="button" class="button button--icon" data-act="back" aria-label="Back 15 seconds">' + iconBack15 + '</button>' +
    '<button type="button" class="button button--icon button--signal ra-toggle" data-act="toggle">' + iconPlay + iconPause + '</button>' +
    '<button type="button" class="button button--icon" data-act="forward" aria-label="Forward 15 seconds">' + iconForward15 + '</button>' +
    '</div><div class="ra-time"><span data-now></span>' +
    '<input type="range" name="seek" min="0" max="0" step="1" value="0" aria-label="Position" />' +
    '<span data-total></span></div></div>' +
    '<div class="ra-side">' +
    '<label class="ra-knob"><span data-rate></span>' +
    '<input type="range" name="rate" min="0.5" max="3" step="0.25" value="' + rate + '" aria-label="Speed" /></label>' +
    '<label class="ra-knob">' + iconVolume +
    '<input type="range" name="volume" min="0" max="1" step="0.05" value="' + volume + '" aria-label="Volume" /></label>' +
    '<button type="button" class="button button--icon ra-follow" data-act="follow" aria-label="Scroll along" title="Scroll along">' +
    iconScrollAlong + '</button>' +
    '<button type="button" class="button button--icon ra-min" data-act="min">' + iconChevron + '</button>' +
    '</div>';

  el.addEventListener('click', (event) => {
    const act = (event.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'back') speakFrom(pos - SKIP);
    else if (act === 'forward') speakFrom(pos + SKIP);
    else if (act === 'min') store(MIN_KEY, Number(el.classList.toggle('is-min')));
    else if (act === 'follow') {
      follow = !follow;
      store(FOLLOW_KEY, Number(follow));
      shown = shownTrack = -1;
      // Turned on: show where the reading is now, even paused. Turned off: clear the highlight.
      if (follow) followAlong(true);
      else tracks[track]?.follow?.(null, false);
    } else if (act === 'toggle') {
      playing = !playing;
      speakFrom(playing && pos >= total ? 0 : pos);
    }
    paint();
  });
  // `input` fires while a slider is dragged and `change` when it is let go: restart speech once.
  el.addEventListener('input', (event) => {
    if ((event.target as HTMLInputElement).name === 'seek') scrubbing = true;
    paint();
  });
  el.addEventListener('change', (event) => {
    const { name, value } = event.target as HTMLInputElement | HTMLSelectElement;
    if (name === 'track') return play(Number(value), true);
    if (name === 'seek') {
      scrubbing = false;
      return speakFrom(Number(value));
    }
    if (name === 'rate') {
      rate = Number(value);
      liveCps = CPS * rate;
      store(RATE_KEY, rate);
    } else {
      volume = Number(value);
      store(VOLUME_KEY, volume);
    }
    speakFrom(pos);
  });

  window.addEventListener('hashchange', closeOffReadings);
  window.addEventListener('pagehide', close); // some browsers keep speaking across a reload
  timer = window.setInterval(tick, 200);
  document.body.append(el);
  document.body.classList.add('has-reader'); // lets the page leave room beneath its last line
  return el;
}

/**
 * Shows the player for `list`, cued at `index`, and starts it when `autoplay`. A page that only
 * re-renders (no autoplay) leaves a reading that is under way alone.
 */
export function openReader(list: Track[], index: number, autoplay: boolean): void {
  const fresh = !bar;
  bar ??= mount();
  tracks = list;
  shown = -1; // the page was re-rendered: Scroll along shows the paragraph again
  // A new visit picks up the reading listened to last, where it stopped.
  const resume = fresh && !autoplay ? progress() : null;
  const last = resume ? list.findIndex((item) => trackKey(item) === resume.track) : -1;
  if (last >= 0) index = last;
  const select = bar.querySelector<HTMLSelectElement>('[name="track"]')!;
  select.replaceChildren();
  list.forEach((item, at) => {
    if ((select.lastElementChild as HTMLOptGroupElement | null)?.label !== item.group) {
      const group = document.createElement('optgroup');
      group.label = item.group;
      select.append(group);
    }
    select.lastElementChild!.append(new Option(item.title, String(at)));
  });
  if (fresh || autoplay || (!playing && pos === 0)) play(index, autoplay);
  else select.value = String(track);
}

export function _readAloudSelfCheck(): void {
  const assert = (ok: boolean, message: string): void => { if (!ok) throw new Error('readAloud: ' + message); };
  const list = toSentences(['First one here. Second one.', '  ', 'Third.']);
  assert(list.map((sentence) => sentence.text).join('|') === 'First one here.|Second one.|Third.', 'sentence split');
  assert(list.map((sentence) => sentence.start).join() === '0,15,26', 'sentence offsets are cumulative');
  assert(list.map((sentence) => sentence.para).join() === '0,0,2', 'sentences keep their paragraph index');
  assert(locate(list, 0).local === 0 && locate(list, 0).index === 0, 'start of text');
  assert(locate(list, 8).local === 6, 'mid-word snaps back to the word start');
  assert(locate(list, 15).index === 1 && locate(list, 15).local === 0, 'sentence boundary');
  assert(locate(list, 31).index === 2 && locate(list, 31).local === 0, 'last character');
  assert(clock(0) === '0:00' && clock(75 * CPS) === '1:15', 'clock');
}
