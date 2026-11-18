// Exercise provider selection and fallback credentials without making provider requests.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import * as catalog from '../src/config/providers/omnirouteCatalog.ts';

const source = await readFile(new URL('../src/settings.ts', import.meta.url), 'utf8');
const compiled = ts.transpile(source, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 });
const state = new Map();
const localStorage = { getItem: key => state.get(key) ?? null, setItem: (key, value) => state.set(key, value) };
const settingsModule = {};
new Function('require', 'exports', 'localStorage', compiled)(() => catalog, settingsModule, localStorage);
const {
  AI_PROVIDER_DEFAULTS, _resolveAttemptCredentialsSelfCheck, getAiSettings, isAvailableAiProvider,
  resolveAttemptCredentials, setAiSettings,
} = settingsModule;

_resolveAttemptCredentialsSelfCheck();
const expectedCatalog = ['anthropic', 'cerebras', 'gemini', 'groq', 'huggingface', 'mistral', 'nvidia', 'openai', 'openrouter'];
assert.deepEqual(catalog.OMNIROUTE_CATALOG.filter(({ id }) => isAvailableAiProvider(id)).map(({ id }) => id).sort(), expectedCatalog);
for (const id of ['none', 'webllm', 'ollama', 'lmstudio', 'custom', 'custom_personal']) assert.ok(isAvailableAiProvider(id));
for (const id of ['oneminai', '360ai', 'pollinations']) assert.ok(!isAvailableAiProvider(id));

state.set('frev-quiz-ai-settings', JSON.stringify({
  provider: 'pollinations',
  baseUrl: 'https://removed.example/v1',
  fallbackProviders: [{ provider: 'openrouter' }, { provider: 'pollinations' }, { provider: 'custom_personal' }],
  apiKeys: [
    { id: 'retained', provider: 'pollinations', apiKey: 'existing-key' },
    { id: 'endpoint', provider: 'custom_personal', apiKey: '', baseUrl: 'https://custom.example/v1' },
  ],
}));
const loaded = getAiSettings();
assert.equal(loaded.provider, 'none');
assert.equal(loaded.baseUrl, undefined, 'a removed provider does not lend its endpoint to another provider');
assert.deepEqual(loaded.fallbackProviders.map(({ provider }) => provider), ['openrouter', 'custom_personal']);
assert.ok(loaded.apiKeys.some(({ id }) => id === 'retained'), 'hiding a provider preserves its saved credentials');

setAiSettings({ ...loaded, provider: 'openai', apiKeys: [
  ...loaded.apiKeys,
  { id: 'openai-key', provider: 'openai', apiKey: 'secret-test-key' },
  { id: 'groq-key', provider: 'groq', apiKey: 'groq-test-key' },
] });
const saved = getAiSettings();
assert.equal(resolveAttemptCredentials(saved, { provider: 'groq', keyId: 'openai-key' }, false).apiKey, 'groq-test-key');
assert.equal(resolveAttemptCredentials(saved, { provider: 'groq' }, false).baseUrl, AI_PROVIDER_DEFAULTS.groq.baseUrl);
assert.ok(resolveAttemptCredentials(saved, { provider: 'groq', baseUrl: 'https://other.example/v1' }, false).skipReason);
assert.equal(resolveAttemptCredentials(saved, { provider: 'groq', baseUrl: 'https://other.example/v1', keyId: 'groq-key' }, false).apiKey, 'groq-test-key');
assert.equal(resolveAttemptCredentials(saved, { provider: 'custom_personal' }, false).baseUrl, 'https://custom.example/v1');
assert.ok(resolveAttemptCredentials(saved, { provider: 'custom' }, false).skipReason);
console.log('Curated AI providers, saved fallbacks, and provider-specific credentials passed.');
