// One AbortController per mounted route. app.ts aborts it before each render, so views
// capture `routeSignal()` when they start and pass it to addEventListener or onRouteEnd.
let controller = new AbortController();

export const routeSignal = (): AbortSignal => controller.signal;

export function resetRoute(): void {
  controller.abort();
  controller = new AbortController();
}

/** Runs `fn` when the route ends, or at once if it already ended (a view that finished loading late). */
export function onRouteEnd(fn: () => void, signal: AbortSignal = routeSignal()): void {
  if (signal.aborted) fn();
  else signal.addEventListener('abort', fn, { once: true });
}
