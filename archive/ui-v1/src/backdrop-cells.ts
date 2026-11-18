/**
 * The living backdrop: a canvas of soft green cells behind the app. They drift, bump off one another,
 * shy away from the pointer, and every so often one divides in two. It is something for the eye to
 * rest on in the margins; the opaque interface always sits on top of it.
 *
 * Mounted once on <body> (outside #app, so route renders never touch it). It sleeps while the tab is
 * hidden, draws a single still frame under prefers-reduced-motion, and is removed entirely when the
 * learner turns it off (localStorage `frev-backdrop` = 'off', see setBackdrop).
 */
const KEY = 'frev-backdrop';
const MAX_CELLS = 46;

interface Cell { x: number; y: number; vx: number; vy: number; r: number; grow: number; hue: number; split: number; wobble: number }

let stop: (() => void) | null = null;

export function backdropEnabled(): boolean {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
}

/** Turn the backdrop on or off; with no argument, restart it so it re-reads the motion preference. */
export function setBackdrop(on?: boolean): void {
  if (on !== undefined) try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage unavailable: applies for this page only */ }
  stop?.();
  stop = null;
  initBackdrop();
}

export function initBackdrop(): void {
  if (stop || !backdropEnabled()) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'backdrop';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d')!;
  const system = matchMedia('(prefers-reduced-motion: reduce)');
  const still = { get matches() { return system.matches || document.documentElement.dataset.motion === 'reduced'; } };
  let width = 0;
  let height = 0;
  let frame = 0;
  let last = 0;
  const pointer = { x: -9999, y: -9999 };

  const spawn = (x = Math.random() * width, y = Math.random() * height, r = 14 + Math.random() * 34): Cell => ({
    x, y, r, grow: r,
    vx: (Math.random() - 0.5) * 16, vy: (Math.random() - 0.5) * 16,
    hue: 128 + Math.random() * 44, // leaf green through teal
    split: 9 + Math.random() * 30, // seconds until this cell divides
    wobble: Math.random() * Math.PI * 2,
  });
  let cells: Cell[] = [];

  const resize = (): void => {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    width = innerWidth;
    height = innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const want = Math.min(MAX_CELLS, Math.round((width * height) / 42000) + 8);
    while (cells.length < want) cells.push(spawn());
    cells.length = Math.min(cells.length, want + 6);
    if (still.matches) draw(0);
  };

  function step(dt: number): void {
    const born: Cell[] = [];
    for (const c of cells) {
      c.wobble += dt * 1.4;
      c.grow += (c.r - c.grow) * Math.min(1, dt * 3); // newborn halves swell back to size
      // Shy away from the pointer.
      const dx = c.x - pointer.x;
      const dy = c.y - pointer.y;
      const near = Math.hypot(dx, dy);
      if (near < 150 && near > 0.1) { c.vx += (dx / near) * (150 - near) * dt * 1.6; c.vy += (dy / near) * (150 - near) * dt * 1.6; }
      c.vx *= 1 - dt * 0.25;
      c.vy *= 1 - dt * 0.25;
      // A slow current keeps everything moving.
      c.vx += Math.cos(c.wobble * 0.31) * dt * 3;
      c.vy += Math.sin(c.wobble * 0.27) * dt * 3;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (c.x < -c.r) c.x = width + c.r; else if (c.x > width + c.r) c.x = -c.r;
      if (c.y < -c.r) c.y = height + c.r; else if (c.y > height + c.r) c.y = -c.r;
      c.split -= dt;
      if (c.split <= 0 && c.r > 22 && cells.length + born.length < MAX_CELLS) {
        // Mitosis: the cell becomes two smaller ones pushed apart.
        const angle = Math.random() * Math.PI * 2;
        const half = c.r * 0.72;
        const twin = spawn(c.x + Math.cos(angle) * half, c.y + Math.sin(angle) * half, half);
        twin.hue = c.hue + (Math.random() - 0.5) * 14;
        twin.grow = half * 0.5;
        twin.vx = c.vx + Math.cos(angle) * 34;
        twin.vy = c.vy + Math.sin(angle) * 34;
        c.vx -= Math.cos(angle) * 34;
        c.vy -= Math.sin(angle) * 34;
        c.r = half;
        c.grow = half * 0.5;
        born.push(twin);
      }
      if (c.split <= 0) c.split = 12 + Math.random() * 34;
      c.r += dt * 0.5; // cells slowly grow until they can divide again
      if (c.r > 54) c.r = 54;
    }
    cells.push(...born);
    // Soft collisions. ponytail: O(n²) over at most 46 cells; a grid if the count ever grows.
    for (let i = 0; i < cells.length; i++) {
      for (let j = i + 1; j < cells.length; j++) {
        const a = cells[i]!;
        const b = cells[j]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.01;
        const overlap = a.grow + b.grow - dist;
        if (overlap > 0) {
          const push = overlap * 0.5 * dt * 6;
          a.vx -= (dx / dist) * push; a.vy -= (dy / dist) * push;
          b.vx += (dx / dist) * push; b.vy += (dy / dist) * push;
        }
      }
    }
    if (cells.length >= MAX_CELLS) cells.splice(0, 1); // the oldest drifts out of the picture
  }

  function draw(time: number): void {
    const dark = document.documentElement.dataset.theme === 'dark';
    ctx.clearRect(0, 0, width, height);
    for (const c of cells) {
      const squish = 1 + Math.sin(c.wobble) * 0.05;
      const light = dark ? 46 : 42;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.wobble * 0.2);
      ctx.scale(squish, 2 - squish);
      // Membrane.
      ctx.beginPath();
      ctx.arc(0, 0, c.grow, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${c.hue}, 62%, ${light}%, ${dark ? 0.2 : 0.16})`;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = `hsla(${c.hue}, 70%, ${dark ? 58 : 34}%, ${dark ? 0.55 : 0.42})`;
      ctx.stroke();
      // Nucleus, orbiting a little.
      const orbit = c.grow * 0.22;
      ctx.beginPath();
      ctx.arc(Math.cos(c.wobble * 0.8 + time * 0.0002) * orbit, Math.sin(c.wobble * 0.8) * orbit, c.grow * 0.3, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${c.hue + 18}, 75%, ${dark ? 62 : 36}%, ${dark ? 0.5 : 0.38})`;
      ctx.fill();
      ctx.restore();
    }
  }

  const tick = (time: number): void => {
    const dt = Math.min(0.05, (time - last) / 1000 || 0.016);
    last = time;
    step(dt);
    draw(time);
    frame = requestAnimationFrame(tick);
  };
  const run = (): void => {
    cancelAnimationFrame(frame);
    if (document.hidden || still.matches) { draw(0); return; }
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  const move = (event: PointerEvent): void => { pointer.x = event.clientX; pointer.y = event.clientY; };

  const off = new AbortController();
  addEventListener('resize', resize, { signal: off.signal });
  addEventListener('pointermove', move, { signal: off.signal, passive: true });
  document.addEventListener('visibilitychange', run, { signal: off.signal });
  system.addEventListener('change', run, { signal: off.signal });
  resize();
  run();
  stop = () => { off.abort(); cancelAnimationFrame(frame); canvas.remove(); };
}
