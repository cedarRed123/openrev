import type { AiFallback, AiProviderKind, AiSettings } from '../settings';
import { DEFAULT_WEBLLM_MODEL, getWebLlmEngine } from './webllm';
import { isDirectChatProvider, resolveAttemptCredentials } from '../settings';

export type ChatRole = 'system' | 'user' | 'assistant';

export interface ChatMsg {
  role: ChatRole;
  content: string;
  /** Attached images as `data:` URLs; only vision-capable providers accept them. */
  images?: string[];
}

function splitDataUrl(url: string): { mime: string; data: string } {
  const [head = '', data = ''] = url.split(',');
  return { mime: /^data:([^;]+)/.exec(head)?.[1] ?? 'image/jpeg', data };
}

function assertNoImages(messages: ChatMsg[], who: string): void {
  if (messages.some((m) => m.images?.length)) throw new Error(`${who} cannot read images`);
}

export interface ChatOptions {
  temperature?: number;
  maxTokens?: number;
  /**
   * Called as streaming output arrives, with the full text produced *so far by
   * the attempt currently running* — not a delta, and without any reasoning the
   * model wrote inline (see `stripReasoning`). A failed attempt's partial
   * output is dropped when the next fallback slot starts, so callers render
   * what they are handed instead of accumulating it themselves; accumulating
   * would splice a dead provider's half-sentence onto the answer that replaced
   * it.
   */
  onChunk?: (textSoFar: string) => void;
  /** Same contract as `onChunk`, for reasoning output from thinking-capable providers. */
  onReasoningChunk?: (textSoFar: string) => void;
  /**
   * WebLLM keeps a running conversation/KV-cache on its engine instance, shared
   * across every call site (one engine per model). Pass true when `messages` is
   * NOT a continuation of whatever that engine last saw — a fresh one-shot
   * explanation, or the first turn of a newly opened chat — so it starts that
   * reply from a clean slate instead of silently building on an unrelated
   * question's leftover context. Multi-turn follow-ups within the same open
   * chat should omit this, so the KV-cache reuse that makes them fast still
   * applies. Ignored by every other provider, which are stateless per call.
   */
  freshConversation?: boolean;
}

export interface ChatResult {
  text: string;
  /** The slot that actually answered, which is not the active provider once a fallback ran. */
  provider: AiProviderKind;
  model?: string;
}

/** The model label for a settings snapshot: WebLLM keeps its model in a separate field. */
export function modelFor(settings: AiSettings): string | undefined {
  if (settings.provider === 'webllm') return settings.webllmModel ?? DEFAULT_WEBLLM_MODEL;
  if (settings.provider === 'none') return undefined;
  return settings.model || undefined;
}

/**
 * Some models write their reasoning into the answer text instead of a separate
 * field: a `<think>…</think>` block, often without the opening tag because the
 * chat template already supplied it, or an untagged "Here's a thinking process:"
 * preamble. Returns only the answer: '' while, or when, there is nothing but
 * reasoning.
 */
function stripReasoning(text: string): string {
  const end = text.lastIndexOf('</think>');
  if (end !== -1) return text.slice(end + '</think>'.length).trimStart();
  // ponytail: untagged reasoning is recognised only by these openings; any other
  // untagged preamble reads as the answer until a closing </think> arrives.
  return /^\s*(?:<think>|(?:[*#]+\s*)?(?:here(?:'|’)s (?:a|my|the) )?thinking process\b)/i.test(text) ? '' : text;
}

/**
 * Runs the active provider, then each saved fallback provider/model slot in
 * order. Duplicate providers are deliberate when their slots use different
 * models.
 *
 * An attempt counts as failed when it throws, and every provider below throws
 * on a null/empty/blocked answer rather than returning it — so a provider that
 * answers `null` hands off to the next slot exactly like an HTTP error does.
 * The same goes for a reply that is only reasoning, e.g. cut off by the token
 * limit before any answer.
 */
export async function chatComplete(
  settings: AiSettings,
  messages: ChatMsg[],
  options: ChatOptions = {},
): Promise<ChatResult> {
  if (settings.provider === 'none') throw new Error('no provider configured');
  const fallbackSlots: AiFallback[] = settings.fallbackProviders ??
    (settings.fallbackProviderIds ?? []).map((provider) => ({ provider }));
  const attempts: AiFallback[] = [{ provider: settings.provider }, ...fallbackSlots];
  const failures: string[] = [];
  const attempted = new Set<string>();
  for (const [index, slot] of attempts.entries()) {
    const provider = slot.provider;
    const isPrimary = index === 0;
    const profile = isPrimary ? undefined : settings.profiles?.[provider];
    const resolved = resolveAttemptCredentials(settings, slot, isPrimary);
    if (resolved.skipReason) {
      failures.push(`${provider}${slot.model ? ` (${slot.model})` : ''}: ${resolved.skipReason}`);
      continue;
    }

    const candidate: AiSettings = {
      ...(isPrimary ? settings : {}),
      ...profile,
      provider,
      ...(resolved.baseUrl ? { baseUrl: resolved.baseUrl } : {}),
      ...(resolved.apiKey ? { apiKey: resolved.apiKey } : {}),
      ...(slot.model ? { model: slot.model } : {}),
      ...(slot.webllmModel ? { webllmModel: slot.webllmModel } : {}),
    };
    const attemptKey = JSON.stringify([
      provider,
      modelFor(candidate),
      candidate.baseUrl?.replace(/\/$/, ''),
      candidate.apiKey,
    ]);
    if (attempted.has(attemptKey)) {
      failures.push(`${provider}${candidate.model ? ` (${candidate.model})` : ''}: duplicate attempt skipped`);
      continue;
    }
    attempted.add(attemptKey);
    // Each attempt streams into its own buffer, so a slot that dies mid-sentence
    // takes its partial output with it instead of prefixing the next slot's answer.
    let streamed = '';
    let reasoned = '';
    const attemptOptions: ChatOptions = {
      ...options,
      ...(options.onChunk ? { onChunk: (chunk) => options.onChunk!(stripReasoning((streamed += chunk))) } : {}),
      ...(options.onReasoningChunk
        ? { onReasoningChunk: (chunk) => options.onReasoningChunk!((reasoned += chunk)) }
        : {}),
    };
    try {
      const text = stripReasoning(await completeWithProvider(candidate, messages, attemptOptions));
      if (!text) throw new Error('returned only reasoning, no answer');
      return { text, provider, ...(modelFor(candidate) ? { model: modelFor(candidate) } : {}) };
    } catch (error) {
      // Wipe the dead attempt's text from the caller's view before the next one starts.
      if (streamed) options.onChunk?.('');
      if (reasoned) options.onReasoningChunk?.('');
      const detail = error instanceof Error ? error.message : String(error);
      const label = `${provider}${candidate.model ? ` (${candidate.model})` : ''}${candidate.baseUrl ? ` [${candidate.baseUrl}]` : ''}`;
      failures.push(`${label}: ${detail}`);
      console.warn(`AI fallback ${label} failed; trying the next configured slot.`, error);
    }
  }
  throw new Error(`All configured AI providers failed. ${failures.join(' | ')}`);
}

function completeWithProvider(
  settings: AiSettings,
  messages: ChatMsg[],
  options: ChatOptions = {},
): Promise<string> {
  if (!isDirectChatProvider(settings.provider) && settings.provider !== 'webllm') {
    throw new Error('This catalog entry needs its own OAuth, browser, local-CLI, or native integration. Choose a direct API provider instead.');
  }
  switch (settings.provider) {
    case 'webllm':
      return callWebLlm(settings, messages, options);
    case 'lmstudio':
      return callLmStudio(settings, messages, options);
    case 'anthropic':
      return callAnthropicCompatible(settings, messages, options);
    case 'ollama':
      return callOllama(settings, messages, options);
    case 'gemini':
      return callGemini(settings, messages, options);
    default:
      // The direct free-tier providers use OpenAI-compatible chat completions.
      return callOpenAiCompatible(settings, messages, options);
  }
}

async function callWebLlm(
  settings: AiSettings,
  messages: ChatMsg[],
  options: ChatOptions,
): Promise<string> {
  assertNoImages(messages, 'WebLLM');
  const model = settings.webllmModel ?? DEFAULT_WEBLLM_MODEL;
  const engine = await getWebLlmEngine(model);
  if (options.freshConversation) {
    await engine.resetChat().catch((err) => console.error('WebLLM resetChat failed', err));
  }
  const res = await engine.chat.completions.create({
    messages,
    temperature: options.temperature ?? 0.3,
    ...(options.maxTokens ? { max_tokens: options.maxTokens } : {}),
    // Qwen3/Qwen3.5 think inline by default, spending the token budget before any answer.
    // WebLLM's switch pre-fills an empty <think> block and is Qwen3-only, so gate it by id.
    ...(/qwen3/i.test(model) ? { extra_body: { enable_thinking: false } } : {}),
    stream: true,
  });
  let text = '';
  for await (const chunk of res) {
    const content = chunk.choices?.[0]?.delta?.content;
    if (typeof content === 'string') {
      text += content;
      options.onChunk?.(content);
    }
  }
  text = text.trim();
  if (!text) throw new Error('WebLLM returned an empty response');
  return text;
}

async function callOpenAiCompatible(
  settings: AiSettings,
  messages: ChatMsg[],
  options: ChatOptions,
): Promise<string> {
  const baseUrl = (settings.baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(settings.apiKey ? { Authorization: `Bearer ${settings.apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: settings.model || 'gpt-4o-mini',
      messages: messages.map(({ role, content, images }) =>
        images?.length
          ? {
              role,
              content: [
                { type: 'text', text: content },
                ...images.map((url) => ({ type: 'image_url', image_url: { url } })),
              ],
            }
          : { role, content },
      ),
      temperature: options.temperature ?? 0.3,
      ...(options.maxTokens ? { max_tokens: options.maxTokens } : {}),
      stream: true,
    }),
  });
  if (!res.ok) throw new Error(`OpenAI-compatible API error: ${res.status} ${await res.text()}`);
  if (!res.body) throw new Error('OpenAI-compatible API returned no streaming response body');
  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('text/event-stream')) {
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error('OpenAI-compatible API returned an empty response');
    options.onChunk?.(text);
    return text;
  }
  const text = await readOpenAiSseStream(res, options);
  if (!text) throw new Error('OpenAI-compatible API returned an empty response');
  return text;
}

async function readOpenAiSseStream(res: Response, options: ChatOptions): Promise<string> {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let text = '';
  const handle = (raw: string): void => {
    if (!raw || raw === '[DONE]') return;
    let payload: any;
    try { payload = JSON.parse(raw); } catch { return; }
    const delta = payload.choices?.[0]?.delta;
    const content = delta?.content;
    if (typeof content === 'string') {
      text += content;
      options.onChunk?.(content);
    }
    const reasoningChunk = delta?.reasoning_content ?? delta?.reasoning;
    if (typeof reasoningChunk === 'string') {
      options.onReasoningChunk?.(reasoningChunk);
    }
  };
  const consume = (chunk: string): void => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (line.startsWith('data:')) handle(line.slice(5).trimStart());
    }
  };
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    consume(decoder.decode(value, { stream: true }));
  }
  consume(decoder.decode());
  return text.trim();
}

/**
 * LM Studio's native API exposes a real `reasoning` switch. Its OpenAI
 * compatibility endpoint does not provide a reliable per-request off switch
 * for every local model, so use the native API for this dedicated provider.
 */
async function callLmStudio(settings: AiSettings, messages: ChatMsg[], options: ChatOptions): Promise<string> {
  assertNoImages(messages, 'LM Studio');
  if (!settings.model?.trim()) {
    throw new Error('Choose a model from LM Studio and save it before asking for an explanation.');
  }
  const configuredUrl = (settings.baseUrl || 'http://localhost:1234/v1').replace(/\/$/, '');
  const baseUrl = configuredUrl.replace(/\/v1$/, '');
  const systemMessages = messages.filter((message) => message.role === 'system').map((message) => message.content);
  const turns = messages.filter((message) => message.role !== 'system');
  const latestTurn = turns.at(-1);
  const earlierTurns = turns.slice(0, -1);
  const systemPrompt = [
    ...systemMessages,
    ...(earlierTurns.length
      ? [
          'Conversation so far:',
          ...earlierTurns.map((message) => `${message.role === 'assistant' ? 'Tutor' : 'Student'}: ${message.content}`),
        ]
      : []),
  ].join('\n\n');
  const thinking = settings.lmStudioThinking === true;
  const maxOutputTokens = thinking ? Math.max(options.maxTokens ?? 0, 4096) : options.maxTokens ?? 300;
  const res = await fetch(`${baseUrl}/api/v1/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(settings.apiKey ? { Authorization: `Bearer ${settings.apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: settings.model,
      input: latestTurn?.content ?? '',
      ...(systemPrompt ? { system_prompt: systemPrompt } : {}),
      temperature: options.temperature ?? 0.3,
      max_output_tokens: maxOutputTokens,
      reasoning: thinking ? 'on' : 'off',
      stream: true,
      store: false,
    }),
  });
  if (!res.ok) throw new Error(`LM Studio API error: ${res.status} ${await res.text()}`);
  if (!res.body) throw new Error('LM Studio returned no streaming response body.');

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let eventName = '';
  let dataLines: string[] = [];
  let text = '';
  let finalOutput: Array<{ type?: string; content?: string }> = [];

  const handleEvent = (rawData: string): void => {
    if (!rawData.trim()) return;
    let payload: any;
    try {
      payload = JSON.parse(rawData);
    } catch {
      return;
    }
    const type = payload?.type ?? eventName;
    if (type === 'message.delta' && typeof payload.content === 'string') {
      text += payload.content;
      options.onChunk?.(payload.content);
    } else if (type === 'reasoning.delta' && typeof payload.content === 'string') {
      options.onReasoningChunk?.(payload.content);
    } else if (type === 'chat.end' && Array.isArray(payload.result?.output)) {
      finalOutput = payload.result.output;
    } else if (type === 'error') {
      throw new Error(payload.error?.message || 'LM Studio streaming error');
    }
  };

  const consumeLines = (chunk: string): void => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      } else if (!line.trim() && dataLines.length) {
        handleEvent(dataLines.join('\n'));
        eventName = '';
        dataLines = [];
      }
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    consumeLines(decoder.decode(value, { stream: true }));
  }
  consumeLines(decoder.decode());
  if (dataLines.length) handleEvent(dataLines.join('\n'));
  if (!text && finalOutput.length) {
    const finalMessage = [...finalOutput]
      .reverse()
      .find((item) => item.type === 'message' && item.content?.trim());
    text = finalMessage?.content?.trim() ?? '';
  }
  text = text.trim();
  if (!text) throw new Error('LM Studio returned no final answer.');
  return text;
}

async function callAnthropicCompatible(
  settings: AiSettings,
  messages: ChatMsg[],
  options: ChatOptions,
): Promise<string> {
  const baseUrl = (settings.baseUrl || 'https://api.anthropic.com').replace(/\/$/, '');
  const system = messages
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n\n');
  const turns = messages.filter((m) => m.role !== 'system');
  const res = await fetch(`${baseUrl}/v1/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
      ...(settings.apiKey ? { 'x-api-key': settings.apiKey } : {}),
    },
    body: JSON.stringify({
      model: settings.model || 'claude-3-5-haiku-latest',
      max_tokens: options.maxTokens ?? 300,
      ...(system ? { system } : {}),
      messages: turns.map(({ role, content, images }) => ({
        role,
        content: images?.length
          ? [
              ...images.map((url) => {
                const { mime, data } = splitDataUrl(url);
                return { type: 'image', source: { type: 'base64', media_type: mime, data } };
              }),
              { type: 'text', text: content },
            ]
          : content,
      })),
      stream: true,
    }),
  });
  if (!res.ok) throw new Error(`Anthropic-compatible API error: ${res.status} ${await res.text()}`);
  if (!res.body) throw new Error('Anthropic-compatible API returned no streaming response body');
  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('text/event-stream')) {
    const data = await res.json();
    const text = data.content?.[0]?.text?.trim();
    if (!text) throw new Error('Anthropic-compatible API returned an empty response');
    options.onChunk?.(text);
    return text;
  }
  const text = await readAnthropicSseStream(res, options);
  if (!text) throw new Error('Anthropic-compatible API returned an empty response');
  return text;
}

async function readAnthropicSseStream(res: Response, options: ChatOptions): Promise<string> {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let text = '';
  const handle = (raw: string): void => {
    if (!raw || raw === '[DONE]') return;
    let payload: any;
    try { payload = JSON.parse(raw); } catch { return; }
    if (payload.type === 'content_block_delta' && payload.delta?.type === 'text_delta' && typeof payload.delta.text === 'string') {
      text += payload.delta.text;
      options.onChunk?.(payload.delta.text);
    } else if (payload.type === 'error') {
      throw new Error(payload.error?.message || 'Anthropic streaming error');
    }
  };
  const consume = (chunk: string): void => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (line.startsWith('data:')) handle(line.slice(5).trimStart());
    }
  };
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    consume(decoder.decode(value, { stream: true }));
  }
  consume(decoder.decode());
  return text.trim();
}

async function callOllama(settings: AiSettings, messages: ChatMsg[], options: ChatOptions): Promise<string> {
  const baseUrl = (settings.baseUrl || 'http://localhost:11434').replace(/\/$/, '');
  const res = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: settings.model || 'llama3.2',
      messages: messages.map(({ role, content, images }) => ({
        role,
        content,
        ...(images?.length ? { images: images.map((url) => splitDataUrl(url).data) } : {}),
      })),
      stream: true,
    }),
  });
  if (!res.ok) throw new Error(`Ollama API error: ${res.status} ${await res.text()}`);
  if (!res.body) throw new Error('Ollama returned no streaming response body');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let text = '';
  const handle = (line: string): void => {
    if (!line.trim()) return;
    let data: any;
    try { data = JSON.parse(line); } catch { return; }
    const content = data.message?.content;
    if (typeof content === 'string') {
      text += content;
      options.onChunk?.(content);
    }
    const reasoning = data.message?.thinking;
    if (typeof reasoning === 'string') options.onReasoningChunk?.(reasoning);
    if (data.error) throw new Error(data.error);
  };
  const consume = (chunk: string): void => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) handle(line);
  };
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    consume(decoder.decode(value, { stream: true }));
  }
  consume(decoder.decode());
  if (buffer.trim()) handle(buffer);
  text = text.trim();
  if (!text) throw new Error('Ollama returned an empty response');
  return text;
}

async function callGemini(
  settings: AiSettings,
  messages: ChatMsg[],
  options: ChatOptions,
): Promise<string> {
  if (!settings.apiKey?.trim()) {
    throw new Error('Gemini requires an API key. Please configure one in AI settings.');
  }
  const configuredUrl = (settings.baseUrl || 'https://generativelanguage.googleapis.com').replace(/\/$/, '');
  const model = settings.model || 'gemini-2.5-flash';
  const cleanModel = model.replace(/^models\//, '');

  const systemMessages = messages.filter((m) => m.role === 'system').map((m) => m.content);
  const systemInstruction = systemMessages.length
    ? { parts: [{ text: systemMessages.join('\n\n') }] }
    : undefined;

  const turns = messages.filter((m) => m.role !== 'system');
  const contents = turns.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [
      { text: m.content },
      ...(m.images ?? []).map((url) => {
        const { mime, data } = splitDataUrl(url);
        return { inlineData: { mimeType: mime, data } };
      }),
    ],
  }));

  const url = `${configuredUrl}/v1beta/models/${encodeURIComponent(cleanModel)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(settings.apiKey.trim())}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      contents,
      ...(systemInstruction ? { systemInstruction } : {}),
      generationConfig: {
        temperature: options.temperature ?? 0.3,
        ...(options.maxTokens ? { maxOutputTokens: options.maxTokens } : {}),
      },
    }),
  });

  if (!res.ok) {
    let errorDetail = '';
    try {
      const errorJson = await res.json();
      errorDetail = errorJson.error?.message || JSON.stringify(errorJson);
    } catch {
      errorDetail = await res.text().catch(() => '');
    }
    throw new Error(`Gemini API error (${res.status}): ${errorDetail || res.statusText}`);
  }
  if (!res.body) throw new Error('Gemini returned no streaming response body');
  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('text/event-stream')) {
    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) throw new Error('Gemini returned an empty response');
    options.onChunk?.(text);
    return text;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let text = '';
  const handle = (raw: string): void => {
    if (!raw || raw === '[DONE]') return;
    let data: any;
    try { data = JSON.parse(raw); } catch { return; }
    const chunk = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof chunk === 'string') {
      text += chunk;
      options.onChunk?.(chunk);
    }
    const blockReason = data.candidates?.[0]?.finishReason;
    if (blockReason && blockReason !== 'STOP') throw new Error(`Gemini response stopped with reason: ${blockReason}`);
    if (data.error?.message) throw new Error(data.error.message);
  };
  const consume = (chunk: string): void => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) if (line.startsWith('data:')) handle(line.slice(5).trimStart());
  };
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    consume(decoder.decode(value, { stream: true }));
  }
  consume(decoder.decode());
  if (buffer.trim()) handle(buffer.trim());
  text = text.trim();
  if (!text) throw new Error('Gemini returned an empty response');
  return text;
}
