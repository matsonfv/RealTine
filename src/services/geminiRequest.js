const MAX_RETRIES = 2;
const INITIAL_RETRY_DELAY_MS = 800;
const MAX_RETRY_DELAY_MS = 5000;
const RETRYABLE_STATUS_CODES = new Set([408, 429, 500, 502, 503, 504]);

const delay = (durationMs) => new Promise((resolve) => setTimeout(resolve, durationMs));

function getRetryDelay(response, retryIndex) {
  const retryAfter = response.headers?.get?.('Retry-After');
  if (retryAfter !== null && retryAfter !== undefined && retryAfter !== '') {
    const seconds = Number(retryAfter);
    const retryAt = Number.isFinite(seconds)
      ? seconds * 1000
      : Date.parse(retryAfter) - Date.now();
    if (Number.isFinite(retryAt)) {
      const delayMs = Math.max(0, retryAt);
      return delayMs <= MAX_RETRY_DELAY_MS ? delayMs : null;
    }
  }

  return Math.min(INITIAL_RETRY_DELAY_MS * 2 ** retryIndex, MAX_RETRY_DELAY_MS);
}

export async function fetchGeminiWithRetry(url, options, dependencies = {}) {
  const fetchImpl = dependencies.fetchImpl || fetch;
  const sleep = dependencies.sleep || delay;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    let response;
    try {
      response = await fetchImpl(url, options);
    } catch (error) {
      if (attempt === MAX_RETRIES) throw error;
      await sleep(Math.min(INITIAL_RETRY_DELAY_MS * 2 ** attempt, MAX_RETRY_DELAY_MS));
      continue;
    }

    if (response.ok) return response;

    const data = await response.json().catch(() => null);
    const error = new Error(
      data?.error?.message || `Falha na comunicação com a Gemini API (HTTP ${response.status}).`
    );
    if (!RETRYABLE_STATUS_CODES.has(response.status) || attempt === MAX_RETRIES) {
      throw error;
    }

    const retryDelay = getRetryDelay(response, attempt);
    if (retryDelay === null) throw error;
    await sleep(retryDelay);
  }

  throw new Error('Não foi possível consultar a Gemini API.');
}

export function getTineErrorReply(error) {
  const message = String(error?.message || '');
  if (/high demand|resource_exhausted|quota|overload|unavailable/i.test(message)) {
    return 'A Tine está com alta demanda agora. Tente enviar sua mensagem novamente em alguns instantes.';
  }
  if (/network request failed|failed to fetch|network|timeout/i.test(message)) {
    return 'Não consegui conectar à Tine. Verifique sua conexão e tente novamente.';
  }
  return 'A Tine não conseguiu responder agora. Tente novamente em alguns instantes.';
}
