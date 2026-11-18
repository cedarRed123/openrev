import { type WebLlmLoadState, getCurrentWebLlmLoad, subscribeWebLlmLoad } from '../ai/webllm';
import { escapeHtml } from '../dom';
import './webllmProgress.css';

/**
 * Compact progress bar and label, shown while a WebLLM model is downloading or compiling.
 * Styled by webllmProgress.css (`.model-load`), so any screen can drop the markup in.
 */
export function webLlmProgressHtml(state: WebLlmLoadState): string {
  const pct = Math.max(0, Math.min(100, Math.round(state.report.progress * 100)));
  return `
    <div class="model-load" role="status">
      <div class="meter model-load-bar" role="progressbar" aria-label="Model download" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="--v:${pct}%"></i></div>
      <p class="model-load-label">${escapeHtml(state.report.text || `Loading model… ${pct}%`)}</p>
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
