/** Study coach (interface v3): an AI chat about the learner's own analytics, kept as a conversation with memory. Mounted inside a panel on Progress. */
import './statsCoach.css';
import type { WebLlmLoadState } from '../ai/webllm';
import { chatComplete } from '../ai/chat';
import { newMessageId } from '../chats';
import { type CoachThread, coachConversation, foldMemory, loadCoach, saveCoach, statsDigest } from '../coach';
import { escapeHtml, renderAiText } from '../dom';
import { iconCopy, iconRegenerate, iconSend, iconTrash } from '../icons';
import { getAiSettings, getChatAiSettings } from '../settings';
import type { StudyStats } from '../studyStats';
import { watchWebLlmProgress, webLlmProgressHtml } from './webllmProgress';

const FEEDBACK_PROMPT = 'Give me feedback on my study analytics.';
/** Auto-feedback waits for enough answers to say something real. */
const MIN_ANSWERS_FOR_AUTO = 10;

export interface Coach {
  setStats(stats: StudyStats, range: string): void;
  destroy(): void;
}

/** Study-analytics chat: persistent thread, rolling memory, uses whichever AI provider Settings selected. */
export function mountCoach(host: HTMLElement, uid: string): Coach {
  let thread: CoachThread = { messages: [], memory: '' };
  let stats: StudyStats | null = null;
  let scope = '';
  let loading = true;
  let busy = false;
  let streamingReply = '';
  let errorText: string | null = null;
  let autoTried = false;
  let webllmFresh = true;
  let webllmLoad: WebLlmLoadState | null = null;
  let frame: number | null = null;
  let destroyed = false;

  host.innerHTML = `
    <div class="panel-head coach-head">
      <div><h2>Study coach</h2><p class="dim">Feedback on your analytics from your AI provider. It remembers past conversations.</p></div>
      <div class="line" style="--s:8px">
        <button type="button" class="button button--small" data-act="feedback">${iconRegenerate}<span>Refresh feedback</span></button>
        <button type="button" class="button button--small button--icon button--quiet" data-act="clear" title="Clear conversation and memory" aria-label="Clear conversation and memory">${iconTrash}</button>
      </div>
    </div>
    <div class="coach-log" role="log" aria-live="polite" aria-label="Conversation with the study coach"></div>
    <div class="callout callout--bad coach-error" role="alert" hidden></div>
    <form class="coach-composer">
      <textarea class="textbox textbox--area" rows="1" placeholder="Ask about your progress…" aria-label="Ask the study coach"></textarea>
      <button type="submit" class="button button--go button--icon coach-send" aria-label="Send">${iconSend}</button>
    </form>`;
  const list = host.querySelector<HTMLDivElement>('.coach-log')!;
  const errorBox = host.querySelector<HTMLDivElement>('.coach-error')!;
  const form = host.querySelector<HTMLFormElement>('.coach-composer')!;
  const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
  const sendBtn = host.querySelector<HTMLButtonElement>('.coach-send')!;
  const feedbackBtn = host.querySelector<HTMLButtonElement>('[data-act="feedback"]')!;

  const stopWatchingWebLlm = watchWebLlmProgress((state) => {
    webllmLoad = state;
    if (busy) schedulePendingUpdate();
  });

  const persist = (): void => {
    saveCoach(uid, thread).catch((err) => console.error('Failed to save coach thread', err));
  };

  const pendingHtml = (): string =>
    busy && webllmLoad && !webllmLoad.ready
      ? webLlmProgressHtml(webllmLoad)
      : streamingReply
        ? renderAiText(streamingReply)
        : '<span class="coach-typing"><span></span><span></span><span></span></span>';

  function schedulePendingUpdate(): void {
    if (frame !== null) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      const bubble = list.querySelector<HTMLElement>('.coach-pending .coach-bubble');
      if (!bubble) return;
      const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 8;
      bubble.innerHTML = pendingHtml();
      if (atBottom) list.scrollTop = list.scrollHeight;
    });
  }

  function bubble(m: CoachThread['messages'][number]): string {
    const actions =
      m.role === 'assistant'
        ? `<button type="button" class="button button--small button--icon button--quiet" data-act="regenerate" data-id="${m.id}" title="Regenerate" aria-label="Regenerate">${iconRegenerate}</button>
           <button type="button" class="button button--small button--icon button--quiet" data-act="copy" data-id="${m.id}" title="Copy" aria-label="Copy">${iconCopy}</button>`
        : '';
    return `<div class="coach-msg coach-msg--${m.role}" data-id="${m.id}">
      <div class="coach-bubble">${m.role === 'assistant' ? renderAiText(m.content) : escapeHtml(m.content)}</div>
      <div class="coach-msg-actions">${actions}<button type="button" class="button button--small button--icon button--quiet" data-act="delete" data-id="${m.id}" title="Delete" aria-label="Delete">${iconTrash}</button></div>
    </div>`;
  }

  function render(scrollToEnd = true): void {
    if (destroyed) return;
    const top = list.scrollTop;
    const pending = busy ? `<div class="coach-msg coach-msg--assistant coach-pending"><div class="coach-bubble">${pendingHtml()}</div></div>` : '';
    list.innerHTML = loading
      ? '<div class="ghost coach-skeleton" role="status"><span class="visually-hidden">Loading conversation…</span></div>'
      : thread.messages.length || busy
        ? thread.messages.map(bubble).join('') + pending
        : `<p class="blank coach-empty">${stats && stats.totals.n < MIN_ANSWERS_FOR_AUTO ? 'Answer a few more questions and the coach will give you feedback here.' : 'Ask anything about your stats, or press “Refresh feedback”.'}</p>`;
    list.scrollTop = scrollToEnd ? list.scrollHeight : top;
    errorBox.hidden = !errorText;
    errorBox.innerHTML = errorText ? `<span class="fill">${escapeHtml(errorText)}</span> <button type="button" class="button button--small coach-retry">Retry</button>` : '';
    sendBtn.disabled = textarea.disabled = feedbackBtn.disabled = busy;
  }

  /** Answers whatever the thread currently ends with, using the latest numbers. */
  async function reply(): Promise<void> {
    const settings = getChatAiSettings();
    if (settings.provider === 'none') {
      errorText = 'No AI provider is configured — choose one under AI settings to chat with the coach.';
      render();
      return;
    }
    if (!stats) return;
    busy = true;
    streamingReply = '';
    errorText = null;
    render();
    try {
      const { text } = await chatComplete(settings, coachConversation(thread, statsDigest(stats, scope)), {
        temperature: 0.4,
        maxTokens: 700,
        freshConversation: webllmFresh,
        onChunk: (soFar) => {
          streamingReply = soFar;
          schedulePendingUpdate();
        },
      });
      webllmFresh = false;
      thread.messages.push({ id: newMessageId(), role: 'assistant', content: text, createdAt: Date.now() });
      persist();
      void foldMemory(thread).then((folded) => {
        if (folded === thread || destroyed) return;
        thread = folded;
        persist();
        render(false);
      });
    } catch (err) {
      errorText = err instanceof Error ? err.message : String(err);
    } finally {
      streamingReply = '';
      busy = false;
      render();
    }
  }

  function ask(text: string): void {
    if (busy || loading || !stats) return;
    // The same question whose reply never landed (it failed, or this view was left mid-reply) is answered, not repeated.
    const last = thread.messages.at(-1);
    if (last?.role !== 'user' || last.content !== text) {
      thread.messages.push({ id: newMessageId(), role: 'user', content: text, createdAt: Date.now() });
      persist();
    }
    render();
    void reply();
  }

  list.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    const id = btn?.dataset.id;
    if (!btn || !id || busy) return;
    const index = thread.messages.findIndex((m) => m.id === id);
    if (index === -1) return;
    if (btn.dataset.act === 'copy') {
      navigator.clipboard?.writeText(thread.messages[index]!.content).catch(() => {});
    } else if (btn.dataset.act === 'delete') {
      // A deleted question takes its answer with it.
      thread.messages.splice(index, thread.messages[index]!.role === 'user' && thread.messages[index + 1]?.role === 'assistant' ? 2 : 1);
      persist();
      render(false);
    } else if (btn.dataset.act === 'regenerate') {
      thread.messages = thread.messages.slice(0, index);
      persist();
      void reply();
    }
  });
  host.querySelector('[data-act="feedback"]')!.addEventListener('click', () => ask(FEEDBACK_PROMPT));
  host.querySelector('[data-act="clear"]')!.addEventListener('click', () => {
    if (busy || !confirm('Clear the conversation and everything the coach remembers?')) return;
    thread = { messages: [], memory: '' };
    webllmFresh = true;
    persist();
    render();
  });
  errorBox.addEventListener('click', (e) => {
    if (!(e.target as HTMLElement).closest('.coach-retry')) return;
    errorText = null;
    if (thread.messages.at(-1)?.role === 'user') void reply();
    else render();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const value = textarea.value.trim();
    if (!value) return;
    textarea.value = '';
    textarea.style.height = 'auto';
    ask(value);
  });
  textarea.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      form.requestSubmit();
    }
  });
  textarea.addEventListener('input', () => {
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 160)}px`;
  });

  const maybeAutoFeedback = (): void => {
    if (autoTried || loading || !stats || thread.messages.length || stats.totals.n < MIN_ANSWERS_FOR_AUTO) return;
    autoTried = true;
    if (getAiSettings().provider !== 'none') ask(FEEDBACK_PROMPT);
  };

  render();
  loadCoach(uid)
    .then((loaded) => {
      thread = loaded;
    })
    .catch((err) => console.error('Failed to load coach thread', err))
    .finally(() => {
      loading = false;
      render();
      maybeAutoFeedback();
    });

  return {
    setStats(next, nextScope) {
      const first = !stats;
      stats = next;
      scope = nextScope;
      if (first) render(false);
      maybeAutoFeedback();
    },
    destroy() {
      destroyed = true;
      stopWatchingWebLlm();
      if (frame !== null) cancelAnimationFrame(frame);
    },
  };
}
