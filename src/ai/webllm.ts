import type { InitProgressReport, MLCEngineInterface } from '@mlc-ai/web-llm';

export const DEFAULT_WEBLLM_MODEL = 'Llama-3.2-1B-Instruct-q4f16_1-MLC';

let enginePromise: Promise<MLCEngineInterface> | null = null;
let loadedModel: string | null = null;

/** Download/compile progress for whichever model is currently loading, if any. */
export interface WebLlmLoadState {
  model: string;
  report: InitProgressReport;
  /** True once the engine has finished loading and is ready to answer. */
  ready: boolean;
}

let currentLoad: WebLlmLoadState | null = null;
const loadListeners = new Set<(state: WebLlmLoadState | null) => void>();

function setCurrentLoad(state: WebLlmLoadState | null): void {
  currentLoad = state;
  for (const listener of loadListeners) listener(state);
}

/**
 * The in-progress (or just-finished) load state for the model currently being
 * fetched/compiled, so any UI — the pending explanation, the chat panel, the
 * settings page — can show real download progress instead of a generic spinner.
 * Null once nothing is loading and nothing just finished.
 */
export function getCurrentWebLlmLoad(): WebLlmLoadState | null {
  return currentLoad;
}

/** Subscribes to load-state changes; call the returned function to unsubscribe. */
export function subscribeWebLlmLoad(listener: (state: WebLlmLoadState | null) => void): () => void {
  loadListeners.add(listener);
  return () => loadListeners.delete(listener);
}

export function getWebLlmEngine(
  model: string = DEFAULT_WEBLLM_MODEL,
  onProgress?: (report: InitProgressReport) => void,
): Promise<MLCEngineInterface> {
  if (enginePromise && loadedModel === model) return enginePromise;
  loadedModel = model;
  setCurrentLoad({ model, report: { progress: 0, timeElapsed: 0, text: 'Starting…' }, ready: false });
  // WebLLM caches downloaded model weights itself (browser Cache Storage), so a
  // second load of the same model id reads from disk instead of the network —
  // this singleton only avoids re-running that check on every question within
  // one page session.
  enginePromise = import('@mlc-ai/web-llm').then(({ CreateMLCEngine }) =>
    CreateMLCEngine(model, {
      initProgressCallback: (report) => {
        setCurrentLoad({ model, report, ready: report.progress >= 1 });
        onProgress?.(report);
      },
    }),
  );
  enginePromise
    .then(() => {
      // Loading a model already cached in full resolves almost instantly and may
      // never report progress === 1 itself; mark it ready regardless.
      if (currentLoad?.model === model) setCurrentLoad({ ...currentLoad, ready: true });
    })
    .catch(() => {
      if (currentLoad?.model === model) setCurrentLoad(null);
    });
  return enginePromise;
}

export interface GpuAdapterInfo {
  vendor?: string;
  architecture?: string;
  device?: string;
  description?: string;
}

/**
 * What WebGPU actually picked. There is no public API for a page to enumerate
 * GPUs and choose one by name (that's blocked for fingerprinting reasons) —
 * `powerPreference: "high-performance"` (what WebLLM itself requests) is only a
 * hint the browser/OS/driver can override. This just reports the outcome so a
 * mismatch is visible instead of silently slow.
 */
export async function getGpuAdapterInfo(): Promise<GpuAdapterInfo | null> {
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter: (opts?: object) => Promise<unknown> } }).gpu;
  if (!gpu) return null;
  const adapter = (await gpu.requestAdapter({ powerPreference: 'high-performance' })) as
    | (GpuAdapterInfo & { info?: GpuAdapterInfo; requestAdapterInfo?: () => Promise<GpuAdapterInfo> })
    | null;
  if (!adapter) return null;
  const info = adapter.info ?? (await adapter.requestAdapterInfo?.());
  return info ?? null;
}

/** Best-effort read of how much this origin has stored (models + everything else). */
export async function getStorageUsage(): Promise<{ usageMb: number; quotaMb: number } | null> {
  if (!navigator.storage?.estimate) return null;
  const { usage, quota } = await navigator.storage.estimate();
  if (usage == null || quota == null) return null;
  return { usageMb: usage / 1024 / 1024, quotaMb: quota / 1024 / 1024 };
}

/**
 * Asks the browser not to evict this site's storage under disk pressure. Chrome
 * grants this automatically for sites the user visits often; asking explicitly
 * makes eviction (and a surprise re-download) less likely from the first visit.
 */
export async function requestPersistentStorage(): Promise<boolean | null> {
  if (!navigator.storage?.persist) return null;
  return navigator.storage.persist();
}
