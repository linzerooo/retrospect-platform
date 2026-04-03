const DEFAULT_MODEL = process.env.AI_MODEL || 'deepseki';
const DEFAULT_BASE_URL = process.env.AI_BASE_URL || 'https://api.openai.com/v1';
const DEFAULT_PROVIDER = (process.env.AI_PROVIDER || '').toLowerCase();
const DEFAULT_TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS || 90000);

const ALLOWED_TYPES = new Set(['process_change', 'technical_change', 'people_or_communication_change']);
const ALLOWED_IMPACT = new Set(['low', 'medium', 'high']);

function buildSystemPrompt() {
  return [
    'Ты фасилитатор инженерных ретроспектив.',
    'Сформируй 3 прикладных варианта решения для focus-причины на основе RCA-цепочки.',
    'Отвечай только валидным JSON без markdown и комментариев.',
    'Избегай общих фраз: каждый вариант должен включать конкретный первый шаг и измеримую метрику.',
    'Каждый вариант должен иметь уникальный solutionType: process_change, technical_change, people_or_communication_change.',
  ].join(' ');
}

function buildUserPrompt(payload) {
  console.log('Входной контекст RCA:',
    JSON.stringify(payload, null, 2))
  return [
    'Входной контекст RCA:',
    JSON.stringify(payload, null, 2),
    '',
    'Верни JSON формата:',
    JSON.stringify(
      {
        focusCauseChain: payload.focusCauseChain,
        suggestions: [
          {
            title: 'string',
            solutionType: 'process_change | technical_change | people_or_communication_change',
            rationale: 'string',
            expectedImpact: 'low | medium | high',
            risks: ['string'],
            firstStep: 'string',
            whyNotChosen: ['string', 'string'],
          },
        ],
      },
      null,
      2
    ),
    '',
    'Ограничения: ровно 3 suggestions, 1-3 риска на вариант, whyNotChosen ровно 2 пункта.',
  ].join('\n');
}

function toErrorMessage(status, text) {
  return `AI provider error ${status}: ${String(text || '').slice(0, 500)}`;
}

function toAbortMessage(timeoutMs) {
  return `AI request timeout after ${timeoutMs}ms`;
}

function extractJsonObject(text) {
  const raw = String(text || '').trim();
  if (!raw) throw new Error('AI provider returned empty content');
  try {
    return JSON.parse(raw);
  } catch {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start !== -1 && end !== -1 && end > start) {
      return JSON.parse(raw.slice(start, end + 1));
    }
    throw new Error('AI provider returned non-JSON content');
  }
}

function isChadProvider(apiKey) {
  if (DEFAULT_PROVIDER === 'chad') return true;
  if (String(apiKey || '').startsWith('chad-')) return true;
  const base = DEFAULT_BASE_URL.toLowerCase();
  return base.includes('ask.chadgpt.ru') || base.includes('chadgpt.ru');
}

function resolveOpenAiUrl() {
  const base = DEFAULT_BASE_URL.replace(/\/+$/, '');
  if (base.endsWith('/chat/completions')) return base;
  if (base.endsWith('/v1')) return `${base}/chat/completions`;
  return `${base}/v1/chat/completions`;
}

function resolveChadUrl() {
  const base = DEFAULT_BASE_URL.replace(/\/+$/, '');
  if (/\/api\/public\/[^/]+$/.test(base)) return base;
  if (base.endsWith('/api/public')) return `${base}/${DEFAULT_MODEL}`;
  return `${base}/api/public/${DEFAULT_MODEL}`;
}

function normalizeSuggestion(raw) {
  return {
    title: String(raw?.title || '').trim(),
    solutionType: String(raw?.solutionType || '').trim(),
    rationale: String(raw?.rationale || '').trim(),
    expectedImpact: String(raw?.expectedImpact || '').trim(),
    risks: Array.isArray(raw?.risks) ? raw.risks.map((x) => String(x).trim()).filter(Boolean) : [],
    firstStep: String(raw?.firstStep || '').trim(),
    whyNotChosen: Array.isArray(raw?.whyNotChosen)
      ? raw.whyNotChosen.map((x) => String(x).trim()).filter(Boolean)
      : [],
  };
}

function validateResponse(data) {
  if (!data || !Array.isArray(data.suggestions)) {
    throw new Error('AI response has invalid shape: suggestions[] is required');
  }
  if (data.suggestions.length !== 3) {
    throw new Error('AI response must contain exactly 3 suggestions');
  }
  const normalized = data.suggestions.map(normalizeSuggestion);
  const typeSet = new Set(normalized.map((x) => x.solutionType));
  if (typeSet.size !== 3) {
    throw new Error('solutionType must be unique across 3 suggestions');
  }
  normalized.forEach((s, idx) => {
    if (!s.title || !s.rationale || !s.firstStep) {
      throw new Error(`suggestion[${idx}] must contain title/rationale/firstStep`);
    }
    if (!ALLOWED_TYPES.has(s.solutionType)) {
      throw new Error(`suggestion[${idx}] has invalid solutionType`);
    }
    if (!ALLOWED_IMPACT.has(s.expectedImpact)) {
      throw new Error(`suggestion[${idx}] has invalid expectedImpact`);
    }
    if (s.risks.length < 1 || s.risks.length > 3) {
      throw new Error(`suggestion[${idx}] must include 1-3 risks`);
    }
    if (s.whyNotChosen.length !== 2) {
      throw new Error(`suggestion[${idx}] must include exactly 2 whyNotChosen items`);
    }
  });
  return normalized;
}

async function requestSuggestions(payload) {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) {
    throw new Error('AI_API_KEY is not configured');
  }

  const requestOpenAi = async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
    try {
      const response = await fetch(resolveOpenAiUrl(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: DEFAULT_MODEL,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: buildSystemPrompt() },
            { role: 'user', content: buildUserPrompt(payload) },
          ],
        }),
        signal: controller.signal,
      });
      const text = await response.text();
      if (!response.ok) {
        throw new Error(toErrorMessage(response.status, text));
      }
      const body = JSON.parse(text);
      const content = body?.choices?.[0]?.message?.content;
      const parsed = extractJsonObject(content);
      return validateResponse(parsed);
    } catch (err) {
      if (err && typeof err === 'object' && 'name' in err && err.name === 'AbortError') {
        throw new Error(toAbortMessage(DEFAULT_TIMEOUT_MS));
      }
      throw err;
    } finally {
      clearTimeout(timeout);
    }
  };

  const requestChad = async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
    try {
      const response = await fetch(resolveChadUrl(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          api_key: apiKey,
          message: buildUserPrompt(payload),
          history: [{ role: 'system', content: buildSystemPrompt() }],
        }),
        signal: controller.signal,
      });
      const text = await response.text();
      if (!response.ok) {
        throw new Error(toErrorMessage(response.status, text));
      }
      const body = JSON.parse(text);
      if (!body?.is_success) {
        throw new Error(`AI provider error: ${body?.error_message || 'unknown error'}`);
      }
      const parsed = extractJsonObject(body?.response);
      return validateResponse(parsed);
    } catch (err) {
      if (err && typeof err === 'object' && 'name' in err && err.name === 'AbortError') {
        throw new Error(toAbortMessage(DEFAULT_TIMEOUT_MS));
      }
      throw err;
    } finally {
      clearTimeout(timeout);
    }
  };

  const runWithRetry = async (fn) => {
    try {
      return await fn();
    } catch (err) {
      const first = err instanceof Error ? err.message : String(err);
      return fn().catch((err2) => {
        const second = err2 instanceof Error ? err2.message : String(err2);
        throw new Error(`${first}; retry failed: ${second}`);
      });
    }
  };

  if (isChadProvider(apiKey)) {
    return runWithRetry(requestChad);
  }
  return runWithRetry(requestOpenAi);
}

module.exports = {
  requestSuggestions,
};

