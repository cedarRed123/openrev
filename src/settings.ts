import { OMNIROUTE_PROVIDER_IDS } from './config/providers/omnirouteCatalog';

/** A catalog ID or a built-in local provider ID. */
export type AiProviderKind = string;

export interface GlobalApiKey {
  id: string;
  provider: AiProviderKind;
  label?: string;
  apiKey: string;
  baseUrl?: string;
}

/** Credentials and endpoint settings belong to one provider, never to the provider picker itself. */
export interface AiFallback {
  /** Provider profile to try for this slot. Duplicate provider IDs are allowed. */
  provider: AiProviderKind;
  /** Optional model override for this slot; blank means use the provider profile's model. */
  model?: string;
  /** WebLLM has a separate model field from API providers. */
  webllmModel?: string;
  /** Optional custom endpoint / base URL override for this slot. */
  baseUrl?: string;
  /** Optional API key override for this slot. */
  apiKey?: string;
  /** Optional reference to a saved GlobalApiKey. */
  keyId?: string;
}

export type AiProviderProfile = Omit<AiSettings, 'provider' | 'profiles' | 'fallbackProviders' | 'fallbackProviderIds' | 'apiKeys'>;

export interface AiSettings {
  provider: AiProviderKind;
  baseUrl?: string;
  apiKey?: string;
  model?: string;
  webllmModel?: string;
  /** LM Studio native API reasoning is off unless the learner opts in. */
  lmStudioThinking?: boolean;
  /** Retains a separate profile for every provider while `provider` selects the active one. */
  profiles?: Record<string, AiProviderProfile>;
  /** Ordered provider/model slots to try after the active provider fails. */
  fallbackProviders?: AiFallback[];
  /** Legacy provider-only fallback storage; read for migration, never used by new UI. */
  fallbackProviderIds?: string[];
  /** Global API keys and custom endpoints saved across providers. */
  apiKeys?: GlobalApiKey[];
}

const STORAGE_KEY = 'frev-quiz-ai-settings';
const DEFAULTS: AiSettings = { provider: 'none' };
const BUILT_IN_PROVIDERS = new Set(['none', 'webllm', 'ollama', 'lmstudio', 'custom']);
const DIRECT_CHAT_PROVIDERS = new Set([
  'openai', 'anthropic', 'gemini', 'ollama', 'lmstudio', 'openrouter', 'groq',
  'huggingface', 'cerebras', 'nvidia', 'mistral', 'custom',
]);

export const AI_PROVIDER_DEFAULTS: Record<string, { baseUrl: string; model: string }> = {
  custom: { baseUrl: '', model: 'gpt-4o-mini' },
  gemini: { baseUrl: 'https://generativelanguage.googleapis.com', model: 'gemini-2.5-flash' },
  openai: { baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  anthropic: { baseUrl: 'https://api.anthropic.com', model: 'claude-haiku-5-5' },
  ollama: { baseUrl: 'http://localhost:11434', model: 'llama3.2' },
  lmstudio: { baseUrl: 'http://localhost:1234/v1', model: '' },
  openrouter: { baseUrl: 'https://openrouter.ai/api/v1', model: 'openrouter/free' },
  groq: { baseUrl: 'https://api.groq.com/openai/v1', model: 'openai/gpt-oss-20b' },
  huggingface: { baseUrl: 'https://router.huggingface.co/v1', model: 'deepseek-ai/DeepSeek-R1:fastest' },
  cerebras: { baseUrl: 'https://api.cerebras.ai/v1', model: 'gpt-oss-120b' },
  nvidia: { baseUrl: 'https://integrate.api.nvidia.com/v1', model: 'meta/llama-3.3-70b-instruct' },
  mistral: { baseUrl: 'https://api.mistral.ai/v1', model: 'mistral-small-latest' },
};

export function getAiSettings(): AiSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULTS };
    const stored = JSON.parse(raw) as Partial<AiSettings>;
    const provider = isAvailableAiProvider(stored.provider) ? stored.provider : 'none';
    const storedProfiles = isProfileMap(stored.profiles) ? stored.profiles : {};
    const profiles = Object.fromEntries(
      Object.entries(storedProfiles).map(([id, profile]) => [id, profileFrom({ provider: id, ...profile })]),
    );
    const activeProfile = profiles[provider] ?? (provider === stored.provider ? profileFrom(stored) : {});
    const apiKeys = migrateLegacyApiKeys(stored, storedProfiles);
    return {
      ...DEFAULTS,
      ...activeProfile,
      provider,
      profiles,
      fallbackProviders: sanitizeFallbacks(stored.fallbackProviders ?? stored.fallbackProviderIds),
      apiKeys,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function setAiSettings(settings: AiSettings): void {
  const current = getAiSettings();
  const profiles = {
    ...current.profiles,
    ...(isProfileMap(settings.profiles) ? settings.profiles : {}),
    [settings.provider]: profileFrom(settings),
  };
  const fallbackProviders = sanitizeFallbacks(
    settings.fallbackProviders ?? settings.fallbackProviderIds ?? current.fallbackProviders ?? current.fallbackProviderIds,
  );
  const apiKeys = sanitizeApiKeys(settings.apiKeys ?? current.apiKeys);
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      ...profileFrom(settings),
      provider: settings.provider,
      profiles,
      fallbackProviders,
      apiKeys,
    }),
  );
}

export const LAST_AI_PROVIDER_KEY = 'frev-quiz-ai-last-enabled-provider';

/** Settings for chat: when AI is switched off (`none`), chat still runs on the last enabled provider plus fallbacks. */
export function getChatAiSettings(): AiSettings {
  const settings = getAiSettings();
  if (settings.provider !== 'none') return settings;
  const last = localStorage.getItem(LAST_AI_PROVIDER_KEY);
  if (!isAvailableAiProvider(last) || last === 'none') return settings;
  return { ...settings, ...settings.profiles?.[last], provider: last };
}

/** Retrieves one provider's saved profile without changing the active provider. */
export function getAiSettingsForProvider(provider: AiProviderKind): AiSettings {
  const settings = getAiSettings();
  return { provider, ...(settings.profiles?.[provider] ?? (settings.provider === provider ? profileFrom(settings) : {})) };
}

function profileFrom(settings: Partial<AiSettings>): AiProviderProfile {
  const {
    provider: _provider,
    apiKey: _apiKey,
    profiles: _profiles,
    fallbackProviderIds: _fallbackProviderIds,
    fallbackProviders: _fallbackProviders,
    apiKeys: _apiKeys,
    ...profile
  } = settings;
  return profile;
}

/** Move old per-provider keys into the shared key store while preserving their profiles. */
function migrateLegacyApiKeys(
  stored: Partial<AiSettings>,
  profiles: Record<string, AiProviderProfile>,
): GlobalApiKey[] {
  const keys = sanitizeApiKeys(stored.apiKeys);
  const add = (provider: unknown, apiKey: unknown): void => {
    if (typeof provider !== 'string' || !isProvider(provider) || typeof apiKey !== 'string' || !apiKey.trim()) return;
    if (!keys.some((key) => key.provider === provider && key.apiKey === apiKey.trim())) {
      keys.push({ id: `migrated_${provider}`, provider, apiKey: apiKey.trim() });
    }
  };

  add(stored.provider, stored.apiKey);
  for (const [provider, profile] of Object.entries(profiles)) add(provider, profile.apiKey);
  return keys;
}

function isProvider(value: unknown): value is AiProviderKind {
  return (
    typeof value === 'string' &&
    (BUILT_IN_PROVIDERS.has(value) || OMNIROUTE_PROVIDER_IDS.has(value) || /^custom_[a-z0-9-]+$/i.test(value))
  );
}

/** Prefix for user-defined custom endpoints, stored as global key entries. */
export const CUSTOM_ENDPOINT_PREFIX = 'custom_';

/** 'custom' and every saved nicknamed custom endpoint. Key optional, URL required. */
export function isCustomEndpointProvider(provider: string): boolean {
  return provider === 'custom' || provider.startsWith(CUSTOM_ENDPOINT_PREFIX);
}

function isProfileMap(value: unknown): value is Record<string, AiProviderProfile> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function isDirectChatProvider(provider: string): boolean {
  return DIRECT_CHAT_PROVIDERS.has(provider) || provider.startsWith(CUSTOM_ENDPOINT_PREFIX);
}

export function isAvailableAiProvider(value: unknown): value is AiProviderKind {
  return isProvider(value) && (value === 'none' || value === 'webllm' || isDirectChatProvider(value));
}

export function findGlobalApiKey(
  settings: AiSettings,
  provider: string,
  keyId?: string,
): GlobalApiKey | undefined {
  const keys = settings.apiKeys?.filter((k) => k.provider === provider) ?? [];
  const named = keys.find((key) => key.id === keyId);
  return named ?? keys.find((key) => key.apiKey.trim() || (isCustomEndpointProvider(provider) && key.baseUrl?.trim()));
}

function sameEndpointOrigin(left: string, right: string | undefined): boolean {
  try {
    return !!right && new URL(left).origin === new URL(right).origin;
  } catch {
    return false;
  }
}

/** Merges slot overrides, per-provider profile, active profile, and global keys. */
export function resolveAttemptCredentials(
  settings: AiSettings,
  slot: AiFallback | { provider: AiProviderKind },
  isPrimary: boolean,
): { apiKey?: string; baseUrl?: string; skipReason?: string } {
  const provider = slot.provider;
  const profile = isPrimary ? undefined : settings.profiles?.[provider];
  const keyId = 'keyId' in slot ? slot.keyId : undefined;
  const matchingKey = findGlobalApiKey(settings, provider, keyId);
  const slotApiKey = 'apiKey' in slot ? slot.apiKey : undefined;
  const slotBaseUrl = 'baseUrl' in slot ? slot.baseUrl : undefined;

  const apiKey =
    slotApiKey ||
    matchingKey?.apiKey ||
    profile?.apiKey ||
    (isPrimary ? settings.apiKey : undefined);
  const baseUrl =
    slotBaseUrl ||
    matchingKey?.baseUrl ||
    profile?.baseUrl ||
    (isPrimary ? settings.baseUrl : undefined) ||
    AI_PROVIDER_DEFAULTS[provider]?.baseUrl;

  const requiresKey = provider !== 'webllm' && provider !== 'ollama' && provider !== 'lmstudio';
  if (!isPrimary && requiresKey && !isCustomEndpointProvider(provider) && !apiKey?.trim()) {
    return { skipReason: 'no saved profile or API key' };
  }
  if (isCustomEndpointProvider(provider) && !baseUrl?.trim()) {
    return { skipReason: 'custom endpoint requires a base URL on this slot or in global keys' };
  }
  const explicitlySelectedKey = slotApiKey || (keyId && matchingKey?.id === keyId);
  const keyEndpoint = matchingKey?.baseUrl || profile?.baseUrl || AI_PROVIDER_DEFAULTS[provider]?.baseUrl;
  if (!isPrimary && slotBaseUrl && apiKey && !explicitlySelectedKey && !sameEndpointOrigin(slotBaseUrl, keyEndpoint)) {
    return { skipReason: 'select a saved key explicitly for the custom endpoint' };
  }

  return {
    ...(apiKey?.trim() ? { apiKey: apiKey.trim() } : {}),
    ...(baseUrl?.trim() ? { baseUrl: baseUrl.trim() } : {}),
  };
}

/** ponytail: smallest runnable check; run with node --experimental-vm-modules if wired later */
export function _resolveAttemptCredentialsSelfCheck(): void {
  const settings: AiSettings = {
    provider: 'openai',
    apiKeys: [
      { id: 'k1', provider: 'openai', apiKey: 'global-key', baseUrl: 'https://global.example/v1' },
    ],
    fallbackProviders: [{ provider: 'custom', baseUrl: 'https://slot.example/v1', model: 'm' }],
  };
  const primary = resolveAttemptCredentials(settings, { provider: 'openai' }, true);
  if (primary.apiKey !== 'global-key') throw new Error('primary should inherit global key');
  const custom = resolveAttemptCredentials(settings, { provider: 'custom', baseUrl: 'https://slot.example/v1' }, false);
  if (custom.skipReason || custom.baseUrl !== 'https://slot.example/v1') {
    throw new Error('custom slot should keep its endpoint');
  }
  const missingCustom = resolveAttemptCredentials(settings, { provider: 'custom' }, false);
  if (!missingCustom.skipReason) throw new Error('custom without URL should skip');
  const named = resolveAttemptCredentials(
    {
      ...settings,
      apiKeys: [{ id: 'k2', provider: 'custom_abc', apiKey: '', baseUrl: 'https://named.example/v1' }],
    },
    { provider: 'custom_abc' },
    false,
  );
  if (named.skipReason || named.baseUrl !== 'https://named.example/v1') {
    throw new Error('named custom endpoint should resolve its global URL without a key');
  }
}

function sanitizeFallbacks(value: unknown): AiFallback[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((raw): AiFallback[] => {
    const entry = typeof raw === 'string' ? { provider: raw } : raw;
    if (!entry || typeof entry !== 'object') return [];
    const provider = (entry as { provider?: unknown }).provider;
    if (!isAvailableAiProvider(provider) || provider === 'none') return [];
    const model = (entry as { model?: unknown }).model;
    const webllmModel = (entry as { webllmModel?: unknown }).webllmModel;
    const baseUrl = (entry as { baseUrl?: unknown }).baseUrl;
    const apiKey = (entry as { apiKey?: unknown }).apiKey;
    const keyId = (entry as { keyId?: unknown }).keyId;
    return [{
      provider,
      ...(typeof model === 'string' && model.trim() ? { model: model.trim() } : {}),
      ...(typeof webllmModel === 'string' && webllmModel.trim() ? { webllmModel: webllmModel.trim() } : {}),
      ...(typeof baseUrl === 'string' && baseUrl.trim() ? { baseUrl: baseUrl.trim() } : {}),
      ...(typeof apiKey === 'string' && apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
      ...(typeof keyId === 'string' && keyId.trim() ? { keyId: keyId.trim() } : {}),
    }];
  });
}

export function sanitizeApiKeys(value: unknown): GlobalApiKey[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((raw): GlobalApiKey[] => {
    if (!raw || typeof raw !== 'object') return [];
    const entry = raw as Partial<GlobalApiKey>;
    if (typeof entry.provider !== 'string' || !isProvider(entry.provider)) return [];
    const apiKey = typeof entry.apiKey === 'string' ? entry.apiKey.trim() : '';
    const id = typeof entry.id === 'string' && entry.id.trim() ? entry.id.trim() : `key_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const label = typeof entry.label === 'string' && entry.label.trim() ? entry.label.trim() : undefined;
    const baseUrl = typeof entry.baseUrl === 'string' && entry.baseUrl.trim() ? entry.baseUrl.trim() : undefined;
    return [{
      id,
      provider: entry.provider,
      apiKey,
      ...(label ? { label } : {}),
      ...(baseUrl ? { baseUrl } : {}),
    }];
  });
}
