import { type WebLlmLoadState, getCurrentWebLlmLoad, subscribeWebLlmLoad } from '../ai/webllm';
import { escapeHtml } from '../dom';

/** Compact progress bar + label, shown while a WebLLM model is downloading/compiling. */
export function webLlmProgressHtml(state: WebLlmLoadState): string {
  const pct = Math.max(0, Math.min(100, Math.round(state.report.progress * 100)));
  return `
    <div class="webllm-progress">
      <div class="webllm-progress-bar"><div class="webllm-progress-fill" style="width:${pct}%"></div></div>
      <p class="webllm-progress-label">${escapeHtml(state.report.text || `Loading model… ${pct}%`)}</p>
    </div>
  `;
}

/**
 * Keeps a container's WebLLM progress bar in sync for as long as the caller
 * wants — pass the returned unsubscribe function to a cleanup hook (panel
 * close, next render, etc). `render` re-runs the caller's own render whenever
 * progress changes, so the caller decides where the markup from
 * `webLlmProgressHtml` actually goes.
 */
export function watchWebLlmProgress(onChange: (state: WebLlmLoadState | null) => void): () => void {
  onChange(getCurrentWebLlmLoad());
  return subscribeWebLlmLoad(onChange);
}
