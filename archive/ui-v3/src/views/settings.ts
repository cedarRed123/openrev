/**
 * AI settings (#/settings): which AI model explains answers, fallback providers, API keys and custom
 * endpoints. Behaviour is carried over unchanged (same settings keys, same account sync); only the
 * markup and layout are new: a sign, then one panel per topic.
 */
import type { User } from 'firebase/auth';
import { fetchAvailableModels } from '../ai/explain';
import {
  DEFAULT_WEBLLM_MODEL,
  getGpuAdapterInfo,
  getStorageUsage,
  getWebLlmEngine,
  requestPersistentStorage,
} from '../ai/webllm';
import { describeWebLlmModel, listWebLlmModels } from '../ai/webllmModels';
import { saveRemoteAiSettings } from '../aiSettingsSync';
import { escapeHtml } from '../dom';
import {
  type AiFallback,
  type AiProviderKind,
  type AiSettings,
  type GlobalApiKey,
  CUSTOM_ENDPOINT_PREFIX,
  findGlobalApiKey,
  getAiSettings,
  getAiSettingsForProvider,
  setAiSettings,
} from '../settings';
import { watchWebLlmProgress, webLlmProgressHtml } from './webllmProgress';
import { type CatalogProvider, OMNIROUTE_CATALOG, catalogProvider } from '../config/providers/omnirouteCatalog';
import { isDirectChatProvider } from '../settings';
import './settings.css';

/** Draws the form and returns its save: resolves true once the settings are stored and synced. Nothing is stored before that. */
export function renderSettings(root: HTMLElement, user: User): () => Promise<boolean> {
  const settings = getAiSettings();
  const catalogGroups = new Map<string, CatalogProvider[]>();
  for (const provider of OMNIROUTE_CATALOG) {
    if (provider.id === 'ollama' || provider.id === 'lmstudio') continue;
    const group = catalogGroups.get(provider.category) ?? [];
    group.push(provider);
    catalogGroups.set(provider.category, group);
  }
  const catalogOptions = [...catalogGroups.entries()]
    .map(([category, providers]) => `
      <optgroup label="${escapeHtml(`${category} (${providers.length})`)}">
        ${providers.map((provider) => `<option value="${escapeHtml(provider.id)}">${escapeHtml(provider.name)}</option>`).join('')}
      </optgroup>`)
    .join('');

  // Saved nicknamed endpoints appear as their own providers in every picker.
  const customEndpointOptgroup = (keys: GlobalApiKey[], selected?: string): string => {
    const endpoints = keys.filter((k) => k.provider.startsWith(CUSTOM_ENDPOINT_PREFIX));
    if (!endpoints.length) return '';
    return `<optgroup label="Custom endpoints">${endpoints
      .map(
        (k) =>
          `<option value="${escapeHtml(k.provider)}"${k.provider === selected ? ' selected' : ''}>${escapeHtml(
            k.label?.trim() || k.baseUrl || k.provider,
          )}</option>`,
      )
      .join('')}</optgroup>`;
  };

  const buildProviderOptions = (keys: GlobalApiKey[]): string => `
    <option value="none">None (built-in explanations only)</option>
    <optgroup label="Local & Custom">
      <option value="webllm">Small model in your browser (WebLLM, no key needed)</option>
      <option value="custom">Custom endpoint (OpenAI-compatible)</option>
      <option value="ollama">Ollama (local)</option>
      <option value="lmstudio">LM Studio (local)</option>
    </optgroup>
    ${customEndpointOptgroup(keys)}
    ${catalogOptions}
  `;
  const providerHtml = buildProviderOptions(settings.apiKeys ?? []);

  root.innerHTML = `
    <div class="view ai">
      <header class="sign">
        <div>
          <a href="#/" class="backlink">&larr; Back</a>
          <h1>AI explanation settings</h1>
          <p>When you check an answer, the app can ask an AI model to explain why it is right or wrong. None of this is
          required: without it you'll just see the built-in explanation for each question. Saved settings
          sync to your account, so they follow you to any device you sign in on.</p>
        </div>
      </header>
      <div class="grid">
        <section class="panel col-5 ai-main" aria-labelledby="ai-provider-title">
          <div class="panel-head"><h2 id="ai-provider-title">Provider</h2></div>
          <div class="form-row">
            <label for="provider">Active provider</label>
            <select id="provider" class="picker">
              ${providerHtml}
            </select>
          </div>
          <div id="provider-fields" class="col"></div>
        </section>
        <section class="panel col-7" aria-labelledby="ai-fallback-title">
          <div class="panel-head"><h2 id="ai-fallback-title">Fallback providers</h2></div>
          <p class="help">If the active provider fails, the app tries these provider/model slots in order. You can add custom endpoints per slot. Direct API providers use their saved profile or global keys, while unsupported catalog entries are retained for future integrations.</p>
          <div id="fallback-list" class="col"></div>
        </section>
        <section class="panel" aria-labelledby="ai-keys-title">
          <div class="panel-head"><h2 id="ai-keys-title">Global API keys</h2></div>
          <p class="help">Every provider has its own box below. Type a key into a box and it applies to that provider whenever it runs, primary or fallback. Boxes are greyed out until they hold a key.</p>
          <div id="global-key-list"></div>
        </section>
        <section class="panel" aria-labelledby="ai-endpoints-title">
          <div class="panel-head"><h2 id="ai-endpoints-title">Custom endpoints</h2></div>
          <p class="help">Add nicknamed OpenAI-compatible endpoints (vLLM, LiteLLM, proxies, self-hosted). Each one shows up as its own entry in the provider dropdown and the fallback providers list above.</p>
          <div id="endpoint-list" class="col"></div>
        </section>
      </div>
      <div class="panel panel--sign ai-save">
        <button id="save" type="button" class="button button--signal button--large">Save changes</button>
        <p id="saved-msg" class="callout callout--good" role="status" aria-live="polite" hidden></p>
      </div>
    </div>
  `;

  const providerSelect = root.querySelector('#provider') as HTMLSelectElement;
  providerSelect.value = settings.provider;
  const fieldsEl = root.querySelector('#provider-fields') as HTMLDivElement;
  let stopWatchingPreload: (() => void) | null = null;
  let fallbackProviders: AiFallback[] = [
    ...(settings.fallbackProviders ?? settings.fallbackProviderIds?.map((provider) => ({ provider })) ?? []),
  ];
  let globalApiKeys: GlobalApiKey[] = [...(settings.apiKeys ?? [])];

  const newKeyId = (): string => `key_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const refreshProviderOptions = (): void => {
    const selected = providerSelect.value;
    providerSelect.innerHTML = buildProviderOptions(globalApiKeys);
    providerSelect.value = [...providerSelect.options].some((option) => option.value === selected) ? selected : 'none';
    if (providerSelect.value !== selected) renderFields(providerSelect.value as AiProviderKind);
  };

  const providerLabel = (id: string): string => {
    if (id === 'custom') return 'Custom endpoint (OpenAI-compatible)';
    if (id === 'webllm') return 'WebLLM (browser)';
    if (id === 'ollama') return 'Ollama (local)';
    if (id === 'lmstudio') return 'LM Studio (local)';
    if (id.startsWith(CUSTOM_ENDPOINT_PREFIX)) {
      const entry = globalApiKeys.find((k) => k.provider === id);
      return entry?.label?.trim() || entry?.baseUrl || 'Custom endpoint';
    }
    return catalogProvider(id)?.name ?? id;
  };

  const isConfiguredFallbackProvider = (provider: string): boolean => {
    if (['webllm', 'ollama', 'lmstudio'].includes(provider)) return true;
    if (provider === 'custom') return false;
    if (!isDirectChatProvider(provider)) return false;
    const entries = globalApiKeys.filter((key) => key.provider === provider);
    return provider.startsWith(CUSTOM_ENDPOINT_PREFIX)
      ? entries.some((key) => key.baseUrl?.trim())
      : entries.some((key) => key.apiKey.trim());
  };

  const fallbackChoices: Array<{ id: string; label: string }> = [
    { id: 'custom', label: 'Custom (OpenAI-compatible)' },
    { id: 'webllm', label: 'WebLLM (browser)' },
    { id: 'ollama', label: 'Ollama (local)' },
    { id: 'lmstudio', label: 'LM Studio (local)' },
    ...OMNIROUTE_CATALOG.map((provider) => ({ id: provider.id, label: provider.name })),
  ];

  const fallbackProviderOptions = (selected: string): string =>
    `<option value="" disabled${selected ? '' : ' selected'}>Choose a configured provider…</option>${fallbackChoices
      .filter((choice) => isConfiguredFallbackProvider(choice.id))
      .map((choice) => `<option value="${escapeHtml(choice.id)}"${choice.id === selected ? ' selected' : ''}>${escapeHtml(choice.label)}${isDirectChatProvider(choice.id) || choice.id === 'webllm' ? '' : ' (catalog)'}</option>`)
      .join('')}${customEndpointOptgroup(globalApiKeys, selected)}`;

  const savedKeyOptions = (provider: string, selectedKeyId?: string): string => {
    const keys = globalApiKeys.filter((key) => key.provider === provider && key.apiKey.trim());
    const options = keys.map((k) => {
      const label = k.label?.trim() || `Key ${k.id.slice(-6)}`;
      return `<option value="${escapeHtml(k.id)}"${k.id === selectedKeyId ? ' selected' : ''}>${escapeHtml(label)}</option>`;
    });
    return `<option value=""${selectedKeyId ? '' : ' selected'}>Auto (profile or first global key)</option>${options.join('')}`;
  };

  function fallbackModelValue(slot: AiFallback): string {
    const profile = getAiSettingsForProvider(slot.provider);
    return slot.provider === 'webllm'
      ? slot.webllmModel ?? profile.webllmModel ?? DEFAULT_WEBLLM_MODEL
      : (slot.model ?? profile.model ?? defaults[slot.provider]?.model ?? '') || 'gpt-4o-mini';
  }

  function renderFallbacks(): void {
    const list = root.querySelector('#fallback-list') as HTMLDivElement;
    fallbackProviders = fallbackProviders.filter((slot) => isConfiguredFallbackProvider(slot.provider));
    list.innerHTML = `
      <p class="slot-primary">Primary: <strong>${escapeHtml(providerLabel(providerSelect.value))}</strong></p>
      <p class="help">Each row is an independent attempt. The same provider may appear more than once with different models. Drag rows to reorder them.</p>
      <ol class="slots" aria-label="Fallback provider order">
        ${fallbackProviders.length
          ? fallbackProviders.map((slot, index) => {
              const supported = slot.provider === 'webllm' || isDirectChatProvider(slot.provider);
              return `<li draggable="true" data-fallback-row="${index}">
                <button type="button" class="slot-grip" draggable="true" title="Drag to reorder" aria-label="Drag ${escapeHtml(providerLabel(slot.provider))}">&#8942;&#8942;</button>
                <div class="slot-fields">
                  <select class="picker" data-fallback-field="provider" data-index="${index}" aria-label="Fallback provider ${index + 1}">${fallbackProviderOptions(slot.provider)}</select>
                  <select class="picker" data-fallback-field="keyId" data-index="${index}" aria-label="Saved global key for fallback ${index + 1}">${savedKeyOptions(slot.provider, slot.keyId)}</select>
                  <input class="textbox" type="text" data-fallback-field="baseUrl" data-index="${index}" value="${escapeHtml(slot.baseUrl ?? '')}" placeholder="${slot.provider === 'custom' ? 'Endpoint URL (e.g. https://.../v1)' : 'Custom endpoint (optional)'}" aria-label="Fallback endpoint ${index + 1}" />
                  <span class="slot-model">
                    <select class="picker" data-fallback-field="model" data-index="${index}" aria-label="Fallback model ${index + 1}">
                      <option value="${escapeHtml(fallbackModelValue(slot))}">${escapeHtml(fallbackModelValue(slot))}</option>
                    </select>
                    <button type="button" class="button button--small" data-fallback="fetch-models" data-index="${index}">Fetch models</button>
                  </span>
                  ${supported ? '' : '<span class="help slot-aside">Catalog entry; direct app support may be unavailable.</span>'}
                </div>
                <p class="help" data-fallback-status="${index}" aria-live="polite"></p>
                <div class="slot-actions">
                  <button type="button" class="button button--small" data-fallback="up" data-index="${index}" title="Move up" aria-label="Move fallback ${index + 1} up"${index === 0 ? ' disabled' : ''}>Up</button>
                  <button type="button" class="button button--small" data-fallback="down" data-index="${index}" title="Move down" aria-label="Move fallback ${index + 1} down"${index === fallbackProviders.length - 1 ? ' disabled' : ''}>Down</button>
                  <button type="button" class="button button--small" data-fallback="duplicate" data-index="${index}" title="Duplicate fallback slot">Duplicate</button>
                  <button type="button" class="button button--small" data-fallback="remove" data-index="${index}" title="Remove fallback slot">Remove</button>
                </div>
              </li>`;
            }).join('')
          : '<li class="help">No fallback slots yet.</li>'}
      </ol>
      <div class="slot-add">
        <select class="picker" id="fallback-add-provider" aria-label="Provider for new fallback slot">${fallbackProviderOptions(isConfiguredFallbackProvider(providerSelect.value) ? providerSelect.value : 'webllm')}</select>
        <input class="textbox" type="text" id="fallback-add-endpoint" placeholder="Endpoint URL (optional)" aria-label="Endpoint for new fallback slot" />
        <button type="button" class="button button--small" id="fallback-add-btn">Add fallback slot</button>
      </div>`;

    list.querySelectorAll<HTMLElement>('[data-fallback-row]').forEach((row) => {
      row.addEventListener('dragstart', (event) => {
        event.dataTransfer?.setData('text/plain', row.dataset.fallbackRow ?? '');
        row.classList.add('is-lifted');
      });
      row.addEventListener('dragend', () => row.classList.remove('is-lifted'));
      row.addEventListener('dragover', (event) => {
        event.preventDefault();
        row.classList.add('is-over');
      });
      row.addEventListener('dragleave', () => row.classList.remove('is-over'));
      row.addEventListener('drop', (event) => {
        event.preventDefault();
        row.classList.remove('is-over');
        const from = Number(event.dataTransfer?.getData('text/plain'));
        const to = Number(row.dataset.fallbackRow);
        if (!Number.isInteger(from) || !Number.isInteger(to) || from === to) return;
        const [moved] = fallbackProviders.splice(from, 1);
        if (moved) fallbackProviders.splice(to, 0, moved);
        renderFallbacks();
      });
    });
    list.querySelectorAll<HTMLSelectElement>('[data-fallback-field="provider"]').forEach((select) => {
      select.addEventListener('change', () => {
        const index = Number(select.dataset.index);
        if (!fallbackProviders[index]) return;
        const endpointInput = list.querySelector<HTMLInputElement>(`[data-fallback-field="baseUrl"][data-index="${index}"]`);
        const model = fallbackModelValue({ provider: select.value });
        const baseUrl = endpointInput?.value.trim() || undefined;
        const keySelect = list.querySelector<HTMLSelectElement>(`[data-fallback-field="keyId"][data-index="${index}"]`);
        const rawKeyId = keySelect?.value.trim() || undefined;
        const keyId = rawKeyId && globalApiKeys.some((k) => k.id === rawKeyId && k.provider === select.value)
          ? rawKeyId
          : undefined;
        fallbackProviders[index] = select.value === 'webllm'
          ? { provider: select.value, ...(model ? { webllmModel: model } : {}), ...(baseUrl ? { baseUrl } : {}), ...(keyId ? { keyId } : {}) }
          : { provider: select.value, ...(model ? { model } : {}), ...(baseUrl ? { baseUrl } : {}), ...(keyId ? { keyId } : {}) };
        renderFallbacks();
      });
    });
    list.querySelectorAll<HTMLSelectElement>('[data-fallback-field="keyId"]').forEach((select) => {
      select.addEventListener('change', () => {
        const index = Number(select.dataset.index);
        const slot = fallbackProviders[index];
        if (!slot) return;
        const keyId = select.value.trim();
        if (keyId) slot.keyId = keyId;
        else delete slot.keyId;
        const picked = globalApiKeys.find((k) => k.id === keyId);
        if (picked?.baseUrl && !slot.baseUrl) slot.baseUrl = picked.baseUrl;
      });
    });
    list.querySelectorAll<HTMLInputElement>('[data-fallback-field="baseUrl"]').forEach((input) => {
      input.addEventListener('input', () => {
        const index = Number(input.dataset.index);
        const slot = fallbackProviders[index];
        if (!slot) return;
        const val = input.value.trim();
        if (val) {
          fallbackProviders[index].baseUrl = val;
        } else {
          delete fallbackProviders[index].baseUrl;
        }
      });
    });
    list.querySelectorAll<HTMLSelectElement>('[data-fallback-field="model"]').forEach((input) => {
      input.addEventListener('change', () => {
        const index = Number(input.dataset.index);
        const slot = fallbackProviders[index];
        if (!slot) return;
        const val = input.value.trim();
        if (slot.provider === 'webllm') {
          if (val) slot.webllmModel = val; else delete slot.webllmModel;
        } else {
          if (val) slot.model = val; else delete slot.model;
        }
      });
    });
    // Keyboard and touch alternative to dragging a row.
    list.querySelectorAll<HTMLButtonElement>('[data-fallback="up"], [data-fallback="down"]').forEach((button) => {
      button.addEventListener('click', () => {
        const from = Number(button.dataset.index);
        const to = button.dataset.fallback === 'up' ? from - 1 : from + 1;
        const moved = fallbackProviders[from];
        if (!moved || to < 0 || to >= fallbackProviders.length) return;
        fallbackProviders.splice(from, 1);
        fallbackProviders.splice(to, 0, moved);
        renderFallbacks();
        list.querySelector<HTMLElement>(`[data-fallback="${button.dataset.fallback}"][data-index="${to}"]`)?.focus();
      });
    });
    list.querySelectorAll<HTMLButtonElement>('[data-fallback="duplicate"]').forEach((button) => {
      button.addEventListener('click', () => {
        const index = Number(button.dataset.index);
        const existing = fallbackProviders[index];
        if (!existing) return;
        fallbackProviders.splice(index + 1, 0, { ...existing });
        renderFallbacks();
      });
    });
    list.querySelectorAll<HTMLButtonElement>('[data-fallback="fetch-models"]').forEach((button) => {
      button.addEventListener('click', () => {
        const index = Number(button.dataset.index);
        const slot = fallbackProviders[index];
        if (!slot) return;
        const modelSelect = list.querySelector<HTMLSelectElement>(`[data-fallback-field="model"][data-index="${index}"]`);
        const endpointInput = list.querySelector<HTMLInputElement>(`[data-fallback-field="baseUrl"][data-index="${index}"]`);
        const status = list.querySelector<HTMLElement>(`[data-fallback-status="${index}"]`);
        const selectedKey = globalApiKeys.find((key) => key.id === slot.keyId)
          ?? globalApiKeys.find((key) => key.provider === slot.provider && key.apiKey.trim());
        const endpointKey = globalApiKeys.find((key) => key.provider === slot.provider && key.baseUrl?.trim());
        if (!modelSelect) return;
        const needsKey = !['webllm', 'ollama', 'lmstudio', 'pollinations'].includes(slot.provider)
          && !slot.provider.startsWith(CUSTOM_ENDPOINT_PREFIX);
        if (needsKey && !selectedKey?.apiKey.trim()) {
          status!.textContent = `Add a ${providerLabel(slot.provider)} API key in Global API keys before fetching models.`;
          return;
        }
        button.disabled = true;
        button.textContent = 'Fetching…';
        status!.textContent = 'Fetching models…';
        const fetchModels = slot.provider === 'webllm'
          ? listWebLlmModels().then((models) => models.map((model) => model.id))
          : fetchAvailableModels({
              provider: slot.provider,
              baseUrl: endpointInput?.value.trim()
                || selectedKey?.baseUrl
                || endpointKey?.baseUrl
                || getAiSettingsForProvider(slot.provider).baseUrl
                || defaults[slot.provider]?.baseUrl,
              apiKey: selectedKey?.apiKey,
            });
        fetchModels
          .then((models) => {
            const selected = models.includes(modelSelect.value) ? modelSelect.value : models[0] ?? fallbackModelValue(slot);
            modelSelect.innerHTML = models.length
              ? models.map((model) => `<option value="${escapeHtml(model)}"${model === selected ? ' selected' : ''}>${escapeHtml(model)}</option>`).join('')
              : `<option value="${escapeHtml(selected)}">${escapeHtml(selected)}</option>`;
            if (slot.provider === 'webllm') slot.webllmModel = selected;
            else slot.model = selected;
            status!.textContent = models.length
              ? `Found ${models.length} models.`
              : 'This endpoint returned no models.';
          })
          .catch((error) => {
            const message = error instanceof Error ? error.message : String(error);
            button.textContent = 'Fetch failed';
            button.title = message;
            status!.textContent = message === 'Failed to fetch'
              ? 'The provider blocked this browser request or could not be reached. The default model remains selected.'
              : `Could not fetch models: ${message}`;
          })
          .finally(() => {
            button.disabled = false;
            if (button.textContent === 'Fetching…') button.textContent = 'Fetch models';
          });
      });
    });
    list.querySelectorAll<HTMLButtonElement>('[data-fallback="remove"]').forEach((button) => {
      button.addEventListener('click', () => {
        fallbackProviders.splice(Number(button.dataset.index), 1);
        renderFallbacks();
      });
    });
    list.querySelector('#fallback-add-btn')?.addEventListener('click', () => {
      const provider = (list.querySelector('#fallback-add-provider') as HTMLSelectElement).value;
      const endpoint = (list.querySelector('#fallback-add-endpoint') as HTMLInputElement).value.trim();
      const model = fallbackModelValue({ provider });
      fallbackProviders.push({
        provider,
        ...(endpoint ? { baseUrl: endpoint } : {}),
        ...(provider === 'webllm'
          ? (model ? { webllmModel: model } : {})
          : (model ? { model } : {})),
      });
      renderFallbacks();
    });
  }

  const KEYLESS_PROVIDERS = new Set(['ollama', 'lmstudio', 'webllm']);
  const KEY_GRID_PROVIDERS = [
    ...new Set(['webllm', 'ollama', 'lmstudio', ...OMNIROUTE_CATALOG.map((provider) => provider.id)]),
  ];

  function renderGlobalKeys(): void {
    const list = root.querySelector('#global-key-list') as HTMLDivElement;
    if (!list) return;
    list.innerHTML = `
      <div class="kb-grid">
        ${KEY_GRID_PROVIDERS.map((provider) => {
          const entries = globalApiKeys.filter((key) => key.provider === provider);
          if (KEYLESS_PROVIDERS.has(provider)) {
            return `<div class="kb kb--off">
              <span class="kb-name">${escapeHtml(providerLabel(provider))}</span>
              <p class="help">No API key needed.</p>
            </div>`;
          }
          const inputs = entries.length ? entries : [{ id: '', provider, apiKey: '' }];
          return `<div class="kb${entries.some((key) => key.apiKey.trim()) ? ' kb--has' : ''}">
            <span class="kb-name">${escapeHtml(providerLabel(provider))}</span>
            <div class="kb-values">${inputs.map((entry, index) => `
              <div class="kb-entry">
                <input class="textbox" type="password" data-grid-key-id="${escapeHtml(entry.id)}" data-grid-key-provider="${escapeHtml(provider)}" value="${escapeHtml(entry.apiKey)}" placeholder="API key ${index + 1}" aria-label="${escapeHtml(providerLabel(provider))} API key ${index + 1}" />
                <button type="button" class="button button--icon kb-mask" data-key-toggle="${escapeHtml(entry.id)}" title="Show or hide API key" aria-label="Toggle key visibility">&#128065;</button>
                ${entry.id ? `<button type="button" class="button button--icon kb-remove" data-key-remove="${escapeHtml(entry.id)}" title="Remove this API key" aria-label="Remove this API key">&times;</button>` : ''}
              </div>`).join('')}</div>
            <button type="button" class="button button--small kb-add" data-key-add="${escapeHtml(provider)}">Add another key</button>
          </div>`;
        }).join('')}
      </div>`;

    list.querySelectorAll<HTMLInputElement>('[data-grid-key-provider]').forEach((input) => {
      input.addEventListener('input', () => {
        const provider = input.dataset.gridKeyProvider ?? '';
        const id = input.dataset.gridKeyId ?? '';
        const value = input.value.trim();
        const existing = globalApiKeys.find((key) => key.id === id);
        if (existing) existing.apiKey = value;
        else if (value) {
          const entry = { id: newKeyId(), provider, apiKey: value };
          globalApiKeys.push(entry);
          input.dataset.gridKeyId = entry.id;
          root.dispatchEvent(new Event('global-keys-changed'));
        }
        input.closest('.kb')?.classList.toggle('kb--has', !!value);
      });
    });

    // Password show/hide toggle
    list.querySelectorAll<HTMLButtonElement>('[data-key-toggle]').forEach((button) => {
      button.addEventListener('click', () => {
        const id = button.dataset.keyToggle ?? '';
        const input = list.querySelector<HTMLInputElement>(`[data-grid-key-id="${id}"]`);
        if (!input) return;
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        button.classList.toggle('is-on', show);
      });
    });
    list.querySelectorAll<HTMLButtonElement>('[data-key-add]').forEach((button) => {
      button.addEventListener('click', () => {
        const provider = button.dataset.keyAdd ?? '';
        globalApiKeys.push({ id: newKeyId(), provider, apiKey: '' });
        renderGlobalKeys();
        root.dispatchEvent(new Event('global-keys-changed'));
      });
    });
    list.querySelectorAll<HTMLButtonElement>('[data-key-remove]').forEach((button) => {
      button.addEventListener('click', () => {
        globalApiKeys = globalApiKeys.filter((key) => key.id !== button.dataset.keyRemove);
        renderGlobalKeys();
        root.dispatchEvent(new Event('global-keys-changed'));
      });
    });
  }
  function renderEndpoints(): void {
    const list = root.querySelector('#endpoint-list') as HTMLDivElement;
    if (!list) return;
    const endpoints = globalApiKeys.filter((k) => k.provider.startsWith(CUSTOM_ENDPOINT_PREFIX));
    list.innerHTML = `
      <ol class="slots" aria-label="Custom endpoints list">
        ${endpoints.length
          ? endpoints.map((entry) => `<li>
              <div class="slot-fields">
                <strong>${escapeHtml(entry.label?.trim() || 'Custom endpoint')}</strong>
                <span class="help">${escapeHtml(entry.baseUrl ?? '')}</span>
                <span class="help">${entry.apiKey?.trim() ? 'API key saved' : 'No API key'}</span>
              </div>
              <div class="slot-actions">
                <button type="button" class="button button--small" data-endpoint="duplicate" data-id="${escapeHtml(entry.id)}" title="Duplicate this endpoint">Duplicate</button>
                <button type="button" class="button button--small" data-endpoint="remove" data-id="${escapeHtml(entry.id)}" title="Remove this endpoint">Remove</button>
              </div>
            </li>`).join('')
          : '<li class="help">No custom endpoints yet. Add one below and it will appear in the provider dropdown and the fallback providers list.</li>'}
      </ol>
      <div class="slot-add">
        <input class="textbox" type="text" id="endpoint-add-label" placeholder="Nickname (e.g. My vLLM server)" aria-label="Nickname for new endpoint" />
        <input class="textbox" type="text" id="endpoint-add-url" placeholder="Endpoint URL (https://&#8230;/v1)" aria-label="URL for new endpoint" />
        <input class="textbox" type="password" id="endpoint-add-key" placeholder="API key (optional)" aria-label="API key for new endpoint" />
        <button type="button" class="button button--small" id="endpoint-add-btn">Add endpoint</button>
      </div>`;

    const newEndpointProvider = (): string =>
      `${CUSTOM_ENDPOINT_PREFIX}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

    list.querySelectorAll<HTMLButtonElement>('[data-endpoint]').forEach((button) => {
      button.addEventListener('click', () => {
        const entry = globalApiKeys.find((k) => k.id === (button.dataset.id ?? ''));
        if (!entry) return;
        if (button.dataset.endpoint === 'duplicate') {
          globalApiKeys.push({
            id: newKeyId(),
            provider: newEndpointProvider(),
            label: `${entry.label?.trim() || 'Custom endpoint'} (Copy)`,
            apiKey: entry.apiKey,
            ...(entry.baseUrl ? { baseUrl: entry.baseUrl } : {}),
          });
        } else {
          globalApiKeys = globalApiKeys.filter((k) => k.id !== entry.id);
          fallbackProviders = fallbackProviders.filter((slot) => slot.provider !== entry.provider);
        }
        renderEndpoints();
        root.dispatchEvent(new Event('global-keys-changed'));
      });
    });

    list.querySelector('#endpoint-add-btn')?.addEventListener('click', () => {
      const labelInput = list.querySelector('#endpoint-add-label') as HTMLInputElement;
      const urlInput = list.querySelector('#endpoint-add-url') as HTMLInputElement;
      const keyInput = list.querySelector('#endpoint-add-key') as HTMLInputElement;
      const label = labelInput.value.trim();
      const url = urlInput.value.trim();
      if (!label || !url) {
        (label ? urlInput : labelInput).focus();
        return;
      }
      globalApiKeys.push({
        id: newKeyId(),
        provider: newEndpointProvider(),
        label,
        apiKey: keyInput.value.trim(),
        baseUrl: url,
      });
      renderEndpoints();
      root.dispatchEvent(new Event('global-keys-changed'));
    });
  }

  // Generic defaults for OmniRoute providers (most use OpenAI-compatible interface)
  const createDefaultsForAll = (): Record<string, { baseUrl: string; model: string }> => {
    const defaults: Record<string, { baseUrl: string; model: string }> = {
      // Core supported APIs
      custom: { baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
      claude: { baseUrl: 'https://api.anthropic.com', model: 'claude-3-5-haiku-latest' },
      gemini: { baseUrl: 'https://generativelanguage.googleapis.com', model: 'gemini-2.5-flash' },
      openai: { baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
      anthropic: { baseUrl: 'https://api.anthropic.com', model: 'claude-3-5-haiku-latest' },
      ollama: { baseUrl: 'http://localhost:11434', model: 'llama3.2' },
      lmstudio: { baseUrl: 'http://localhost:1234/v1', model: '' },
      openrouter: { baseUrl: 'https://openrouter.ai/api/v1', model: 'openrouter/free' },
      groq: { baseUrl: 'https://api.groq.com/openai/v1', model: 'openai/gpt-oss-20b' },
      huggingface: { baseUrl: 'https://router.huggingface.co/v1', model: 'deepseek-ai/DeepSeek-R1:fastest' },
      cerebras: { baseUrl: 'https://api.cerebras.ai/v1', model: 'gpt-oss-120b' },
      nvidia: { baseUrl: 'https://integrate.api.nvidia.com/v1', model: 'meta/llama-3.3-70b-instruct' },
      mistral: { baseUrl: 'https://api.mistral.ai/v1', model: 'mistral-small-latest' },
      pollinations: { baseUrl: 'https://gen.pollinations.ai/v1', model: 'openai' },
      
      // OmniRoute providers default to OpenAI-compatible endpoints
      // Web-based providers (cookie auth) - use OmniRoute gateway
      'chatgpt-web': { baseUrl: 'http://localhost:20128/v1', model: 'gpt-4' },
      'claude-web': { baseUrl: 'http://localhost:20128/v1', model: 'claude-opus' },
      'gemini-web': { baseUrl: 'http://localhost:20128/v1', model: 'gemini-pro' },
      'perplexity-web': { baseUrl: 'http://localhost:20128/v1', model: 'perplexity' },
    };
    
    // All OmniRoute providers get a generic OpenAI-compatible default
    const allOmniProviders = ['360ai', 'adapta-web', 'adobe-firefly', 'adp-web', 'agentrouter', 'agnes', 'agy', 'ai21', 'aihorde', 'aiml', 'aimlapi', 'ainative', 'amazon-q', 'antigravity', 'aq', 'aug', 'auggie', 'bb-web', 'blackbox-web', 'cbcn', 'cc', 'cfp', 'cgpt-codex', 'chatgpt-web', 'chatgpt-web-codex', 'chipotle', 'cl', 'claude', 'claude-web', 'cline', 'clinepass', 'cloudflare-playground', 'cnl', 'codebuddy-cn', 'codex', 'codex-app-server', 'conol-web', 'copilot', 'copilot-m365-web', 'copilot-web', 'cp', 'cu', 'cursor', 'cw', 'cx', 'cxa', 'db', 'ddgw', 'deepseek-web', 'devin-cli', 'devin-cli-agentic', 'devin-desktop', 'doubao-web', 'ds-web', 'duckduckgo-web', 'dv', 'dva', 'firefly', 'gc', 'gembiz', 'gemini', 'gemini-business', 'gemini-web', 'gh', 'ghe-copilot', 'github', 'gitlab-duo', 'grok-cli', 'grok-web', 'gw', 'gweb', 'ha', 'horde', 'huggingchat', 'hyperagent', 'if', 'in-ai', 'inner-ai', 'kc', 'kilocode', 'kimi-coding', 'kimi-web', 'kiro', 'kmc', 'kr', 'lma', 'lmarena', 'm365copilot', 'maxai', 'ms-web', 'muse-spark-web', 'mx', 'notion-web', 'nw', 'oc', 'of', 'opencode', 'openference', 'pepper', 'perplexity-web', 'poe', 'poe-web', 'pplx-web', 'pql', 'promptql', 'qoder', 't3chat', 't3-web', 'tasw', 'tcw', 'tencent-aistudio-web', 'tinycms-web', 'tr', 'trae', 'uc', 'ucn', 'unc', 'uncloseai', 'v0-vercel-web', 'ven', 'venice-web', 'veoaifree-web', 'veo-free', 'xai-oauth', 'xao', 'ybw', 'yuanbao-web', 'zai-web', 'zc', 'zcode', 'zd', 'zed', 'zed-hosted', 'zenmux-free', 'zmf', 'zw'];
    
    for (const provider of allOmniProviders) {
      if (!defaults[provider]) {
        defaults[provider] = { baseUrl: 'https://api.openai.com/v1', model: 'gpt-3.5-turbo' };
      }
    }
    
    return defaults;
  };

  const defaults = createDefaultsForAll() as Record<Exclude<AiProviderKind, 'none' | 'webllm'>, { baseUrl: string; model: string }>;

  function currentFieldSettings(kind: Exclude<AiProviderKind, 'none' | 'webllm'>): AiSettings {
    const key = globalApiKeys.find((entry) => entry.provider === kind)?.apiKey;
    return {
      provider: kind,
      baseUrl: (root.querySelector('#base-url') as HTMLInputElement)?.value,
      model: (root.querySelector('#model') as HTMLSelectElement)?.value,
      ...(key?.trim() ? { apiKey: key } : {}),
      lmStudioThinking: (root.querySelector('#lmstudio-thinking') as HTMLInputElement | null)?.checked,
    };
  }

  function renderFields(kind: AiProviderKind) {
    stopWatchingPreload?.();
    stopWatchingPreload = null;
    if (kind === 'none') {
      fieldsEl.innerHTML = '';
      return;
    }
    if (kind === 'webllm') {
      const current = getAiSettingsForProvider(kind).webllmModel ?? DEFAULT_WEBLLM_MODEL;
      fieldsEl.innerHTML = `
        <div class="form-row"><label for="webllm-model">Model</label>
          <select id="webllm-model" class="picker">
            <option value="${escapeHtml(current)}">Loading model list…</option>
          </select>
        </div>
        <p id="webllm-model-detail" class="help"></p>
        <p class="help">Runs fully in your browser via WebGPU &mdash; nothing is sent anywhere. The first
        explanation request downloads and caches the picked model (size shown below) on each device. Needs a
        WebGPU-capable browser (recent Chrome or Edge). Bigger models answer better but take longer to
        download and need more VRAM; "low-resource OK" models are safest on modest hardware.</p>
        <button type="button" id="webllm-preload" class="button button--small">Download this model now</button>
        <div id="webllm-preload-progress"></div>

        <h3>GPU &amp; storage diagnostics</h3>
        <p id="gpu-info" class="help">Checking which GPU your browser picked…</p>
        <p id="storage-info" class="help">Checking cache storage…</p>
        <button type="button" id="persist-storage" class="button button--small">Keep the cached model on this device</button>
        <p id="persist-status" class="help"></p>
        <details class="ai-gpu">
          <summary>Browser picked the wrong GPU (e.g. Intel instead of NVIDIA)?</summary>
          <p class="help">
            A web page cannot pick a specific graphics card by name &mdash; WebGPU only lets it ask for
            "high performance," which this app already does, and your OS/driver decides which physical GPU
            that means. If it's choosing your integrated Intel GPU instead of the NVIDIA one, fix it at the
            Windows level:
          </p>
          <ol class="help">
            <li>Open <strong>Settings &rarr; System &rarr; Display &rarr; Graphics</strong>.</li>
            <li>Find your browser (Chrome/Edge) in the list, or add it via <strong>Browse</strong>.</li>
            <li>Click it &rarr; <strong>Options</strong> &rarr; choose <strong>High performance</strong> &mdash;
            this should map to the NVIDIA GPU.</li>
            <li>Fully quit and reopen the browser (not just the tab) for it to take effect.</li>
          </ol>
          <p class="help">If you have the NVIDIA Control Panel, <strong>Manage 3D settings &rarr; Program
          Settings</strong> lets you pin the browser to the NVIDIA GPU the same way.</p>
        </details>
      `;

      void getGpuAdapterInfo()
        .then((info) => {
          const gpuEl = root.querySelector('#gpu-info') as HTMLParagraphElement;
          if (!info) {
            gpuEl.textContent = 'Could not detect GPU info (WebGPU unavailable or blocked).';
            return;
          }
          const label = [info.vendor, info.architecture, info.device, info.description]
            .filter(Boolean)
            .join(' · ');
          gpuEl.textContent = `Detected GPU: ${label || 'unknown (browser did not report details)'}`;
        })
        .catch(() => {
          (root.querySelector('#gpu-info') as HTMLParagraphElement).textContent =
            'Could not detect GPU info.';
        });

      void getStorageUsage()
        .then((usage) => {
          const storageEl = root.querySelector('#storage-info') as HTMLParagraphElement;
          storageEl.textContent = usage
            ? `This site is using about ${Math.round(usage.usageMb).toLocaleString()} MB of ${Math.round(usage.quotaMb).toLocaleString()} MB available on this device (includes any cached model weights).`
            : 'Could not read storage usage in this browser.';
        })
        .catch(() => {});

      root.querySelector('#persist-storage')!.addEventListener('click', () => {
        const status = root.querySelector('#persist-status') as HTMLParagraphElement;
        status.textContent = 'Requesting…';
        requestPersistentStorage()
          .then((granted) => {
            status.textContent =
              granted === null
                ? 'Not supported in this browser.'
                : granted
                  ? 'Granted — the browser will avoid clearing this site’s storage under disk pressure, so a cached model should survive.'
                  : 'Denied by the browser. Chrome usually grants this once you’ve used the site a bit, or you can allow it manually in the site’s settings (the lock icon in the address bar).';
          })
          .catch((err) => {
            status.textContent = `Request failed: ${err instanceof Error ? err.message : String(err)}`;
          });
      });
      const select = root.querySelector('#webllm-model') as HTMLSelectElement;
      const detail = root.querySelector('#webllm-model-detail') as HTMLParagraphElement;
      listWebLlmModels()
        .then((models) => {
          const byFamily = new Map<string, typeof models>();
          for (const m of models) {
            if (!byFamily.has(m.family)) byFamily.set(m.family, []);
            byFamily.get(m.family)!.push(m);
          }
          select.innerHTML = [...byFamily.entries()]
            .map(
              ([family, group]) => `
                <optgroup label="${escapeHtml(family)}">
                  ${group
                    .map(
                      (m) =>
                        `<option value="${escapeHtml(m.id)}"${m.id === current ? ' selected' : ''}>${escapeHtml(
                          [m.params, m.quant].filter(Boolean).join(' · ') || m.id,
                        )}</option>`,
                    )
                    .join('')}
                </optgroup>`,
            )
            .join('');
          // The saved model may no longer exist in this package version — keep it
          // selectable rather than silently switching the user to something else.
          if (![...select.options].some((o) => o.value === current)) {
            select.insertAdjacentHTML(
              'afterbegin',
              `<option value="${escapeHtml(current)}" selected>${escapeHtml(current)} (not in current catalog)</option>`,
            );
          }
          const showDetail = () => {
            const picked = models.find((m) => m.id === select.value);
            detail.textContent = picked ? describeWebLlmModel(picked) : '';
          };
          select.addEventListener('change', showDetail);
          showDetail();
        })
        .catch((err) => {
          select.innerHTML = `<option value="${escapeHtml(current)}">${escapeHtml(current)}</option>`;
          detail.textContent = `Could not load the model catalog: ${err instanceof Error ? err.message : String(err)}`;
        });

      const preloadBtn = root.querySelector('#webllm-preload') as HTMLButtonElement;
      const progressEl = root.querySelector('#webllm-preload-progress') as HTMLDivElement;
      stopWatchingPreload = watchWebLlmProgress((state) => {
        if (!state || state.model !== select.value) {
          // Only show progress for whichever model this panel currently has
          // selected — a download kicked off for a different model (e.g. mid-quiz
          // while the user later switched models here) stays out of the way.
          if (!state) progressEl.innerHTML = '';
          return;
        }
        progressEl.innerHTML = state.ready ? '<p class="help">Ready — already downloaded.</p>' : webLlmProgressHtml(state);
        preloadBtn.disabled = !state.ready && state.report.progress > 0;
      });
      preloadBtn.addEventListener('click', () => {
        preloadBtn.disabled = true;
        getWebLlmEngine(select.value)
          .then(() => {
            progressEl.innerHTML = '<p class="callout callout--good">Downloaded and ready.</p>';
          })
          .catch((err) => {
            progressEl.innerHTML = `<p class="callout callout--bad">Failed to load: ${escapeHtml(err instanceof Error ? err.message : String(err))}</p>`;
          })
          .finally(() => {
            preloadBtn.disabled = false;
          });
      });
      return;
    }

    const catalog = catalogProvider(kind);
    if (catalog && !isDirectChatProvider(kind)) {
      fieldsEl.innerHTML = `
        <section class="ai-catalog">
          <h3>${escapeHtml(catalog.name)}</h3>
          <p class="help"><strong>Catalog category:</strong> ${escapeHtml(catalog.category)}</p>
          <p class="help">${escapeHtml(catalog.notes || 'No setup details were published in the catalog.')}</p>
          ${catalog.website ? `<p><a href="${escapeHtml(catalog.website)}" target="_blank" rel="noreferrer">Open provider setup</a></p>` : ''}
          <p class="help">This entry is listed for discovery. It needs its own OAuth, browser, local-CLI, native API, or non-chat integration, so this browser app will not send it to a made-up OpenAI endpoint.</p>
        </section>`;
      return;
    }

    const customEndpoint = kind.startsWith(CUSTOM_ENDPOINT_PREFIX)
      ? globalApiKeys.find((k) => k.provider === kind)
      : undefined;
    const d = customEndpoint
      ? { baseUrl: customEndpoint.baseUrl ?? '', model: '' }
      : defaults[kind] || { baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' };
    const providerSettings = getAiSettingsForProvider(kind);
    const globalKey = findGlobalApiKey(getAiSettings(), kind);
    const selectedModel = providerSettings.model || d.model || 'gpt-4o-mini';

    fieldsEl.innerHTML = `
      ${customEndpoint
        ? `<p class="help">Endpoint: <code>${escapeHtml(d.baseUrl)}</code> — edit or remove it in <strong>Custom endpoints</strong> below.${customEndpoint.apiKey?.trim() ? ' It has a saved API key.' : ''}</p>`
        : `<div class="form-row"><label for="base-url">Base URL</label>
        <input id="base-url" class="textbox" type="text" value="${providerSettings.baseUrl || globalKey?.baseUrl || d.baseUrl}" /></div>`}
      <div class="form-row"><label for="model">Model</label>
        <div class="ai-model">
          <select id="model" class="picker">
            <option value="${escapeHtml(selectedModel)}">${escapeHtml(selectedModel)}</option>
          </select>
          <button type="button" id="fetch-models" class="button button--small">Fetch models</button>
        </div>
      </div>
      <p id="fetch-models-status" class="help"></p>
      ${
        kind === 'lmstudio'
          ? `<label class="toggle"><span>Enable model thinking</span><input id="lmstudio-thinking" type="checkbox"${providerSettings.lmStudioThinking ? ' checked' : ''} /></label>
             <p class="help">Off by default for fast tutor explanations. Turn it on for models that benefit from a longer reasoning phase.</p>`
          : ''
      }
      ${
        customEndpoint
          ? ''
          : kind !== 'ollama' && kind !== 'lmstudio'
            ? `<p class="help">API keys live in <strong>Global API keys</strong> below and apply automatically when this provider runs.</p>`
            : ''
      }
      <p class="help">${
        kind === 'custom'
          ? 'Enter your custom OpenAI-compatible endpoint URL (such as vLLM, LiteLLM, Ollama, LocalAI, or a reverse proxy). Enter an optional API key if required.'
          : kind === 'openrouter'
          ? 'Use an OpenRouter API key and the free route by default. Free-model availability and daily limits are set by OpenRouter; use Fetch models to see the current catalog.'
          : kind === 'groq'
            ? 'Use your Groq API key. Groq’s OpenAI-compatible endpoint is prefilled; use Fetch models to choose from the models enabled for your account.'
            : kind === 'huggingface'
              ? 'Use a Hugging Face access token. This calls the Inference Providers OpenAI-compatible endpoint; use Fetch models to see supported chat models.'
              : ['cerebras', 'nvidia', 'mistral', 'pollinations'].includes(kind)
                ? 'Use your provider API key. Availability, trial credits, and model access are controlled by that provider; use Fetch models to confirm what your account can run.'
                : kind === 'gemini'
          ? 'Uses your Google AI Studio API key. Direct browser access works seamlessly with CORS. Click “Fetch models” to list available Gemini models.'
          : kind === 'ollama'
            ? 'Run Ollama locally with browser access enabled, e.g. <code>OLLAMA_ORIGINS=* ollama serve</code>. Note this only works on devices where Ollama is actually running locally.'
            : kind === 'lmstudio'
              ? 'Start LM Studio’s local server, then use Fetch models to choose a loaded model. The usual local endpoint is <code>http://localhost:1234/v1</code>. This setting uses LM Studio’s native chat API and needs no API key.'
              : "Called directly from your browser with your key. Some providers block direct browser calls (CORS) — if requests fail, that's likely why."
      }</p>
    `;

    root.querySelector('#fetch-models')!.addEventListener('click', () => {
      const statusEl = root.querySelector('#fetch-models-status') as HTMLParagraphElement;
      const select = root.querySelector('#model') as HTMLSelectElement;
      statusEl.textContent = 'Fetching models…';
      fetchAvailableModels(currentFieldSettings(kind))
        .then((models) => {
          if (!select.isConnected) return; // the provider changed while this was loading: its list must not fill another provider's field
          const selected = models.includes(select.value) ? select.value : models[0] ?? selectedModel;
          select.innerHTML = models.length
            ? models.map((model) => `<option value="${escapeHtml(model)}"${model === selected ? ' selected' : ''}>${escapeHtml(model)}</option>`).join('')
            : `<option value="${escapeHtml(selected)}">${escapeHtml(selected)}</option>`;
          statusEl.textContent = models.length
            ? kind === 'lmstudio'
              ? `Connected to LM Studio — selected ${selected}.`
              : `Found ${models.length} models — selected ${selected}.`
            : kind === 'ollama'
              ? 'Connected to Ollama, but it has no models. Install one, then fetch again (for example: ollama pull llama3.2).'
              : 'No models returned by this endpoint.';
        })
        .catch((err) => {
          statusEl.textContent = `Could not fetch models: ${err instanceof Error ? err.message : String(err)}`;
        });
    });
  }

  renderFields(settings.provider);
  renderFallbacks();
  renderGlobalKeys();
  renderEndpoints();
  providerSelect.addEventListener('change', () => {
    renderFields(providerSelect.value as AiProviderKind);
    renderFallbacks();
  });
  root.addEventListener('global-keys-changed', () => {
    refreshProviderOptions();
    renderFallbacks();
  });

  const save = (): Promise<boolean> => {
    const saveBtn = root.querySelector('#save') as HTMLButtonElement;
    const msg = root.querySelector('#saved-msg') as HTMLParagraphElement;
    const provider = providerSelect.value as AiProviderKind;
    const normalizedFallbacks = fallbackProviders.map((slot) =>
      slot.provider === 'webllm'
        ? { ...slot, webllmModel: fallbackModelValue(slot) }
        : { ...slot, model: fallbackModelValue(slot) },
    );
    const next: AiSettings = { provider, fallbackProviders: normalizedFallbacks, apiKeys: globalApiKeys };
    if (provider === 'webllm') {
      next.webllmModel = (root.querySelector('#webllm-model') as HTMLInputElement)?.value || DEFAULT_WEBLLM_MODEL;
    } else if (provider !== 'none') {
      next.baseUrl = (root.querySelector('#base-url') as HTMLInputElement)?.value;
      next.model = (root.querySelector('#model') as HTMLInputElement)?.value;
      if (provider === 'lmstudio') {
        next.lmStudioThinking = (root.querySelector('#lmstudio-thinking') as HTMLInputElement | null)?.checked ?? false;
      }
    }
    setAiSettings(next);

    saveBtn.disabled = true;
    msg.hidden = false;
    msg.className = 'callout callout--good';
    msg.textContent = 'Saving…';
    return saveRemoteAiSettings(user.uid, getAiSettings())
      .then(() => {
        msg.textContent = 'Saved — synced to your account.';
        return true;
      })
      .catch((err) => {
        console.error('Failed to sync AI settings', err);
        msg.className = 'callout callout--bad';
        msg.textContent = 'Saved locally, but syncing to your account failed. It will only apply on this device.';
        return false;
      })
      .finally(() => {
        saveBtn.disabled = false;
        setTimeout(() => {
          msg.hidden = true;
        }, 4000);
      });
  };
  root.querySelector('#save')!.addEventListener('click', () => void save());
  return save;
}
