/**
 * The backdrop, "word joinery" (concept B in docs/redesign/BACKDROP.md).
 *
 * Behind the opaque interface floats a field of word-part tiles. The parts of one medical term drift
 * near each other; at uneven moments they pull together, knob into socket, and a tick pops on the
 * finished word. Some words then turn over like a flashcard to show their meaning, turn back, come
 * apart again, and eventually fade so a different word can be dealt somewhere else.
 *
 * One canvas on <body>, under #app, never taking input. Three settings (localStorage `frev-backdrop`):
 * 'on' animates, 'reduced' draws one still frame of finished words, 'off' removes the canvas. It also
 * holds still when the system or the app's motion setting asks for reduced motion, and sleeps while the
 * tab is hidden. Tiles are painted once to small off-screen canvases and then only moved, and the loop
 * runs at 30 frames a second; the average cost per frame is published on `canvas.dataset.frameMs`.
 */
export type BackdropMode = 'on' | 'reduced' | 'off';
const KEY = 'frev-backdrop';

/** Whole, standard terms split at their real joints, with a plain meaning. Nothing here is invented. */
const WORDS: [parts: string[], meaning: string][] = [
  [['peri', 'card', 'itis'], 'inflammation around the heart'],
  [['hypo', 'derm', 'ic'], 'under the skin'],
  [['gastr', 'ectomy'], 'removal of the stomach'],
  [['neur', 'algia'], 'nerve pain'],
  [['hepat', 'itis'], 'inflammation of the liver'],
  [['brady', 'cardia'], 'slow heart rate'],
  [['tachy', 'cardia'], 'fast heart rate'],
  [['arthr', 'itis'], 'inflammation of a joint'],
  [['dermat', 'ology'], 'study of the skin'],
  [['hemat', 'oma'], 'a collection of blood'],
  [['hyper', 'glyc', 'emia'], 'high blood sugar'],
  [['rhin', 'itis'], 'inflammation of the nose'],
  [['nephr', 'ectomy'], 'removal of a kidney'],
  [['intra', 'ven', 'ous'], 'within a vein'],
  [['sub', 'lingu', 'al'], 'under the tongue'],
  [['poly', 'ur', 'ia'], 'passing a lot of urine'],
  [['dys', 'pnea'], 'difficult breathing'],
  [['my', 'algia'], 'muscle pain'],
  [['cephal', 'algia'], 'headache'],
  [['oto', 'scope'], 'instrument for looking in the ear'],
  [['leuko', 'cyt', 'osis'], 'raised white cell count'],
  [['endo', 'card', 'itis'], 'inflammation inside the heart'],
];

type Slot = 'start' | 'mid' | 'end';
type Paint = { face: string; edge: string; ink: string };
const PALETTE: Record<'light' | 'dark', Record<Slot | 'card', Paint> & { tick: string; tickInk: string }> = {
  dark: {
    start: { face: '#2a5636', edge: '#122b1a', ink: '#d6f2b4' },
    mid: { face: '#17583f', edge: '#0a2e20', ink: '#c2f2d9' },
    end: { face: '#1b4a50', edge: '#0c282c', ink: '#c3ecf0' },
    card: { face: '#e6f0d4', edge: '#93a973', ink: '#1d3312' },
    tick: '#2edb7d', tickInk: '#02150b',
  },
  light: {
    start: { face: '#c3e6a8', edge: '#8fbb72', ink: '#1f3d10' },
    mid: { face: '#a2dcbb', edge: '#6cb08b', ink: '#0d3a25' },
    end: { face: '#abdbe0', edge: '#74adb3', ink: '#0f3a40' },
    card: { face: '#ffffff', edge: '#a9c9b6', ink: '#16473a' },
    tick: '#0c7d4d', tickInk: '#ffffff',
  },
};

const H = 38; // tile height at full size, in CSS pixels
const EDGE = 5; // thickness of the bottom edge
const KNOB = 7; // radius of the joining knob
const FPS_GAP = 1000 / 30;

/** Each word moves through these in order, then starts again as a different word. */
type Phase = 'loose' | 'join' | 'held' | 'turn' | 'meaning' | 'unturn' | 'part' | 'leave';
interface Tile { text: string; slot: Slot; w: number; home: number; ox: number; oy: number; rot: number; fx: number; fy: number; fr: number; sprite?: HTMLCanvasElement }
interface Word {
  tiles: Tile[]; meaning: string; card?: HTMLCanvasElement; width: number; span: number;
  x: number; y: number; vx: number; vy: number; depth: number;
  phase: Phase; t: number; len: number; fade: number; flips: boolean; bob: number;
}

let stop: (() => void) | null = null;

export function getBackdropMode(): BackdropMode {
  try {
    const raw = localStorage.getItem(KEY);
    return raw === 'off' || raw === 'reduced' ? raw : 'on';
  } catch { return 'on'; }
}
/** Set the mode, or pass nothing to restart with the current one (after a motion setting changed). */
export function setBackdropMode(mode?: BackdropMode): void {
  if (mode) try { localStorage.setItem(KEY, mode); } catch { /* storage unavailable: applies for this page only */ }
  stop?.();
  stop = null;
  initBackdrop();
}
// The two-state form older callers use.
export const backdropEnabled = (): boolean => getBackdropMode() !== 'off';
export const setBackdrop = (on?: boolean): void => setBackdropMode(on === undefined ? undefined : on ? 'on' : 'off');

const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const easeInOut = (p: number): number => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
/** Runs a little past the target and settles back: the "click" when parts seat. */
const easeBack = (p: number): number => 1 + 2.4 * (p - 1) ** 3 + 1.4 * (p - 1) ** 2;

export function initBackdrop(): void {
  const mode = getBackdropMode();
  if (stop || mode === 'off') return;
  const canvas = document.createElement('canvas');
  canvas.className = 'backdrop';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d')!;
  const system = matchMedia('(prefers-reduced-motion: reduce)');
  const still = (): boolean => mode === 'reduced' || system.matches || document.documentElement.dataset.motion === 'reduced';
  const measure = document.createElement('canvas').getContext('2d')!;
  let width = 0;
  let height = 0;
  let ratio = 1;
  let frame = 0;
  let last = 0;
  let theme = '';
  let words: Word[] = [];
  let cost = 0;
  let costFrames = 0;
  const pointer = { x: -9999, y: -9999 };

  /** The outline of one tile: a rounded slab, a knob on the right unless it ends the word, a socket on the left unless it starts it. */
  function tilePath(c: CanvasRenderingContext2D, w: number, slot: Slot, y: number): void {
    const r = 9;
    c.beginPath();
    c.moveTo(r, y);
    c.lineTo(w - r, y);
    c.quadraticCurveTo(w, y, w, y + r);
    if (slot !== 'end') { c.lineTo(w, y + H / 2 - KNOB); c.arc(w, y + H / 2, KNOB, -Math.PI / 2, Math.PI / 2); }
    c.lineTo(w, y + H - r);
    c.quadraticCurveTo(w, y + H, w - r, y + H);
    c.lineTo(r, y + H);
    c.quadraticCurveTo(0, y + H, 0, y + H - r);
    if (slot !== 'start') { c.lineTo(0, y + H / 2 + KNOB); c.arc(0, y + H / 2, KNOB, Math.PI / 2, -Math.PI / 2, true); }
    c.lineTo(0, y + r);
    c.quadraticCurveTo(0, y, r, y);
    c.closePath();
  }

  /** Paint a tile (or, with `meaning`, the back of the finished word) once, at the size its depth needs. */
  function sprite(w: number, slot: Slot, text: string, scale: number, paint: Paint, meaning = false): HTMLCanvasElement {
    const s = document.createElement('canvas');
    const k = ratio * scale;
    s.width = Math.ceil((w + KNOB + 2) * k);
    s.height = Math.ceil((H + EDGE + 2) * k);
    const c = s.getContext('2d')!;
    c.scale(k, k);
    c.translate(1, 1);
    tilePath(c, w, slot, EDGE); c.fillStyle = paint.edge; c.fill();
    tilePath(c, w, slot, 0); c.fillStyle = paint.face; c.fill();
    c.lineWidth = 1.5; c.strokeStyle = paint.edge; c.stroke();
    c.fillStyle = paint.ink;
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.font = meaning ? "italic 500 15px 'Literata', Georgia, serif" : "800 17px 'Archivo', system-ui, sans-serif";
    c.fillText(text, w / 2 + (slot === 'start' || meaning ? 0 : -KNOB / 2 + 2), H / 2 + 1);
    return s;
  }

  function deal(x = rand(0, width), y = rand(0, height)): Word {
    const used = new Set(words.map((w) => w.meaning));
    const free = WORDS.filter(([, meaning]) => !used.has(meaning));
    const [parts, meaning] = (free.length ? free : WORDS)[Math.floor(Math.random() * (free.length || WORDS.length))]!;
    measure.font = "800 17px 'Archivo', system-ui, sans-serif";
    let home = 0;
    const tiles = parts.map((text, i): Tile => {
      const w = Math.ceil(measure.measureText(text).width) + 30;
      const tile: Tile = { text, w, home, slot: i === 0 ? 'start' : i === parts.length - 1 ? 'end' : 'mid', ox: 0, oy: 0, rot: 0, fx: 0, fy: 0, fr: 0 };
      home += w;
      return tile;
    });
    measure.font = "italic 500 15px 'Literata', Georgia, serif";
    const width0 = Math.max(home, Math.ceil(measure.measureText(meaning).width) + 28);
    const depth = [0.58, 0.78, 1][Math.floor(Math.random() * 3)]!;
    const word: Word = {
      tiles, meaning, width: width0, span: home, x, y, depth,
      vx: rand(-9, 9) * depth, vy: rand(-6, 6) * depth,
      phase: 'loose', t: 0, len: rand(2, 12), fade: 0, flips: Math.random() < 0.55, bob: rand(0, 6),
    };
    scatter(word);
    for (const tile of word.tiles) { tile.ox = tile.fx; tile.oy = tile.fy; tile.rot = tile.fr; }
    return word;
  }

  /** Choose where each part floats while the word is apart: spread around the word's centre, slightly turned. */
  function scatter(word: Word): void {
    const n = word.tiles.length;
    word.tiles.forEach((tile, i) => {
      tile.fx = (i - (n - 1) / 2) * rand(70, 120) + rand(-18, 18);
      tile.fy = rand(-46, 46);
      tile.fr = rand(-0.32, 0.32);
    });
  }

  function next(word: Word, phase: Phase, len: number): void { word.phase = phase; word.t = 0; word.len = len; }

  function step(dt: number): void {
    for (const word of words) {
      word.t += dt;
      word.bob += dt;
      word.fade = Math.min(1, word.fade + dt * 0.8);
      // Drift, with a gentle push away from the pointer.
      const dx = word.x - pointer.x;
      const dy = word.y - pointer.y;
      const near = Math.hypot(dx, dy);
      if (near < 170 && near > 1) { word.x += (dx / near) * (170 - near) * dt * 0.9; word.y += (dy / near) * (170 - near) * dt * 0.9; }
      word.x += word.vx * dt;
      word.y += word.vy * dt;
      const pad = 200;
      if (word.x < -pad) word.x = width + pad; else if (word.x > width + pad) word.x = -pad;
      if (word.y < -pad) word.y = height + pad; else if (word.y > height + pad) word.y = -pad;

      const p = Math.min(1, word.t / word.len);
      const done = p >= 1;
      if (word.phase === 'loose' && done) {
        for (const tile of word.tiles) { tile.fx = tile.ox; tile.fy = tile.oy; tile.fr = tile.rot; }
        next(word, 'join', rand(0.9, 1.5));
      } else if (word.phase === 'join') {
        const e = easeBack(p);
        for (const tile of word.tiles) {
          tile.ox = tile.fx + (tile.home - word.span / 2 - tile.fx) * e;
          tile.oy = tile.fy * (1 - e);
          tile.rot = tile.fr * (1 - e);
        }
        if (done) next(word, 'held', rand(2.5, 7));
      } else if (word.phase === 'held' && done) {
        if (word.flips) next(word, 'turn', 0.32); else { scatter(word); next(word, 'part', rand(0.8, 1.3)); }
      } else if (word.phase === 'turn' && done) next(word, 'meaning', rand(3, 6));
      else if (word.phase === 'meaning' && done) next(word, 'unturn', 0.32);
      else if (word.phase === 'unturn' && done) { word.flips = false; next(word, 'held', rand(1.5, 4)); }
      else if (word.phase === 'part') {
        const e = easeInOut(p);
        for (const tile of word.tiles) {
          tile.ox = tile.home - word.span / 2 + (tile.fx - (tile.home - word.span / 2)) * e;
          tile.oy = tile.fy * e;
          tile.rot = tile.fr * e;
        }
        if (done) next(word, 'leave', rand(3, 9));
      } else if (word.phase === 'leave') {
        if (p > 0.75) word.fade = Math.max(0, 1 - (p - 0.75) * 4);
        if (done) Object.assign(word, deal());
      }
    }
  }

  function draw(): void {
    const now = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    if (now !== theme) { theme = now; for (const word of words) { word.card = undefined; for (const tile of word.tiles) tile.sprite = undefined; } }
    const paint = PALETTE[theme as 'light' | 'dark'];
    ctx.clearRect(0, 0, width, height);
    for (const word of words) {
      const s = word.depth;
      ctx.globalAlpha = word.fade * (0.3 + 0.7 * (s - 0.58) / 0.42);
      const y = word.y + Math.sin(word.bob * 0.7) * 5 * s;
      // How far the word has turned over: 1 shows the tiles, -1 the meaning, 0 is edge-on.
      let turn = 1;
      if (word.phase === 'turn') turn = 1 - 2 * easeInOut(Math.min(1, word.t / word.len));
      else if (word.phase === 'meaning') turn = -1;
      else if (word.phase === 'unturn') turn = -1 + 2 * easeInOut(Math.min(1, word.t / word.len));
      if (turn < 0) {
        word.card ??= sprite(word.width, 'start', word.meaning, s, paint.card, true);
        ctx.setTransform(ratio, 0, 0, ratio * -turn, word.x * ratio, y * ratio);
        ctx.drawImage(word.card, (-word.width / 2) * s, (-H / 2) * s, word.card.width / ratio, word.card.height / ratio);
        continue;
      }
      // Right to left, so each knob is painted over the socket of the tile after it.
      for (let i = word.tiles.length - 1; i >= 0; i--) {
        const tile = word.tiles[i]!;
        tile.sprite ??= sprite(tile.w, tile.slot, tile.text, s, paint[tile.slot]);
        const cos = Math.cos(tile.rot) * ratio;
        const sin = Math.sin(tile.rot) * ratio;
        ctx.setTransform(cos, sin, -sin * turn, cos * turn, (word.x + tile.ox * s) * ratio, (y + tile.oy * s) * ratio);
        ctx.drawImage(tile.sprite, 0, (-H / 2) * s, tile.sprite.width / ratio, tile.sprite.height / ratio);
      }
      // The tick pops once the parts have seated and stays while the word is whole.
      const whole = word.phase === 'held' || word.phase === 'turn' || word.phase === 'unturn';
      if (whole && turn > 0) {
        const pop = word.phase === 'held' ? Math.min(1, word.t / 0.35) : 1;
        const size = 11 * s * easeBack(pop) * turn;
        ctx.setTransform(ratio, 0, 0, ratio, (word.x + (word.span / 2) * s) * ratio, (y - (H / 2) * s) * ratio);
        ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.fillStyle = paint.tick; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-size * 0.45, 0); ctx.lineTo(-size * 0.1, size * 0.38); ctx.lineTo(size * 0.5, -size * 0.36);
        ctx.lineWidth = Math.max(1.5, size * 0.24); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = paint.tickInk; ctx.stroke();
      }
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.globalAlpha = 1;
  }

  const resize = (): void => {
    ratio = Math.min(devicePixelRatio || 1, 2);
    width = innerWidth;
    height = innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    const want = Math.min(16, Math.round((width * height) / 95000) + 4);
    while (words.length < want) words.push(deal());
    words.length = want;
    words.sort((a, b) => a.depth - b.depth); // far words first, near words on top
    for (const word of words) { word.card = undefined; for (const tile of word.tiles) tile.sprite = undefined; }
    if (still()) drawStill();
  };

  /** The frame for reduced motion: every word whole, nothing moving. */
  function drawStill(): void {
    for (const word of words) {
      word.fade = 1; word.phase = 'held'; word.t = 1; word.len = 1;
      for (const tile of word.tiles) { tile.ox = tile.home - word.span / 2; tile.oy = 0; tile.rot = 0; }
    }
    draw();
  }

  const tick = (time: number): void => {
    frame = requestAnimationFrame(tick);
    if (time - last < FPS_GAP - 2) return;
    const dt = Math.min(0.1, (time - last) / 1000);
    last = time;
    const began = performance.now();
    step(dt);
    draw();
    cost += performance.now() - began;
    if (++costFrames === 60) { canvas.dataset.frameMs = (cost / 60).toFixed(2); cost = 0; costFrames = 0; }
  };
  const run = (): void => {
    cancelAnimationFrame(frame);
    if (still()) { drawStill(); return; }
    if (document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  const off = new AbortController();
  addEventListener('resize', resize, { signal: off.signal });
  addEventListener('pointermove', (event) => { pointer.x = event.clientX; pointer.y = event.clientY; }, { signal: off.signal, passive: true });
  document.addEventListener('visibilitychange', run, { signal: off.signal });
  system.addEventListener('change', run, { signal: off.signal });
  // Tiles painted before the web fonts arrive would keep the fallback face: repaint once they are in.
  void document.fonts.ready.then(() => { if (!off.signal.aborted) { words = []; resize(); if (still()) drawStill(); } });
  resize();
  run();
  stop = () => { off.abort(); cancelAnimationFrame(frame); canvas.remove(); };
}
