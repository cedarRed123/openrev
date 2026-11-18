import { type ChatMsg, chatComplete } from '../ai/chat';
import {
  type ExplainRequest,
  activeModel,
  explainAnswer,
  questionContext,
  tutorSystemPrompt,
} from '../ai/explain';
import type { WebLlmLoadState } from '../ai/webllm';
import { type BookRef, formatBookRef } from '../book/refs';
import { loadThread, newMessageId, saveThread } from '../chats';
import { escapeHtml, renderAiText } from '../dom';
import { iconAttach, iconBook, iconClose, iconCopy, iconEdit, iconRegenerate, iconSend, iconTrash } from '../icons';
import { getChatAiSettings } from '../settings';
import type { AiExplanation, ChatAttachment, ChatMessageRecord } from '../types';
import { routeSignal } from '../routeScope';
import { watchWebLlmProgress, webLlmProgressHtml } from './webllmProgress';
import './chatPanel.css';

const SEED_ID = '__seed__';
const MAX_ATTACHMENTS = 4;
const MAX_TEXT_CHARS = 20000;
const MAX_IMAGE_EDGE = 1280;
const TEXT_FILE = /\.(txt|md|csv|json|tsv|log|xml|html?|css|js|ts|py|java|c|cpp|cs|go|rs|ya?ml|tex)$/i;

/** Downscaled JPEG data URL, so a phone photo does not become a multi-megabyte request. */
async function imageToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.85);
}

async function fileToAttachment(file: File): Promise<ChatAttachment> {
  if (file.type.startsWith('image/')) return { name: file.name, kind: 'image', data: await imageToDataUrl(file) };
  if (file.type.startsWith('text/') || TEXT_FILE.test(file.name)) {
    return { name: file.name, kind: 'text', data: (await file.text()).slice(0, MAX_TEXT_CHARS) };
  }
  throw new Error(`${file.name}: only images and text files are supported`);
}

/** Message as the model sees it: text files inlined, images passed alongside. */
function toChatMsg(m: ChatMessageRecord): ChatMsg {
  const files = (m.attachments ?? []).filter((a) => a.kind === 'text' && a.data);
  const images = (m.attachments ?? []).flatMap((a) => (a.kind === 'image' && a.data ? [a.data] : []));
  return {
    role: m.role,
    content: m.content + files.map((a) => `\n\n[Attached file: ${a.name}]\n${a.data}`).join(''),
    ...(images.length ? { images } : {}),
  };
}

/** Firestore docs cap at 1 MiB, so image bytes stay in memory; only the name is saved. */
function persistable(m: ChatMessageRecord): ChatMessageRecord {
  if (!m.attachments) return m;
  return {
    ...m,
    attachments: m.attachments.map((a) => (a.kind === 'image' ? { name: a.name, kind: a.kind } : a)),
  };
}

export interface ChatPanelOptions {
  uid: string;
  chapterNum: number;
  attemptId: string;
  questionKey: string;
  request: ExplainRequest;
  /** The explanation currently shown on the question card; becomes the first message. */
  seedExplanation: AiExplanation;
  /** Where this question lives in the textbook, shown under the conversation. */
  bookRef: BookRef;
  /** Called when the opening explanation is regenerated from inside the panel. */
  onExplanationRegenerated: (explanation: AiExplanation) => void;
}

let closeOpenPanel: (() => void) | null = null;

export function openChatPanel(options: ChatPanelOptions): void {
  closeOpenPanel?.();

  // Only follow-ups live in the thread doc; the opening message is always derived
  // from the stored explanation so the two can never drift apart.
  let followUps: ChatMessageRecord[] = [];
  let seedExplanation = options.seedExplanation;
  let editingId: string | null = null;
  let busy = false;
  let streamingReply = '';
  let streamingFrame: number | null = null;
  let errorText: string | null = null;
  let loading = true;
  // WebLLM keeps its own running conversation/KV-cache on the shared engine
  // instance (one engine per model, reused across every question's chat). Without
  // an explicit reset, the first reply in a freshly opened chat could build on
  // whatever a *previous* question's chat left behind instead of just this
  // question's own history.
  let webllmResetForThisChat = false;
  let webllmLoad: WebLlmLoadState | null = null;

  // A drawer from the right: header, what the question was, the conversation, then the composer.
  const overlay = document.createElement('div');
  overlay.className = 'ct';
  overlay.innerHTML = `
    <div class="ct-scrim"></div>
    <aside class="ct-drawer" role="dialog" aria-modal="true" aria-labelledby="ct-title">
      <header class="drawer-head ct-head">
        <div class="ct-heading">
          <p class="ct-where">${escapeHtml(options.request.chapterTitle)}, ${escapeHtml(options.request.sectionTitle)}</p>
          <h2 id="ct-title">${escapeHtml(options.request.prompt)}</h2>
        </div>
        <div class="line" style="--s: 4px; flex-wrap: nowrap">
          <button type="button" class="button button--quiet button--icon ct-clear" title="Clear chat history for this question" aria-label="Clear chat history for this question">${iconTrash}</button>
          <button type="button" class="button button--quiet button--icon ct-close" aria-label="Close chat">${iconClose}</button>
        </div>
      </header>
      <div class="ct-context">
        <p class="ct-answer ct-answer--right"><span>Built-in answer</span><strong>${escapeHtml(options.request.correctAnswers.join(' / '))}</strong></p>
        <p class="ct-answer ct-answer--yours"><span>Your answer (${options.request.wasCorrect ? 'correct' : 'incorrect'})</span><strong>${escapeHtml(options.request.userAnswer || '(blank)')}</strong></p>
        ${
          options.request.fallbackExplanation
            ? `<p class="ct-rationale"><strong>Built-in explanation:</strong> ${escapeHtml(options.request.fallbackExplanation)}</p>`
            : ''
        }
      </div>
      <div class="ct-messages" role="log" aria-live="polite"></div>
      <p class="ct-cite">${iconBook}<span>${escapeHtml(formatBookRef(options.bookRef))}</span></p>
      <div class="ct-error callout callout--bad" role="alert" hidden></div>
      <div class="ct-attachments" hidden></div>
      <form class="ct-composer">
        <button type="button" class="button button--icon ct-attach" title="Attach image or text file" aria-label="Attach image or text file">${iconAttach}</button>
        <input type="file" class="ct-file" accept="image/*,text/*,.md,.csv,.json,.tsv,.log,.xml,.py,.js,.ts,.java,.c,.cpp,.tex,.yaml,.yml" multiple hidden />
        <textarea class="textbox textbox--area" rows="1" placeholder="Ask a follow-up…" aria-label="Ask a follow-up"></textarea>
        <button type="submit" class="button button--go button--icon ct-send" aria-label="Send">${iconSend}</button>
      </form>
    </aside>
  `;
  document.body.appendChild(overlay);
  document.body.classList.add('chat-open');

  // On phones the on-screen keyboard shrinks only the visual viewport, so size the sheet to that: otherwise the
  // header, context and composer fill the space above the keyboard and leave no room for the conversation.
  const viewport = window.visualViewport;
  const fit = (): void => {
    if (!viewport) return;
    overlay.style.setProperty('--ct-h', `${viewport.height}px`);
    overlay.style.setProperty('--ct-top', `${viewport.offsetTop}px`);
    overlay.classList.toggle('ct-kbd', window.innerHeight - viewport.height > 120);
  };
  viewport?.addEventListener('resize', fit);
  viewport?.addEventListener('scroll', fit);
  fit();

  const list = overlay.querySelector<HTMLDivElement>('.ct-messages')!;
  const errorBox = overlay.querySelector<HTMLDivElement>('.ct-error')!;
  const form = overlay.querySelector<HTMLFormElement>('.ct-composer')!;
  const textarea = overlay.querySelector<HTMLTextAreaElement>('.ct-composer textarea')!;
  const sendBtn = overlay.querySelector<HTMLButtonElement>('.ct-send')!;
  const attachBtn = overlay.querySelector<HTMLButtonElement>('.ct-attach')!;
  const fileInput = overlay.querySelector<HTMLInputElement>('.ct-file')!;
  const tray = overlay.querySelector<HTMLDivElement>('.ct-attachments')!;
  let pending: ChatAttachment[] = [];

  const sig = routeSignal();
  function close(): void {
    sig.removeEventListener('abort', close);
    document.removeEventListener('keydown', onKeydown);
    viewport?.removeEventListener('resize', fit);
    viewport?.removeEventListener('scroll', fit);
    document.body.classList.remove('chat-open');
    overlay.remove();
    closeOpenPanel = null;
    stopWatchingWebLlm();
    if (streamingFrame !== null) cancelAnimationFrame(streamingFrame);
  }
  closeOpenPanel = close;
  sig.addEventListener('abort', close); // the panel lives on <body>, so it must not outlive its route

  // Live model-download progress for the pending bubble, whenever WebLLM is the
  // active provider — a no-op subscription otherwise (state stays null).
  const stopWatchingWebLlm = watchWebLlmProgress((state) => {
    webllmLoad = state;
    if (busy) schedulePendingUpdate();
  });

  function onKeydown(e: KeyboardEvent): void {
    if (e.key !== 'Escape') return;
    if (editingId) {
      editingId = null;
      render(false);
      return;
    }
    close();
  }
  document.addEventListener('keydown', onKeydown);

  overlay.querySelector('.ct-scrim')!.addEventListener('click', close);
  overlay.querySelector('.ct-close')!.addEventListener('click', close);
  overlay.querySelector('.ct-clear')?.addEventListener('click', () => {
    if (!followUps.length) return;
    if (confirm('Clear follow-up conversation for this question?')) {
      followUps = [];
      persist();
      render();
    }
  });

  function persist(): void {
    saveThread(options.uid, options.chapterNum, options.attemptId, options.questionKey, followUps.map(persistable)).catch((err) =>
      console.error('Failed to save chat thread', err),
    );
  }

  function actionsHtml(msg: ChatMessageRecord, isSeed: boolean): string {
    if (msg.role === 'user') {
      return [
        `<button type="button" class="button button--quiet button--icon button--small" data-act="edit" data-id="${msg.id}" title="Edit question" aria-label="Edit question">${iconEdit}</button>`,
        `<button type="button" class="button button--quiet button--icon button--small" data-act="delete" data-id="${msg.id}" title="Delete question" aria-label="Delete question">${iconTrash}</button>`,
      ].join('');
    }
    return [
      `<button type="button" class="button button--quiet button--icon button--small" data-act="regenerate" data-id="${msg.id}" title="Regenerate answer" aria-label="Regenerate answer">${iconRegenerate}</button>`,
      `<button type="button" class="button button--quiet button--icon button--small" data-act="copy" data-id="${msg.id}" title="Copy answer" aria-label="Copy answer">${iconCopy}</button>`,
      isSeed
        ? ''
        : `<button type="button" class="button button--quiet button--icon button--small" data-act="delete" data-id="${msg.id}" title="Delete answer" aria-label="Delete answer">${iconTrash}</button>`,
    ].join('');
  }

  function attachmentsHtml(list: ChatAttachment[] | undefined): string {
    if (!list?.length) return '';
    return `<div class="ct-files">${list
      .map((a) =>
        a.kind === 'image' && a.data
          ? `<img class="ct-thumb" src="${a.data}" alt="${escapeHtml(a.name)}" />`
          : `<span class="tag ct-file-chip">${escapeHtml(a.name)}${a.kind === 'image' ? ' (image not kept)' : ''}</span>`,
      )
      .join('')}</div>`;
  }

  function renderTray(): void {
    tray.hidden = !pending.length;
    tray.innerHTML = pending
      .map(
        (a, i) =>
          `<span class="tag ct-file-chip">${a.kind === 'image' && a.data ? `<img class="ct-thumb" src="${a.data}" alt="" />` : ''}${escapeHtml(a.name)} <button type="button" class="ct-file-remove" data-i="${i}" aria-label="Remove ${escapeHtml(a.name)}">&times;</button></span>`,
      )
      .join('');
  }

  function bubbleHtml(msg: ChatMessageRecord, isSeed: boolean): string {
    if (editingId === msg.id) {
      return `
        <div class="ct-msg ct-msg-${msg.role} is-editing" data-id="${msg.id}">
          <div class="ct-bubble">
            <textarea class="textbox textbox--area ct-edit-input" rows="3">${escapeHtml(msg.content)}</textarea>
            <div class="ct-edit-actions">
              <button type="button" class="button button--quiet button--small" data-act="cancel-edit">Cancel</button>
              <button type="button" class="button button--go button--small" data-act="save-edit" data-id="${msg.id}">Save &amp; resend</button>
            </div>
          </div>
        </div>
      `;
    }
    return `
      <div class="ct-msg ct-msg-${msg.role}" data-id="${msg.id}">
        <div class="ct-bubble">${attachmentsHtml(msg.attachments)}${msg.role === 'assistant' ? renderAiText(msg.content) : escapeHtml(msg.content)}</div>
        <div class="ct-msg-actions">${actionsHtml(msg, isSeed)}</div>
      </div>
    `;
  }

  function render(scrollToEnd = true): void {
    if (loading) {
      list.innerHTML = `<p class="dim" role="status">Loading conversation…</p>`;
      return;
    }
    const preservedScrollTop = list.scrollTop;
    const seed: ChatMessageRecord = {
      id: SEED_ID,
      role: 'assistant',
      content: seedExplanation.text,
      createdAt: seedExplanation.updatedAt,
    };
    const rendered = [seed, ...followUps].map((m) => bubbleHtml(m, m.id === SEED_ID)).join('');
    const showLoad = Boolean(busy && webllmLoad && !webllmLoad.ready);
    const pending = busy
      ? `<div class="ct-msg ct-msg-assistant ct-pending"><div class="ct-bubble">${pendingHtml(showLoad)}</div></div>`
      : '';
    list.innerHTML = rendered + pending;

    errorBox.hidden = !errorText;
    errorBox.innerHTML = errorText
      ? `<span>${escapeHtml(errorText)}</span> <button type="button" class="button button--small ct-retry">Retry</button>`
      : '';

    sendBtn.disabled = busy;
    attachBtn.disabled = busy;
    textarea.disabled = busy;
    if (scrollToEnd) list.scrollTop = list.scrollHeight;
    else list.scrollTop = preservedScrollTop;

    const editInput = list.querySelector<HTMLTextAreaElement>('.ct-edit-input');
    if (editInput) {
      editInput.focus();
      editInput.setSelectionRange(editInput.value.length, editInput.value.length);
    }
  }

  function pendingHtml(showLoad = busy && webllmLoad && !webllmLoad.ready): string {
    return showLoad
      ? webLlmProgressHtml(webllmLoad!)
      : streamingReply
        ? renderAiText(streamingReply)
        : `<span class="ct-typing" aria-label="Thinking"><span></span><span></span><span></span></span>`;
  }

  function schedulePendingUpdate(): void {
    if (streamingFrame !== null) return;
    streamingFrame = requestAnimationFrame(() => {
      streamingFrame = null;
      const bubble = list.querySelector<HTMLElement>('.ct-pending .ct-bubble');
      if (!bubble) return;
      const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 8;
      bubble.innerHTML = pendingHtml();
      if (atBottom) list.scrollTop = list.scrollHeight;
    });
  }

  function conversation(): ChatMsg[] {
    return [
      { role: 'system', content: tutorSystemPrompt(options.request) },
      { role: 'user', content: questionContext(options.request) },
      { role: 'assistant', content: seedExplanation.text },
      ...followUps.map(toChatMsg),
    ];
  }

  /** Answers whatever the thread currently ends with. */
  async function generateReply(): Promise<void> {
    const settings = getChatAiSettings();
    if (settings.provider === 'none') {
      errorText = 'No AI provider is configured — choose one under AI settings to chat.';
      render();
      return;
    }
    busy = true;
    streamingReply = '';
    errorText = null;
    render();
    try {
      const freshConversation = !webllmResetForThisChat;
      webllmResetForThisChat = true;
      const { text } = await chatComplete(settings, conversation(), {
        temperature: 0.4,
        maxTokens: 1024,
        freshConversation,
        onChunk: (textSoFar) => {
          streamingReply = textSoFar;
          schedulePendingUpdate();
        },
      });
      streamingReply = '';
      followUps.push({ id: newMessageId(), role: 'assistant', content: text, createdAt: Date.now() });
      persist();
    } catch (err) {
      errorText = err instanceof Error ? err.message : String(err);
    } finally {
      busy = false;
      render();
    }
  }

  async function regenerateSeed(): Promise<void> {
    const settings = getChatAiSettings();
    if (settings.provider === 'none') {
      errorText = 'No AI provider is configured — choose one under AI settings to regenerate.';
      render();
      return;
    }
    busy = true;
    streamingReply = '';
    errorText = null;
    render();
    const result = await explainAnswer(settings, options.request, (textSoFar) => {
      streamingReply = textSoFar;
      schedulePendingUpdate();
    });
    streamingReply = '';
    // Record whichever slot answered: after a fallback that is not the active provider.
    const model = result.model ?? activeModel(settings);
    const explanation: AiExplanation = {
      text: result.text,
      source: result.source,
      provider: result.provider ?? settings.provider,
      updatedAt: Date.now(),
      ...(model ? { model } : {}),
    };
    seedExplanation = explanation;
    options.onExplanationRegenerated(explanation);
    errorText = result.error
      ? `AI request failed (${result.error}) — showing the built-in explanation.`
      : null;
    busy = false;
    render();
  }

  list.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act!;
    const id = btn.dataset.id;

    if (act === 'cancel-edit') {
      editingId = null;
      render(false);
      return;
    }
    if (busy) return;

    if (act === 'edit' && id) {
      editingId = id;
      render(false);
      return;
    }
    if (act === 'save-edit' && id) {
      const value = list.querySelector<HTMLTextAreaElement>('.ct-edit-input')?.value.trim();
      const index = followUps.findIndex((m) => m.id === id);
      if (!value || index === -1) return;
      // Editing a question invalidates every answer that came after it.
      followUps = followUps.slice(0, index + 1);
      followUps[index] = { ...followUps[index]!, content: value };
      editingId = null;
      persist();
      void generateReply();
      return;
    }
    if (act === 'delete' && id) {
      const index = followUps.findIndex((m) => m.id === id);
      if (index === -1) return;
      // Deleting a question takes its answer with it.
      const removeCount =
        followUps[index]!.role === 'user' && followUps[index + 1]?.role === 'assistant' ? 2 : 1;
      followUps.splice(index, removeCount);
      persist();
      render(false);
      return;
    }
    if (act === 'regenerate' && id) {
      if (id === SEED_ID) {
        void regenerateSeed();
        return;
      }
      const index = followUps.findIndex((m) => m.id === id);
      if (index === -1) return;
      followUps = followUps.slice(0, index);
      persist();
      void generateReply();
      return;
    }
    if (act === 'copy' && id) {
      const text =
        id === SEED_ID ? seedExplanation.text : (followUps.find((m) => m.id === id)?.content ?? '');
      navigator.clipboard?.writeText(text).catch(() => {});
      btn.classList.add('is-copied');
      setTimeout(() => btn.classList.remove('is-copied'), 1200);
    }
  });

  errorBox.addEventListener('click', (e) => {
    if (!(e.target as HTMLElement).closest('.ct-retry')) return;
    errorText = null;
    if (followUps.length && followUps[followUps.length - 1]!.role === 'user') {
      void generateReply();
    } else {
      render();
    }
  });

  function submit(): void {
    const typed = textarea.value.trim();
    if ((!typed && !pending.length) || busy) return;
    followUps.push({
      id: newMessageId(),
      role: 'user',
      content: typed || 'Please look at the attachment.',
      createdAt: Date.now(),
      ...(pending.length ? { attachments: pending } : {}),
    });
    pending = [];
    renderTray();
    textarea.value = '';
    textarea.style.height = 'auto';
    persist();
    render();
    void generateReply();
  }

  async function addFiles(files: File[]): Promise<void> {
    errorText = null;
    for (const file of files) {
      if (pending.length >= MAX_ATTACHMENTS) {
        errorText = `At most ${MAX_ATTACHMENTS} attachments per message.`;
        break;
      }
      try {
        pending.push(await fileToAttachment(file));
      } catch (err) {
        errorText = err instanceof Error ? err.message : String(err);
      }
    }
    renderTray();
    render(false);
  }

  attachBtn.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const files = [...(fileInput.files ?? [])];
    fileInput.value = '';
    await addFiles(files);
  });
  overlay.addEventListener('paste', (e: ClipboardEvent) => {
    const clipboard = e.clipboardData;
    if (!clipboard) return;
    // Browsers expose pasted screenshots either as DataTransferItem files or
    // through the clipboard's FileList, depending on the source application.
    const itemImages = [...clipboard.items]
      .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter((file): file is File => file !== null);
    const images = itemImages.length
      ? itemImages
      : [...clipboard.files].filter((file) => file.type.startsWith('image/'));
    if (!images.length) return;
    e.preventDefault();
    void addFiles(
      images.map((file, index) =>
        file.name ? file : new File([file], `pasted-image-${index + 1}.png`, { type: file.type }),
      ),
    );
  });
  tray.addEventListener('click', (e) => {
    const i = (e.target as HTMLElement).closest<HTMLElement>('.ct-file-remove')?.dataset.i;
    if (i === undefined) return;
    pending.splice(Number(i), 1);
    renderTray();
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    submit();
  });
  textarea.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  });
  textarea.addEventListener('input', () => {
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 160)}px`;
  });

  render();
  loadThread(options.uid, options.chapterNum, options.attemptId, options.questionKey)
    .then((stored) => {
      followUps = stored;
    })
    .catch((err) => console.error('Failed to load chat thread', err))
    .finally(() => {
      loading = false;
      render();
      textarea.focus();
    });
}
