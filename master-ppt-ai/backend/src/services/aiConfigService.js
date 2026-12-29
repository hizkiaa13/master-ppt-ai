const crypto = require('crypto');
const { supabase } = require('../config/supabase');
const { PRIMARY_GEMINI_MODEL, getDefaultGeminiModel } = require('../config/aiModels');

const KEY_GEMINI_API = 'gemini_api_key';
const KEY_GEMINI_MODEL = 'gemini_model';
const SETTINGS_CACHE_TTL_MS = 30 * 1000;

let cachedAiConfig = null;
let cachedAtMs = 0;

function invalidateAiConfigCache() {
  cachedAiConfig = null;
  cachedAtMs = 0;
}

function getEncryptionKeyBuffer() {
  const secret =
    process.env.SETTINGS_ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    'master-ppt-ai-default-settings-key';
  return crypto.createHash('sha256').update(String(secret)).digest();
}

/**
 * Encrypt sensitive setting value using AES-256-GCM (format: iv:tag:cipherBase64)
 */
function encryptSetting(plainText) {
  const key = getEncryptionKeyBuffer();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

/**
 * Decrypt AES-256-GCM stored setting value
 */
function decryptSetting(storedValue) {
  if (!storedValue || typeof storedValue !== 'string') return null;
  const parts = storedValue.split(':');
  if (parts.length !== 3) return null;
  try {
    const key = getEncryptionKeyBuffer();
    const iv = Buffer.from(parts[0], 'base64');
    const tag = Buffer.from(parts[1], 'base64');
    const encrypted = Buffer.from(parts[2], 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

function maskApiKey(apiKey) {
  if (!apiKey || apiKey === 'your_gemini_api_key_here' || apiKey.trim() === '') {
    return 'Belum dikonfigurasi';
  }
  const clean = apiKey.trim();
  if (clean.length <= 8) {
    return `${clean.slice(0, 2)}••••`;
  }
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
}

/**
 * Read active Gemini API key and model (DB system_settings takes priority over .env)
 */
async function getEffectiveAiConfig(dbClient = supabase, options = {}) {
  const nowMs = Date.now();
  const useDefaultDb = dbClient === supabase && !options.bypassCache;

  if (useDefaultDb && cachedAiConfig && nowMs - cachedAtMs < SETTINGS_CACHE_TTL_MS) {
    return cachedAiConfig;
  }

  const envApiKey = (process.env.GEMINI_API_KEY || '').trim();
  const envModel = getDefaultGeminiModel();

  let dbApiKey = null;
  let dbModel = null;
  let updatedAt = null;
  let updatedBy = null;
  let tableReady = true;

  try {
    const { data, error } = await dbClient
      .from('system_settings')
      .select('setting_key, encrypted_value, updated_by, updated_at')
      .in('setting_key', [KEY_GEMINI_API, KEY_GEMINI_MODEL]);

    if (error) {
      tableReady = false;
    } else if (Array.isArray(data)) {
      data.forEach((row) => {
        if (row.setting_key === KEY_GEMINI_API) {
          const val = decryptSetting(row.encrypted_value);
          if (val && val.trim()) {
            dbApiKey = val.trim();
            updatedAt = row.updated_at || updatedAt;
            updatedBy = row.updated_by || updatedBy;
          }
        } else if (row.setting_key === KEY_GEMINI_MODEL) {
          const val = decryptSetting(row.encrypted_value);
          if (val && val.trim()) {
            dbModel = val.trim();
            if (!updatedAt || (row.updated_at && row.updated_at > updatedAt)) {
              updatedAt = row.updated_at;
              updatedBy = row.updated_by || updatedBy;
            }
          }
        }
      });
    }
  } catch {
    tableReady = false;
  }

  const result = {
    apiKey: dbApiKey || envApiKey,
    model: dbModel || envModel,
    source: {
      apiKey: dbApiKey ? 'database' : 'env',
      model: dbModel ? 'database' : 'env',
    },
    updatedAt,
    updatedBy,
    tableReady,
  };

  if (useDefaultDb) {
    cachedAiConfig = result;
    cachedAtMs = nowMs;
  }

  return result;
}

/**
 * Save encrypted Gemini API key and/or model into system_settings
 */
async function saveAiConfig({ apiKey, model, adminEmail }, dbClient = supabase) {
  const nowIso = new Date().toISOString();
  const rows = [];

  if (typeof apiKey === 'string' && apiKey.trim()) {
    rows.push({
      setting_key: KEY_GEMINI_API,
      encrypted_value: encryptSetting(apiKey.trim()),
      updated_by: adminEmail || 'admin',
      updated_at: nowIso,
    });
  }

  if (typeof model === 'string' && model.trim()) {
    rows.push({
      setting_key: KEY_GEMINI_MODEL,
      encrypted_value: encryptSetting(model.trim()),
      updated_by: adminEmail || 'admin',
      updated_at: nowIso,
    });
  }

  if (rows.length === 0) {
    throw new Error('Tidak ada perubahan konfigurasi untuk disimpan.');
  }

  const { error } = await dbClient
    .from('system_settings')
    .upsert(rows, { onConflict: 'setting_key' });

  if (error) {
    if (error.code === '42P01' || /system_settings|does not exist/i.test(error.message || '')) {
      const schemaErr = new Error(
        'Tabel system_settings belum tersedia di Supabase. Jalankan blok migration terbaru di backend/supabase-migration.sql terlebih dahulu.'
      );
      schemaErr.code = 'TABLE_MISSING';
      throw schemaErr;
    }
    throw error;
  }

  invalidateAiConfigCache();
  return getEffectiveAiConfig(dbClient, { bypassCache: true });
}

/**
 * Remove DB overrides so AI config reverts to server .env
 */
async function resetAiConfig(dbClient = supabase) {
  const { error } = await dbClient
    .from('system_settings')
    .delete()
    .in('setting_key', [KEY_GEMINI_API, KEY_GEMINI_MODEL]);

  if (error && error.code !== '42P01') {
    throw error;
  }

  invalidateAiConfigCache();
  return getEffectiveAiConfig(dbClient, { bypassCache: true });
}

/**
 * Lightweight Gemini connection check shared between health check & admin key update validation
 */
async function testGeminiConnection({ apiKey, model, fetchFn = global.fetch, timeoutMs = 15000 }) {
  const checkedAt = new Date().toISOString();
  const modelName = (model || PRIMARY_GEMINI_MODEL).trim();
  const maskedKey = maskApiKey(apiKey);

  if (!apiKey || apiKey === 'your_gemini_api_key_here' || apiKey.trim() === '') {
    return {
      ok: false,
      status: 'error',
      label: 'Bermasalah',
      model: modelName,
      maskedKey,
      responseTimeMs: 0,
      checkedAt,
      message: 'GEMINI_API_KEY belum dikonfigurasi pada server.',
      quotaInfo: 'Tidak tersedia',
    };
  }

  const startedNs = process.hrtime.bigint();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelName
    )}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

    const response = await fetchFn(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'Balas tepat satu kata: OK' }] }],
        generationConfig: { maxOutputTokens: 256, temperature: 0 },
      }),
    });

    clearTimeout(timer);
    const responseTimeMs = Math.max(1, Math.round(Number(process.hrtime.bigint() - startedNs) / 1e6));

    const headerRemaining =
      response.headers?.get?.('x-ratelimit-remaining') ||
      response.headers?.get?.('x-ratelimit-remaining-requests') ||
      null;
    const quotaInfo = headerRemaining
      ? `Sisa limit header: ${headerRemaining}`
      : 'Tidak tersedia dari API penyedia (cek Google AI Studio)';

    const rawBody = await response.json().catch(() => ({}));

    if (!response.ok) {
      const apiErrMsg = rawBody?.error?.message || `HTTP ${response.status}`;
      const isQuota = response.status === 429 || /quota|rate|limit/i.test(apiErrMsg);
      const isInvalidKey =
        response.status === 400 ||
        response.status === 401 ||
        response.status === 403 ||
        /api key|invalid|permission/i.test(apiErrMsg);

      const friendlyMessage = isQuota
        ? `Kuota atau batas permintaan Gemini API habis: ${apiErrMsg}`
        : isInvalidKey
        ? `API key Gemini tidak valid atau ditolak: ${apiErrMsg}`
        : `Permintaan uji Gemini gagal (${response.status}): ${apiErrMsg}`;

      return {
        ok: false,
        httpStatus: response.status,
        status: 'error',
        label: 'Bermasalah',
        model: modelName,
        maskedKey,
        responseTimeMs,
        checkedAt,
        message: friendlyMessage,
        quotaInfo: isQuota ? 'Kuota habis / terkena rate limit (429)' : quotaInfo,
      };
    }

    const candidateText =
      rawBody?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || '';

    if (!candidateText) {
      return {
        ok: false,
        status: 'error',
        label: 'Bermasalah',
        model: modelName,
        maskedKey,
        responseTimeMs,
        checkedAt,
        message: 'Gemini merespons tanpa keluaran teks.',
        quotaInfo,
      };
    }

    const isSlow = responseTimeMs > 10000;
    const respondingModel = rawBody?.modelVersion || modelName;
    return {
      ok: true,
      status: isSlow ? 'slow' : 'normal',
      label: isSlow ? 'Lambat' : 'Normal',
      model: respondingModel,
      requestedModel: modelName,
      maskedKey,
      responseTimeMs,
      checkedAt,
      message: isSlow
        ? `Respons Gemini diterima namun melebihi 10 detik (${responseTimeMs} ms).`
        : 'API Key Gemini aktif dan merespons dengan baik.',
      quotaInfo,
    };
  } catch (err) {
    clearTimeout(timer);
    const responseTimeMs = Math.max(1, Math.round(Number(process.hrtime.bigint() - startedNs) / 1e6));
    const isAbort = err.name === 'AbortError';
    return {
      ok: false,
      status: 'error',
      label: 'Bermasalah',
      model: modelName,
      maskedKey,
      responseTimeMs,
      checkedAt,
      message: isAbort
        ? 'Permintaan uji ke Gemini API melebihi batas waktu (timeout).'
        : `Gagal menghubungi Gemini API: ${err.message}`,
      quotaInfo: 'Tidak tersedia',
    };
  }
}

module.exports = {
  KEY_GEMINI_API,
  KEY_GEMINI_MODEL,
  encryptSetting,
  decryptSetting,
  maskApiKey,
  invalidateAiConfigCache,
  getEffectiveAiConfig,
  saveAiConfig,
  resetAiConfig,
  testGeminiConnection,
};
