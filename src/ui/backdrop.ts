/**
 * The backdrop, "word joinery" (interface v3; see docs/redesign/BACKDROP.md and UI-V3.md).
 *
 * The course teaches that medical words are built from parts, so the field behind the opaque interface
 * holds word parts as sign slats: a prefix with a pointed end, a root with a notch and a point, a suffix
 * with a notch. The parts of one term hang loose and slightly turned. At uneven moments one set pulls
 * together, the points seat in the notches with a small overshoot, and an amber lamp lights beside the
 * finished word. Often a tag then slides out underneath with the plain meaning; later the word comes
 * apart again, and after a couple of rounds it fades and a different term is dealt somewhere else.
 * Mocked in Figma first (file "FREV backdrop: word joinery"); this file is written from that mock.
 *
 * One canvas on <body>, under #app, never taking input. Three settings (localStorage `frev-backdrop`):
 * 'on' animates, 'reduced' draws one still frame, 'off' removes the canvas. It also holds still when the
 * system or the app's motion setting asks for reduced motion, and sleeps while the tab is hidden.
 * Every slat and meaning tag is painted once to its own small canvas; a frame is only a handful of
 * image draws. The loop runs at 30 frames a second and publishes its average cost per frame on
 * `canvas.dataset.frameMs`.
 */
export type BackdropMode = 'on' | 'reduced' | 'off';
import { readStored, writeStored } from './draft';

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

// Slat faces by position in the word (first, middle, last), as in the Figma mock.
const PALETTE = {
  // Day: slats a shade or two off the sage field, so the backdrop is felt more than read while studying.
  light: { face: ['#d2e3d8', '#c8dccf', '#d9e8de'], edge: '#b3ccbd', ink: '#55806a', lamp: '#e0a21f', tag: '#c3d8cb', tagInk: '#3f6a55' },
  dark: { face: ['#123524', '#0d2a1c', '#163d2a'], edge: '#04100a', ink: '#86cfa8', lamp: '#e0a21f', tag: '#0c1a13', tagInk: '#86cfa8' },
};
const FPS_GAP = 1000 / 30;
const SPRING = 90; // pull toward the target
const DAMP = 11; // under critical (19), so a joining slat overshoots a little and settles

interface Part {
  text: string; kind: 0 | 1 | 2; w: number; home: number; // home: x when joined
  looseX: number; looseY: number; looseRot: number; phase: number;
  k: number; v: number; wait: number; sprite: HTMLCanvasElement;
}
type Stage = 'loose' | 'joining' | 'joined' | 'meaning' | 'closing' | 'splitting';
interface Word {
  parts: Part[]; meaning: string; tag: HTMLCanvasElement; tagW: number;
  x: number; y: number; vy: number; h: number; alpha: number; wide: number;
  stage: Stage; timer: number; target: 0 | 1; m: number; lamp: number; rounds: number; fade: number; leaving: boolean;
}

let stop: (() => void) | null = null;

export function getBackdropMode(): BackdropMode {
  const raw = readStored(KEY);
  return raw === 'off' || raw === 'reduced' ? raw : 'on';
}
/** Set the mode, or pass nothing to restart with the current one (after a motion setting changed). */
export function setBackdropMode(mode?: BackdropMode): void {
  if (mode) writeStored(KEY, mode);
  stop?.();
  stop = null;
  initBackdrop();
}
// The two-state form older callers use.
export const backdropEnabled = (): boolean => getBackdropMode() !== 'off';
export const setBackdrop = (on?: boolean): void => setBackdropMode(on === undefined ? undefined : on ? 'on' : 'off');

const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;
const clamp01 = (n: number): number => Math.max(0, Math.min(1, n));
const DISPLAY = `'Barlow Condensed', 'Arial Narrow', sans-serif`;
const BODY = `'Barlow', system-ui, sans-serif`;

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
  let width = 0;
  let height = 0;
  let ratio = 1;
  let frame = 0;
  let last = 0;
  let clock = 0;
  let theme: 'light' | 'dark' = 'light';
  let words: Word[] = [];
  let cost = 0;
  let costFrames = 0;
  let quiet = 0; // seconds until another word may start an event, so they come one at a time

  const measure = (text: string, font: string): number => { ctx.font = font; return ctx.measureText(text).width; };

  /** Paint one slat (thick lower edge, face, label) to its own canvas. */
  function paintPart(part: Part, h: number): void {
    const p = PALETTE[theme];
    const d = h * 0.34;
    const c = part.sprite;
    c.width = Math.ceil((part.w + d + 2) * ratio);
    c.height = Math.ceil((h * 1.12 + 2) * ratio);
    const g = c.getContext('2d')!;
    g.setTransform(ratio, 0, 0, ratio, ratio, ratio);
    const outline = (dy: number): void => {
      const w = part.w;
      g.beginPath();
      g.moveTo(0, dy); g.lineTo(w, dy);
      if (part.kind === 2) g.lineTo(w, dy + h); else { g.lineTo(w + d, dy + h / 2); g.lineTo(w, dy + h); }
      g.lineTo(0, dy + h);
      if (part.kind !== 0) g.lineTo(d, dy + h / 2);
      g.closePath();
    };
    g.fillStyle = p.edge; outline(h * 0.12); g.fill();
    g.fillStyle = p.face[part.kind]!; outline(0); g.fill();
    g.fillStyle = p.ink;
    g.font = `700 ${Math.round(h * 0.62)}px ${DISPLAY}`;
    g.textBaseline = 'middle';
    g.fillText(part.text, h * 0.42 + (part.kind ? d : 0), h / 2 + 1);
  }

  /** Paint the meaning tag that slides out under a joined word. */
  function paintTag(word: Word): void {
    const p = PALETTE[theme];
    const th = word.h * 0.78;
    const c = word.tag;
    c.width = Math.ceil(word.tagW * ratio);
    c.height = Math.ceil(th * ratio);
    const g = c.getContext('2d')!;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.fillStyle = p.tag;
    g.beginPath(); g.roundRect(0, 0, word.tagW, th, 3); g.fill();
    g.fillStyle = p.tagInk;
    g.font = `500 ${Math.round(word.h * 0.42)}px ${BODY}`;
    g.textBaseline = 'middle';
    g.fillText(word.meaning, word.h * 0.35, th / 2 + 0.5);
  }

  const repaint = (word: Word): void => { word.parts.forEach((part) => paintPart(part, word.h)); paintTag(word); };

  /** A new word somewhere on the field. Wide screens favour the page margins, where it is in clear view. */
  function deal(y = rand(0, height)): Word {
    const [texts, meaning] = pick(WORDS);
    const depth = pick([0, 1, 1, 2] as const);
    const h = [22, 30, 40][depth]!;
    const d = h * 0.34;
    const font = `700 ${Math.round(h * 0.62)}px ${DISPLAY}`;
    let home = 0;
    let drift = 0;
    const parts = texts.map((raw, i): Part => {
      const text = raw.toUpperCase();
      const kind = i === 0 ? 0 : i === texts.length - 1 ? 2 : 1;
      const w = measure(text, font) + h * 0.84 + (kind ? d : 0);
      const part: Part = {
        text, kind, w, home,
        looseX: drift, looseY: [0, 0.5, -0.3][i % 3]! * h + rand(-4, 4), looseRot: ([7, -5, 4][i % 3]! + rand(-2, 2)) * Math.PI / 180,
        phase: rand(0, 6.28), k: 0, v: 0, wait: 0, sprite: document.createElement('canvas'),
      };
      home += w;
      drift += h * rand(0.7, 1.1);
      return part;
    });
    const wide = home + drift;
    // Page column is 73.75rem (--page in ui.css) and the root size grows on wide windows.
    const margin = (width - 73.75 * parseFloat(getComputedStyle(document.documentElement).fontSize)) / 2;
    const side = margin > wide * 0.6 && Math.random() < 0.65;
    const x = side
      ? (Math.random() < 0.5 ? rand(8, Math.max(10, margin - wide - 8)) : rand(Math.min(width - wide - 10, width - margin + 8), width - wide - 8))
      : rand(-20, width - wide + 20);
    const word: Word = {
      parts, meaning, tag: document.createElement('canvas'), tagW: measure(meaning, `500 ${Math.round(h * 0.42)}px ${BODY}`) + h * 0.7,
      x, y, vy: -[3, 5, 8][depth]!, h, alpha: [0.55, 0.8, 1][depth]!, wide,
      stage: 'loose', timer: rand(2, 10), target: 0, m: 0, lamp: 0, rounds: 0, fade: 0, leaving: false,
    };
    repaint(word);
    return word;
  }

  /** Send every slat toward joined (1) or loose (0), one after another. */
  function send(word: Word, target: 0 | 1): void {
    word.target = target;
    word.parts.forEach((part, i) => { part.wait = (target ? i : word.parts.length - 1 - i) * 0.14; });
  }

  function step(dt: number): void {
    clock += dt;
    quiet -= dt;
    words.forEach((word, index) => {
      word.y += word.vy * dt;
      word.fade = clamp01(word.fade + (word.leaving ? -dt : dt) * 1.2);
      if (word.y < -word.h * 3 || (word.leaving && word.fade === 0)) { words[index] = deal(word.leaving ? undefined : height + word.h); return; }
      let settled = true;
      for (const part of word.parts) {
        if (part.wait > 0) { part.wait -= dt; settled = false; continue; }
        part.v += ((word.target - part.k) * SPRING - part.v * DAMP) * dt;
        part.k += part.v * dt;
        if (Math.abs(word.target - part.k) > 0.004 || Math.abs(part.v) > 0.02) settled = false;
      }
      const joined = word.stage === 'joined' || word.stage === 'meaning' || word.stage === 'closing';
      word.lamp = clamp01(word.lamp + (joined ? dt : -dt) * 5);
      word.m = clamp01(word.m + (word.stage === 'meaning' ? dt : -dt) * 2.4);
      word.timer -= dt;
      switch (word.stage) {
        case 'loose':
          if (word.timer > 0 || quiet > 0) break;
          if (word.rounds >= 2) { word.leaving = true; break; }
          send(word, 1); word.stage = 'joining'; quiet = rand(1.5, 4);
          break;
        case 'joining':
          if (settled) { word.stage = 'joined'; word.timer = 1.1; }
          break;
        case 'joined':
          if (word.timer > 0) break;
          if (Math.random() < 0.7) { word.stage = 'meaning'; word.timer = rand(4, 7); }
          else { word.stage = 'closing'; word.timer = rand(2, 5); }
          break;
        case 'meaning':
          if (word.timer <= 0) { word.stage = 'closing'; word.timer = rand(2, 5); }
          break;
        case 'closing':
          if (word.timer <= 0 && word.m === 0) { send(word, 0); word.stage = 'splitting'; }
          break;
        case 'splitting':
          if (settled) { word.stage = 'loose'; word.rounds++; word.timer = rand(5, 14); }
          break;
      }
    });
  }

  function draw(): void {
    const p = PALETTE[theme];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const word of words) {
      const { h } = word;
      ctx.globalAlpha = word.alpha * word.fade;
      for (const part of word.parts) {
        const loose = 1 - part.k; // goes a little below 0 on the overshoot, which presses the slat home
        const sway = Math.sin(clock * 0.5 + part.phase);
        const x = word.x + part.home + (part.looseX + sway * 3) * loose;
        const y = word.y + (part.looseY + Math.cos(clock * 0.4 + part.phase) * 3) * loose;
        const rot = (part.looseRot + sway * 0.03) * loose;
        const cx = x + part.w / 2;
        const cy = y + h / 2;
        const cos = Math.cos(rot) * ratio;
        const sin = Math.sin(rot) * ratio;
        ctx.setTransform(cos, sin, -sin, cos, cx * ratio, cy * ratio);
        ctx.drawImage(part.sprite, -part.w / 2 - 1, -h / 2 - 1, part.sprite.width / ratio, part.sprite.height / ratio);
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const end = word.parts[word.parts.length - 1]!;
      if (word.lamp > 0) {
        ctx.fillStyle = p.lamp;
        ctx.beginPath();
        ctx.arc(word.x + end.home + end.w + h * 0.43, word.y + h / 2, h * 0.13 * word.lamp, 0, Math.PI * 2);
        ctx.fill();
      }
      if (word.m > 0) {
        // The tag slides out from under the word: clipped at the word's lower edge.
        const th = h * 0.78;
        const top = word.y + h * 1.12;
        ctx.save();
        ctx.beginPath(); ctx.rect(word.x, top, word.tagW + h, th + h * 0.2); ctx.clip();
        ctx.drawImage(word.tag, word.x + h * 0.2, top + h * 0.1 - th * (1 - word.m) * 1.2, word.tagW, th);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  function resize(): void {
    ratio = Math.min(devicePixelRatio || 1, 2);
    width = innerWidth;
    height = innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const count = Math.max(4, Math.min(12, Math.round((width * height) / 130_000)));
    // Start with a mix (loose, joined, joined with meaning) so a still frame shows the whole idea.
    words = Array.from({ length: count }, (_, i) => {
      const word = deal();
      word.fade = 1;
      if (i % 3) {
        word.target = 1; word.lamp = 1;
        word.parts.forEach((part) => { part.k = 1; });
        word.stage = i % 3 === 1 ? 'meaning' : 'closing';
        word.m = i % 3 === 1 ? 1 : 0;
        word.timer = rand(2, 8);
      }
      return word;
    });
    draw();
  }

  function tick(now: number): void {
    frame = requestAnimationFrame(tick);
    if (now - last < FPS_GAP) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const began = performance.now();
    const current = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    if (current !== theme) { theme = current; words.forEach(repaint); }
    step(dt);
    draw();
    cost += performance.now() - began;
    if (++costFrames === 60) { canvas.dataset.frameMs = (cost / 60).toFixed(2); cost = 0; costFrames = 0; }
  }

  /** Start or stop the loop to match the tab's visibility and the motion settings. */
  function run(): void {
    cancelAnimationFrame(frame);
    theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    words.forEach(repaint);
    if (document.hidden) return;
    if (still()) { draw(); return; }
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  const off = new AbortController();
  addEventListener('resize', resize, { signal: off.signal });
  document.addEventListener('visibilitychange', run, { signal: off.signal });
  system.addEventListener('change', run, { signal: off.signal });
  // A still frame must follow the theme too, since no loop is running to notice the change.
  const themeWatch = new MutationObserver(() => { if (still()) run(); });
  themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  resize();
  run();
  // Slats are measured with the fallback face until the display face loads: deal again once it has.
  void document.fonts?.ready.then(() => { resize(); if (still()) draw(); });
  stop = () => { off.abort(); themeWatch.disconnect(); cancelAnimationFrame(frame); canvas.remove(); };
}
