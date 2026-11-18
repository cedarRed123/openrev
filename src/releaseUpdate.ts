export const releaseRequestParam = '__frev_release';

export function isReleaseVersion(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
}

export function nextReloadAttempt(version: string, stored: string | null, now: number) {
  const previous = stored ? JSON.parse(stored) : null;
  if (previous?.version !== version || now - previous.at >= 60_000) {
    return { version, count: 1, at: now };
  }
  if (previous.count >= 3 || now - previous.at < 5000) return undefined;
  return { version, count: previous.count + 1, at: now };
}

type UpdateActions = {
  isVisible: () => boolean;
  prepare: (release: string) => Promise<boolean>;
  apply: (release: string) => void;
};

/** Holds one pending release and rechecks visibility after asynchronous preparation. */
export function createReleaseUpdater(current: string, actions: UpdateActions) {
  let latest = current;
  let running = false;
  let stopped = false;
  let retries = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function schedule(delay: number): void {
    clearTimeout(timer);
    if (!stopped && latest !== current) timer = setTimeout(check, delay);
  }

  function stop(): void {
    stopped = true;
    clearTimeout(timer);
  }

  function check(): void {
    if (stopped || running || latest === current || !actions.isVisible()) return;
    clearTimeout(timer);
    running = true;
    const release = latest;
    let retryAfter = 0;
    void actions.prepare(release).then((ready) => {
      if (!ready) {
        retryAfter = 5000;
      } else if (!stopped && release === latest && actions.isVisible()) {
        stop();
        actions.apply(release);
      }
    }).catch(() => {
      retryAfter = 5000;
    }).finally(() => {
      running = false;
      if (latest !== release) schedule(0);
      else if (retryAfter === 0 || ++retries < 4) schedule(retryAfter);
    });
  }

  return {
    receive(release: unknown): void {
      if (stopped || !isReleaseVersion(release)) return;
      if (release !== latest) {
        latest = release;
        retries = 0;
      }
      check();
    },
    check,
    stop,
  };
}
