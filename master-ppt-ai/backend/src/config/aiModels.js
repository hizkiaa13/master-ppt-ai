/**
 * Single source of truth for active Gemini models, error classification,
 * and runtime unavailability tracking across all AI services.
 */

const PRIMARY_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const BACKUP_GEMINI_MODELS = ['gemini-3.1-flash-lite', 'gemini-helium'];
const ALL_GEMINI_MODELS = [PRIMARY_GEMINI_MODEL, ...BACKUP_GEMINI_MODELS];

// Tracks models that returned 404 / NOT_FOUND during the current process lifetime
const unavailableModels = new Set();

function markModelUnavailable(modelId, reason = '') {
  const clean = String(modelId || '').trim();
  if (!clean) return;
  if (!unavailableModels.has(clean)) {
    unavailableModels.add(clean);
    console.warn(`[AI Models] Menandai model "${clean}" tidak tersedia (404/NOT_FOUND) untuk proses berjalan.${reason ? ` (${reason})` : ''}`);
  }
}

function isModelUnavailable(modelId) {
  return unavailableModels.has(String(modelId || '').trim());
}

function getUnavailableModels() {
  return Array.from(unavailableModels);
}

function resetUnavailableModels() {
  unavailableModels.clear();
}

function getDefaultGeminiModel() {
  const envModel = (process.env.GEMINI_MODEL || '').trim();
  return envModel || PRIMARY_GEMINI_MODEL;
}

/**
 * Build deduplicated ordered model list:
 * 1. Explicit override (e.g. admin DB config or process.env.GEMINI_MODEL)
 * 2. Approved primary + backup models
 * Excludes models previously marked unavailable (404/NOT_FOUND) in this process.
 */
function getOrderedGeminiModels(preferredModel = null) {
  const raw = [
    preferredModel,
    (process.env.GEMINI_MODEL || '').trim(),
    PRIMARY_GEMINI_MODEL,
    ...BACKUP_GEMINI_MODELS,
  ].filter((m) => m && typeof m === 'string' && m.trim().length > 0);

  const unique = [...new Set(raw.map((m) => m.trim()))];
  return unique.filter((m) => !unavailableModels.has(m));
}

/**
 * Classify Gemini SDK / HTTP errors into actionable categories:
 * - 'not_found' (404 / NOT_FOUND / retired)
 * - 'rate_limit' (429 / quota exhausted)
 * - 'transient' (5xx / high demand / timeout / network abort)
 * - 'other'
 */
function classifyGeminiError(err) {
  const status = Number(err?.status || err?.statusCode || err?.response?.status || 0);
  const message = String(err?.message || '');
  const lower = message.toLowerCase();
  const name = String(err?.name || '');

  if (
    status === 404 ||
    /\b404\b/.test(lower) ||
    lower.includes('not_found') ||
    lower.includes('is not found') ||
    lower.includes('no longer available')
  ) {
    return 'not_found';
  }

  if (
    status === 429 ||
    /\b429\b/.test(lower) ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('too many requests')
  ) {
    return 'rate_limit';
  }

  if (
    (status >= 500 && status < 600) ||
    name === 'AbortError' ||
    /\b50[0234]\b/.test(lower) ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('unavailable') ||
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('aborted') ||
    lower.includes('etimedout') ||
    lower.includes('econnreset') ||
    lower.includes('fetch failed')
  ) {
    return 'transient';
  }

  return 'other';
}

module.exports = {
  PRIMARY_GEMINI_MODEL,
  BACKUP_GEMINI_MODELS,
  ALL_GEMINI_MODELS,
  markModelUnavailable,
  isModelUnavailable,
  getUnavailableModels,
  resetUnavailableModels,
  getDefaultGeminiModel,
  getOrderedGeminiModels,
  classifyGeminiError,
};
