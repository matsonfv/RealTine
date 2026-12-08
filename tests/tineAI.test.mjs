import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchGeminiWithRetry, getTineErrorReply } from '../src/services/geminiRequest.js';

function mockResponse(status, data, headers = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get(name) {
        return headers[name] ?? headers[name.toLowerCase()] ?? null;
      },
    },
    async json() {
      return data;
    },
  };
}

test('retries temporary Gemini overload and succeeds', async () => {
  let calls = 0;
  const delays = [];
  const response = await fetchGeminiWithRetry(
    'https://example.test/generate',
    {},
    {
      fetchImpl: async () => {
        calls += 1;
        return calls === 1
          ? mockResponse(503, { error: { message: 'Model is overloaded' } }, { 'Retry-After': '0' })
          : mockResponse(200, {});
      },
      sleep: async (durationMs) => delays.push(durationMs),
    }
  );

  assert.equal(response.status, 200);
  assert.equal(calls, 2);
  assert.deepEqual(delays, [0]);
});

test('does not retry non-transient Gemini errors', async () => {
  let calls = 0;

  await assert.rejects(
    fetchGeminiWithRetry('https://example.test/generate', {}, {
      fetchImpl: async () => {
        calls += 1;
        return mockResponse(400, { error: { message: 'Invalid request' } });
      },
      sleep: async () => {},
    }),
    /Invalid request/
  );

  assert.equal(calls, 1);
});

test('turns overload errors into a friendly message for the chat', () => {
  const reply = getTineErrorReply(
    new Error('This model is currently experiencing high demand.')
  );
  assert.match(reply, /alta demanda/i);
});
