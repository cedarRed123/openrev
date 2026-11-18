import type { AiSettings } from '../settings';
import { type ChatMsg, chatComplete, modelFor } from './chat';
import { isDirectChatProvider } from '../settings';
import { catalogProvider } from '../config/providers/omnirouteCatalog';

export interface ExplainRequest {
  chapterTitle: string;
  sectionTitle: string;
  instructions?: string;
  prompt: string;
  userAnswer: string;
  correctAnswers: string[];
  fallbackExplanation: string;
  /** Drives whether the tutor corrects the answer or builds on it. */
  wasCorrect: boolean;
}

export interface ExplainResult {
  text: string;
  source: 'ai' | 'fallback';
  error?: string;
  /** The provider that actually answered, which differs from the active one after a fallback. */
  provider?: AiSettings['provider'];
  model?: string;
}

/** System prompt shared by the one-shot explanation and the follow-up chat thread. */
export function tutorSystemPrompt(req: ExplainRequest): string {
  const intro =
    `You are a concise medical terminology tutor helping a student studying "${req.chapterTitle}" ` +
    `(section: ${req.sectionTitle}). ` +
    (req.instructions
      ? `Follow this section's teaching plan: ${req.instructions} `
      : 'Use the built-in rationale as the authoritative source for this question. ');
  if (req.wasCorrect) {
    return (
      intro +
      `The student answered this fill-in-the-blank question correctly. In 2-4 sentences, confirm ` +
      `briefly why the answer is right by naming the Greek/Latin roots or rules it relies on, then add ` +
      `one detail that deepens their understanding — a related term, a common look-alike they could ` +
      `confuse it with, or the literal sense of the root. Do not invent a mistake they did not make.`
    );
  }
  return (
    intro +
    `The student answered a fill-in-the-blank question incorrectly. ` +
    `Explain in 2-4 sentences, plainly, why their answer is wrong and how the correct answer follows ` +
    `from Greek/Latin root rules. Be encouraging but direct, and do not just restate the correct answer ` +
    `without explaining the reasoning.`
  );
}

/** The question, the accepted answers and what the student typed, as a user turn. */
export function questionContext(req: ExplainRequest): string {
  return (
    `Question: ${req.prompt}\n` +
    `Correct answer: ${req.correctAnswers.join(' / ')}\n` +
    `Student's answer: "${req.userAnswer}" (${req.wasCorrect ? 'correct' : 'incorrect'})\n` +
    `Background rationale you may paraphrase: ${req.fallbackExplanation}`
  );
}

function buildMessages(req: ExplainRequest): ChatMsg[] {
  return [
    { role: 'system', content: tutorSystemPrompt(req) },
    { role: 'user', content: questionContext(req) },
  ];
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/**
 * Which model string the active provider would use. Prefer `ExplainResult.model`
 * when there is one: that names the slot that actually answered.
 */
export const activeModel = modelFor;

export async function explainAnswer(
  settings: AiSettings,
  req: ExplainRequest,
  onChunk?: (chunk: string) => void,
  onReasoningChunk?: (chunk: string) => void,
): Promise<ExplainResult> {
  if (settings.provider === 'none') {
    return { text: req.fallbackExplanation, source: 'fallback' };
  }
  try {
    // Every explanation is an independent one-shot Q&A, never a continuation of
    // whatever WebLLM's shared engine last answered — never reuse its cache here.
    const result = await chatComplete(settings, buildMessages(req), {
      temperature: 0.3,
      maxTokens: 300,
      freshConversation: true,
      onChunk,
      onReasoningChunk,
    });
    return {
      text: result.text,
      source: 'ai',
      provider: result.provider,
      ...(result.model ? { model: result.model } : {}),
    };
  } catch (err) {
    console.error('AI explanation failed, falling back to built-in explanation', err);
    return { text: req.fallbackExplanation, source: 'fallback', error: errorMessage(err) };
  }
}


export async function fetchAvailableModels(settings: AiSettings): Promise<string[]> {
  try {
    const baseUrl = (settings.baseUrl || defaultBaseUrl(settings.provider)).replace(/\/$/, '');
    const catalog = catalogProvider(settings.provider);
    const manualOpenAiCompatible = catalog?.category.startsWith('API Key Providers') && !!settings.baseUrl?.trim();
    if (!isDirectChatProvider(settings.provider) && !manualOpenAiCompatible) {
      throw new Error('This catalog provider has no direct OpenAI-compatible endpoint configured for this app.');
    }
    // Direct providers and explicitly configured API-key catalog providers use this shape.
    const isOpenAiCompatible =
      (isDirectChatProvider(settings.provider) && !['anthropic', 'ollama', 'gemini', 'none', 'webllm'].includes(settings.provider)) ||
      (manualOpenAiCompatible && settings.provider !== 'anthropic' && settings.provider !== 'gemini');
    
    if (isOpenAiCompatible) {
      const res = await fetch(`${baseUrl}/models`, {
        headers: settings.apiKey ? { Authorization: `Bearer ${settings.apiKey}` } : {},
      });
      if (!res.ok) throw new Error(`Could not list models: ${res.status} ${await res.text()}`);
      const data = await res.json();
      const ids: string[] = (data.data ?? []).map((m: { id: string }) => m.id);
      return ids.sort();
    }
    if (settings.provider === 'anthropic') {
      const res = await fetch(`${baseUrl}/v1/models`, {
        headers: {
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
          ...(settings.apiKey ? { 'x-api-key': settings.apiKey } : {}),
        },
      });
      if (!res.ok) throw new Error(`Could not list models: ${res.status} ${await res.text()}`);
      const data = await res.json();
      const ids: string[] = (data.data ?? []).map((m: { id: string }) => m.id);
      return ids;
    }
    if (settings.provider === 'ollama') {
      const res = await fetch(`${baseUrl}/api/tags`);
      if (!res.ok) throw new Error(`Could not list models: ${res.status} ${await res.text()}`);
      const data = await res.json();
      const names: string[] = (data.models ?? []).map((m: { name: string }) => m.name);
      return names.sort();
    }
    if (settings.provider === 'gemini') {
      if (!settings.apiKey?.trim()) {
        throw new Error('Enter an API key first to fetch Gemini models.');
      }
      const res = await fetch(`${baseUrl}/v1beta/models?key=${encodeURIComponent(settings.apiKey.trim())}`);
      if (!res.ok) throw new Error(`Could not list Gemini models: ${res.status} ${await res.text()}`);
      const data = await res.json();
      const rawModels: { name: string; supportedGenerationMethods?: string[] }[] = data.models ?? [];
      const ids = rawModels
        .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
        .map((m) => m.name.replace(/^models\//, ''))
        .filter((name) => !name.includes('embedding') && !name.includes('aqa'));
      return ids.sort();
    }
    throw new Error('This provider has no model list to fetch');
  } catch (err) {
    if (settings.provider === 'lmstudio' && err instanceof TypeError) {
      throw new Error('LM Studio cannot be reached from this browser. Start its local server and enable CORS in Developer → Server Settings.');
    }
    if (settings.provider === 'ollama' && err instanceof TypeError) {
      throw new Error('Ollama cannot be reached from this browser. Start Ollama and allow this site with OLLAMA_ORIGINS.');
    }
    throw err;
  }
}


function defaultBaseUrl(provider: AiSettings['provider']): string {
  if (provider === 'anthropic') return 'https://api.anthropic.com';
  if (provider === 'gemini') return 'https://generativelanguage.googleapis.com';
  if (provider === 'ollama') return 'http://localhost:11434';
  if (provider === 'lmstudio') return 'http://localhost:1234/v1';
  return 'https://api.openai.com/v1';
}

