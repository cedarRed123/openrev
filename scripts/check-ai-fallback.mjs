// Run with Node 24: node scripts/check-ai-fallback.mjs. No browser, no backend, no network.
//
// Guards the provider fallback chain in src/ai/chat.ts, which fails silently by
// design: when a provider answers with null/empty content, or drops the stream
// half-way, the user is supposed to get the next configured slot's answer and
// nothing else. `fetch` is stubbed, so every case here is a provider response
// shape, never a real call.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// The app's own imports are extensionless (Vite resolves them); Node does not,
// so point those specifiers at the .ts files before loading anything from src/.
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('.') && !/\.[cm]?[jt]s$/.test(specifier)) {
      return next(`${specifier}.ts`, context);
    }
    return next(specifier, context);
  },
});

const { chatComplete } = await import('../src/ai/chat.ts');

const MESSAGES = [{ role: 'user', content: 'hi' }];

/** Two openai slots sharing one global key; the model name says which slot is calling. */
const settings = {
  provider: 'openai',
  model: 'primary-model',
  apiKeys: [{ id: 'k1', provider: 'openai', apiKey: 'test-key', baseUrl: 'https://stub.test/v1' }],
  fallbackProviders: [{ provider: 'openai', model: 'backup-model' }],
};

const json = (body) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });

/** An SSE body that emits each delta, then either ends or drops the connection. */
const sse = (deltas, { drop = false } = {}) => {
  const encoder = new TextEncoder();
  let sent = 0;
  return new Response(
    // One delta per pull, so the reader really receives the partial output before
    // a dropped stream fails — erroring up front would discard it untouched.
    new ReadableStream({
      pull(controller) {
        if (sent < deltas.length) {
          const payload = { choices: [{ delta: { content: deltas[sent++] } }] };
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } else if (drop) {
          controller.error(new Error('stream dropped'));
        } else {
          controller.close();
        }
      },
    }),
    { headers: { 'content-type': 'text/event-stream' } },
  );
};

/** Routes each attempt by the model it asks for, so slots answer independently. */
function stubFetch(byModel) {
  globalThis.fetch = async (_url, init) => {
    const model = JSON.parse(init.body).model;
    const reply = byModel[model];
    assert.ok(reply, `unexpected model requested: ${model}`);
    return reply();
  };
}

// 1. A provider that answers `null` is a failure, not an answer: the next slot runs.
stubFetch({
  'primary-model': () => json({ choices: [{ message: { content: null } }] }),
  'backup-model': () => json({ choices: [{ message: { content: 'from the backup' } }] }),
});
let seen = [];
let result = await chatComplete(settings, MESSAGES, { onChunk: (t) => seen.push(t) });
assert.equal(result.text, 'from the backup');
assert.equal(result.provider, 'openai');
assert.equal(result.model, 'backup-model', 'the answering slot names its own model, not the active one');
assert.deepEqual(seen, ['from the backup']);

// Same for an empty string and for whitespace-only content, which JSON-wise are not null.
for (const content of ['', '   ']) {
  stubFetch({
    'primary-model': () => json({ choices: [{ message: { content } }] }),
    'backup-model': () => json({ choices: [{ message: { content: 'from the backup' } }] }),
  });
  result = await chatComplete(settings, MESSAGES, {});
  assert.equal(result.text, 'from the backup', `empty content ${JSON.stringify(content)} must fail over`);
}

// 2. A stream that dies half-way takes its partial text with it: the caller never
//    sees the dead slot's words spliced onto the answer that replaced them.
stubFetch({
  'primary-model': () => sse(['half a sen'], { drop: true }),
  'backup-model': () => sse(['A whole ', 'answer.']),
});
seen = [];
result = await chatComplete(settings, MESSAGES, { onChunk: (t) => seen.push(t) });
assert.equal(result.text, 'A whole answer.');
assert.equal(seen.at(-1), 'A whole answer.');
for (const view of seen) {
  assert.ok(!view.includes('half a sen') || view === 'half a sen', `partial text leaked into: ${view}`);
}
assert.ok(seen.includes(''), 'the failed attempt must be cleared from the view before the next one streams');

// 3. Streaming is cumulative per attempt, so a caller can render what it is handed.
stubFetch({ 'primary-model': () => sse(['one ', 'two ', 'three']) });
seen = [];
result = await chatComplete(settings, MESSAGES, { onChunk: (t) => seen.push(t) });
assert.equal(result.text, 'one two three');
assert.deepEqual(seen, ['one ', 'one two ', 'one two three']);

// 4. Every slot failing is an error, and it names each failure.
stubFetch({
  'primary-model': () => new Response('rate limited', { status: 429 }),
  'backup-model': () => json({ choices: [{ message: { content: null } }] }),
});
await assert.rejects(
  chatComplete(settings, MESSAGES, {}),
  (err) => {
    assert.match(err.message, /All configured AI providers failed/);
    assert.match(err.message, /429/);
    assert.match(err.message, /backup-model.*empty response/);
    return true;
  },
);

// 5. A slot with no usable credentials is skipped, not treated as the final word:
//    a later slot that does have a key still runs, and the keyless one is never called.
const requested = [];
stubFetch({
  'primary-model': () => new Response('boom', { status: 500 }),
  'unreachable-model': () => json({ choices: [{ message: { content: 'must not be reached' } }] }),
  'keyed-model': () => json({ choices: [{ message: { content: 'reached' } }] }),
});
const routed = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  requested.push(JSON.parse(init.body).model);
  return routed(url, init);
};
result = await chatComplete(
  {
    provider: 'openai',
    apiKey: 'primary-key',
    model: 'primary-model',
    profiles: { groq: {} },
    fallbackProviders: [
      { provider: 'groq', model: 'unreachable-model' },
      { provider: 'mistral', model: 'keyed-model', apiKey: 'slot-key' },
    ],
  },
  MESSAGES,
  {},
);
assert.equal(result.text, 'reached');
assert.equal(result.provider, 'mistral');
assert.deepEqual(requested, ['primary-model', 'keyed-model'], 'the keyless slot must be skipped, not called');

// 6. The configured fallback slot uses its own provider URL and key, not the primary's.
const fallbackUrl = 'https://api.mistral.ai/v1';
let fallbackRequested = false;
let primaryCalls = 0;
globalThis.fetch = async (url, init) => {
  if (JSON.parse(init.body).model === 'primary-model') {
    primaryCalls++;
    return new Response('rate limited', { status: 429 });
  }
  fallbackRequested = true;
  assert.equal(url, `${fallbackUrl}/chat/completions`);
  assert.equal(new Headers(init.headers).get('authorization'), 'Bearer fallback-key');
  return json({ choices: [{ message: { content: 'from the configured fallback' } }] });
};
result = await chatComplete(
  {
    provider: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    apiKey: 'openrouter-key',
    model: 'primary-model',
    apiKeys: [{ id: 'backup', provider: 'mistral', apiKey: 'fallback-key', baseUrl: fallbackUrl }],
    fallbackProviders: [
      { provider: 'openai', model: 'primary-model', apiKey: 'openrouter-key', baseUrl: 'https://openrouter.ai/api/v1' },
      { provider: 'mistral', model: 'fallback-model' },
    ],
  },
  MESSAGES,
  {},
);
assert.equal(result.text, 'from the configured fallback');
assert.equal(result.provider, 'mistral');
assert.ok(fallbackRequested, 'the saved fallback provider must make its own API request');
assert.equal(primaryCalls, 1, 'an exact duplicate provider/model/endpoint/key slot must not repeat the same failed request');

// 7. Reasoning a model writes into the answer text never reaches the caller. A
//    <think> block is cut from every streamed view and from the result...
stubFetch({ 'primary-model': () => sse(['<think>', 'SECRET reasoning', '</think>\n\n', 'The ', 'answer.']) });
seen = [];
result = await chatComplete(settings, MESSAGES, { onChunk: (t) => seen.push(t) });
assert.equal(result.text, 'The answer.');
assert.equal(seen.at(-1), 'The answer.');
for (const view of seen) assert.ok(!/SECRET|think/.test(view), `reasoning leaked into: ${view}`);

// ...also when the chat template supplied the opening tag, so only </think> is streamed.
stubFetch({ 'primary-model': () => sse(['SECRET reasoning', '</think>', '\n\nThe answer.']) });
result = await chatComplete(settings, MESSAGES, {});
assert.equal(result.text, 'The answer.');

// 8. A reply that is only reasoning (the token limit hit mid-thought, as in the stored coach
//    reply that began "Here's a thinking process:") fails over like an empty one, and the
//    caller never sees it: not in the result, not while it streams.
for (const reasoning of [
  "Here's a thinking process:\n\n1.  **Analyze User Input:**\n   - User asks: \"Give me feedback on my study analytics.\"",
  'Thinking Process:\n\n1.  **Analyze the Request:**',
  '<think>\nSECRET reasoning, cut off',
]) {
  stubFetch({
    'primary-model': () => sse([reasoning.slice(0, 26), reasoning.slice(26)]),
    'backup-model': () => sse(['From the backup.']),
  });
  seen = [];
  result = await chatComplete(settings, MESSAGES, { onChunk: (t) => seen.push(t) });
  assert.equal(result.text, 'From the backup.', `reasoning-only reply must fail over: ${JSON.stringify(reasoning)}`);
  assert.equal(result.model, 'backup-model');
  for (const view of seen) assert.ok(view === '' || view === 'From the backup.', `reasoning leaked into: ${view}`);
}

// A reply that merely mentions a thinking process past its opening is an answer.
stubFetch({ 'primary-model': () => sse(['Slow down: your thinking process matters more than speed.']) });
result = await chatComplete(settings, MESSAGES, {});
assert.equal(result.text, 'Slow down: your thinking process matters more than speed.');

console.log('AI fallback checks passed.');
