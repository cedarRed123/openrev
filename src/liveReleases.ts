import { doc, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';
import { createReleaseUpdater, isReleaseVersion, nextReloadAttempt, releaseRequestParam } from './releaseUpdate';

const releaseMeta = 'meta[name="frev-release"]';
const reloadKey = 'frev-release-attempt';

export function watchLiveReleases(): () => void {
  const current = document.querySelector<HTMLMetaElement>(releaseMeta)?.content;
  if (!isReleaseVersion(current)) return () => {};

  // The newly loaded document's stamp acknowledges the update, not the call to reload().
  try {
    if (JSON.parse(sessionStorage.getItem(reloadKey) ?? 'null')?.version === current) {
      sessionStorage.removeItem(reloadKey);
    }
  } catch {
    // If session storage is unavailable, the reload guard below keeps the document open.
  }

  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  const hostedPath = location.pathname + location.search;
  let hostedRequest: Promise<string> | undefined;
  let confirmed: { release: string; at: number } | undefined;

  function readHostedRelease(maxAge = 0): Promise<string> {
    if (hostedRequest) return hostedRequest;
    if (confirmed && Date.now() - confirmed.at < maxAge) return Promise.resolve(confirmed.release);
    hostedRequest = fetch(hostedPath, {
      cache: 'no-cache',
      signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
    }).then(async (response) => {
      if (!response.ok) throw new Error('Could not check the live release');
      const html = new DOMParser().parseFromString(await response.text(), 'text/html');
      const release = html.querySelector<HTMLMetaElement>(releaseMeta)?.content;
      if (!isReleaseVersion(release)) throw new Error('Missing release stamp');
      confirmed = { release, at: Date.now() };
      return release;
    }).finally(() => { hostedRequest = undefined; });
    return hostedRequest;
  }

  const visible = () => document.visibilityState === 'visible';
  const updater = createReleaseUpdater(current, {
    isVisible: visible,
    prepare: async (release) => {
      if (!nextReloadAttempt(release, sessionStorage.getItem(reloadKey), Date.now())) return false;
      const hosted = await readHostedRelease(2000);
      if (hosted !== release) {
        updater.receive(hosted);
        return false;
      }
      return true;
    },
    apply: (release) => {
      const attempt = nextReloadAttempt(release, sessionStorage.getItem(reloadKey), Date.now());
      if (!attempt) return;
      sessionStorage.setItem(reloadKey, JSON.stringify(attempt));
      if (attempt.count === 1) {
        location.reload();
      } else {
        // If a reload returned stale HTML, retry with a fresh cache key. Startup removes it.
        const url = new URL(location.href);
        url.searchParams.set(releaseRequestParam, `${release}-${attempt.count}`);
        location.replace(url);
      }
    },
  });

  // Visibility, focus and the native resume signal often arrive together. Coalesce each burst,
  // but allow another check if a resume arrived while a previous request was waiting on the network.
  let timer: ReturnType<typeof setTimeout> | undefined;
  let checking = false;
  let checkAgain = false;
  let retries = 0;
  let announced: string | undefined;
  let listenerFailed = false;

  function scheduleCheck(delay: number): void {
    clearTimeout(timer);
    if (!signal.aborted && visible() && navigator.onLine) timer = setTimeout(confirmHostedRelease, delay);
  }

  function requestCheck(): void {
    if (signal.aborted || !visible() || !navigator.onLine) return;
    retries = 0;
    if (checking) checkAgain = true;
    else scheduleCheck(120);
  }

  async function confirmHostedRelease(): Promise<void> {
    if (signal.aborted || !visible()) return;
    checking = true;
    let retryDelay: number | undefined;
    try {
      const hosted = await readHostedRelease();
      updater.receive(hosted);
      // A Hosting edge can briefly lag behind the release announcement.
      if (hosted === current && announced) retryDelay = retries < 3 ? 2000 * ++retries : 60_000;
      if (hosted !== current) announced = undefined;
    } catch {
      retryDelay = 2000 * 2 ** Math.min(retries++, 5);
    } finally {
      checking = false;
      if (checkAgain) {
        checkAgain = false;
        scheduleCheck(120);
      } else if (retryDelay !== undefined || listenerFailed) {
        scheduleCheck(retryDelay ?? 60_000);
      }
    }
  }

  const unsubscribe = onSnapshot(
    doc(db, 'appMetadata', 'release'),
    { includeMetadataChanges: true },
    (snapshot) => {
      const version = snapshot.get('version');
      if (snapshot.metadata.fromCache) return;
      const next = isReleaseVersion(version) && version !== current ? version : undefined;
      if (announced === next) return;
      announced = next;
      requestCheck();
    },
    (error) => {
      console.error('Release listener failed', error);
      listenerFailed = true;
      requestCheck();
    },
  );
  document.addEventListener('visibilitychange', requestCheck, { signal });
  window.addEventListener('focus', requestCheck, { signal });
  window.addEventListener('pageshow', requestCheck, { signal });
  window.addEventListener('online', requestCheck, { signal });
  window.addEventListener('frev:resume', requestCheck, { signal });
  requestCheck();

  return () => {
    clearTimeout(timer);
    updater.stop();
    lifecycle.abort();
    unsubscribe();
  };
}
