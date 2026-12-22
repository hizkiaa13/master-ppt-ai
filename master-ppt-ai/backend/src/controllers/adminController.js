const { supabase } = require('../config/supabase');

const AI_CHECK_COOLDOWN_MS = 60 * 1000;
let lastAiCheckCache = null;

function resetAiHealthCache() {
  lastAiCheckCache = null;
}

function parseJSON(str, fallback = null) {
  if (!str) return fallback;
  if (typeof str === 'object') return str;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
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

function maskEmail(email) {
  if (!email || typeof email !== 'string') return '***';
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex === -1) {
    return `${trimmed.slice(0, 2)}***`;
  }
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

function escapeCsvCell(val) {
  let str = val === null || val === undefined ? '' : String(val);
  // Protect spreadsheet tools from CSV formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Evaluate DB health thresholds:
 * - normal: < 300ms
 * - slow: 300ms..1000ms
 * - error: error || > 1000ms
 */
function classifyDbLatency(responseTimeMs, dbError) {
  if (dbError || responseTimeMs > 1000) {
    return {
      status: 'error',
      label: 'Bermasalah',
      message: dbError
        ? `Koneksi basis data gagal: ${dbError.message || 'kesalahan tidak diketahui'}`
        : `Waktu respons basis data melebihi 1000 ms (${responseTimeMs} ms).`,
    };
  }
  if (responseTimeMs >= 300) {
    return {
      status: 'slow',
      label: 'Lambat',
      message: `Koneksi berhasil namun respons lambat (${responseTimeMs} ms).`,
    };
  }
  return {
    status: 'normal',
    label: 'Normal',
    message: 'Koneksi basis data berjalan cepat dan stabil.',
  };
}

/**
 * Fetch users defensively (compatible before/after role & last_login_at SQL migration)
 */
async function fetchAllUsersSafe(dbClient = supabase) {
  let { data, error } = await dbClient
    .from('ppt_users')
    .select('id, email, name, role, last_login_at, created_at, updated_at');

  if (error && (error.code === '42703' || /role|last_login_at/.test(String(error.message || '')))) {
    const fallback = await dbClient
      .from('ppt_users')
      .select('id, email, name, created_at, updated_at');
    data = (fallback.data || []).map((u) => ({
      ...u,
      role: 'user',
      last_login_at: null,
    }));
    error = fallback.error;
  }

  return { data: data || [], error };
}

/**
 * GET /api/admin/health/database
 */
async function checkDatabaseHealth(req, res, deps = {}) {
  const dbClient = deps.supabase || supabase;
  const checkedAt = new Date().toISOString();
  const startedNs = process.hrtime.bigint();

  try {
    const { count, error } = await dbClient
      .from('ppt_users')
      .select('id', { count: 'exact', head: true })
      .limit(1);

    const elapsedMs = Number(process.hrtime.bigint() - startedNs) / 1e6;
    const responseTimeMs = Math.max(1, Math.round(elapsedMs));
    const classification = classifyDbLatency(responseTimeMs, error);

    return res.json({
      success: true,
      data: {
        ...classification,
        responseTimeMs,
        checkedAt,
        tableChecked: 'ppt_users',
        totalRowsSampled: typeof count === 'number' ? count : null,
      },
    });
  } catch (err) {
    const elapsedMs = Number(process.hrtime.bigint() - startedNs) / 1e6;
    const responseTimeMs = Math.max(1, Math.round(elapsedMs));
    const classification = classifyDbLatency(responseTimeMs, err);

    return res.json({
      success: true,
      data: {
        ...classification,
        responseTimeMs,
        checkedAt,
        tableChecked: 'ppt_users',
        totalRowsSampled: null,
      },
    });
  }
}

/**
 * GET /api/admin/health/ai
 * Sends lightweight Gemini request capped by 60s cooldown so quota is protected
 */
async function checkAiHealth(req, res, deps = {}) {
  const nowMs = Date.now();
  const bypassCooldown = Boolean(deps.bypassCooldown);

  if (!bypassCooldown && lastAiCheckCache && nowMs - lastAiCheckCache.checkedAtMs < AI_CHECK_COOLDOWN_MS) {
    const remainingSec = Math.max(1, Math.ceil((AI_CHECK_COOLDOWN_MS - (nowMs - lastAiCheckCache.checkedAtMs)) / 1000));
    return res.json({
      success: true,
      data: {
        ...lastAiCheckCache.payload,
        cached: true,
        cooldownSeconds: Math.round(AI_CHECK_COOLDOWN_MS / 1000),
        cooldownRemainingSeconds: remainingSec,
        nextAllowedAt: new Date(lastAiCheckCache.checkedAtMs + AI_CHECK_COOLDOWN_MS).toISOString(),
      },
    });
  }

  const apiKey = deps.apiKey !== undefined ? deps.apiKey : process.env.GEMINI_API_KEY;
  const modelName = deps.modelName || process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const fetchFn = deps.fetchFn || global.fetch;
  const checkedAt = new Date().toISOString();
  const maskedKey = maskApiKey(apiKey);

  if (!apiKey || apiKey === 'your_gemini_api_key_here' || apiKey.trim() === '') {
    const payload = {
      status: 'error',
      label: 'Bermasalah',
      model: modelName,
      maskedKey,
      responseTimeMs: 0,
      checkedAt,
      message: 'GEMINI_API_KEY belum dikonfigurasi pada server.',
      quotaInfo: 'Tidak tersedia',
    };
    lastAiCheckCache = { checkedAtMs: nowMs, payload };
    return res.json({
      success: true,
      data: {
        ...payload,
        cached: false,
        cooldownSeconds: 60,
        cooldownRemainingSeconds: 60,
        nextAllowedAt: new Date(nowMs + AI_CHECK_COOLDOWN_MS).toISOString(),
      },
    });
  }

  const startedNs = process.hrtime.bigint();
  const timeoutMs = deps.timeoutMs || 15000;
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
        generationConfig: { maxOutputTokens: 8, temperature: 0 },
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

      const payload = {
        status: 'error',
        label: 'Bermasalah',
        model: modelName,
        maskedKey,
        responseTimeMs,
        checkedAt,
        message: friendlyMessage,
        quotaInfo: isQuota ? 'Kuota habis / terkena rate limit (429)' : quotaInfo,
      };
      lastAiCheckCache = { checkedAtMs: nowMs, payload };
      return res.json({
        success: true,
        data: {
          ...payload,
          cached: false,
          cooldownSeconds: 60,
          cooldownRemainingSeconds: 60,
          nextAllowedAt: new Date(nowMs + AI_CHECK_COOLDOWN_MS).toISOString(),
        },
      });
    }

    const candidateText =
      rawBody?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || '';

    if (!candidateText) {
      const payload = {
        status: 'error',
        label: 'Bermasalah',
        model: modelName,
        maskedKey,
        responseTimeMs,
        checkedAt,
        message: 'Gemini merespons tanpa keluaran teks.',
        quotaInfo,
      };
      lastAiCheckCache = { checkedAtMs: nowMs, payload };
      return res.json({
        success: true,
        data: {
          ...payload,
          cached: false,
          cooldownSeconds: 60,
          cooldownRemainingSeconds: 60,
          nextAllowedAt: new Date(nowMs + AI_CHECK_COOLDOWN_MS).toISOString(),
        },
      });
    }

    const isSlow = responseTimeMs > 10000;
    const payload = {
      status: isSlow ? 'slow' : 'normal',
      label: isSlow ? 'Lambat' : 'Normal',
      model: modelName,
      maskedKey,
      responseTimeMs,
      checkedAt,
      message: isSlow
        ? `Respons Gemini diterima namun melebihi 10 detik (${responseTimeMs} ms).`
        : 'API Key Gemini aktif dan merespons dengan baik.',
      quotaInfo,
    };

    lastAiCheckCache = { checkedAtMs: nowMs, payload };
    return res.json({
      success: true,
      data: {
        ...payload,
        cached: false,
        cooldownSeconds: 60,
        cooldownRemainingSeconds: 60,
        nextAllowedAt: new Date(nowMs + AI_CHECK_COOLDOWN_MS).toISOString(),
      },
    });
  } catch (err) {
    clearTimeout(timer);
    const responseTimeMs = Math.max(1, Math.round(Number(process.hrtime.bigint() - startedNs) / 1e6));
    const isAbort = err.name === 'AbortError';
    const payload = {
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
    lastAiCheckCache = { checkedAtMs: nowMs, payload };
    return res.json({
      success: true,
      data: {
        ...payload,
        cached: false,
        cooldownSeconds: 60,
        cooldownRemainingSeconds: 60,
        nextAllowedAt: new Date(nowMs + AI_CHECK_COOLDOWN_MS).toISOString(),
      },
    });
  }
}

/**
 * GET /api/admin/stats
 */
async function getAdminStats(req, res, deps = {}) {
  const dbClient = deps.supabase || supabase;

  try {
    const now = deps.now ? new Date(deps.now) : new Date();
    const sevenDaysAgoMs = now.getTime() - 7 * 24 * 60 * 60 * 1000;
    const thirtyDaysAgoMs = now.getTime() - 30 * 24 * 60 * 60 * 1000;

    const [usersRes, draftsRes, mastersRes] = await Promise.all([
      fetchAllUsersSafe(dbClient),
      dbClient.from('drafts').select('id, user_id, updated_at, created_at'),
      dbClient.from('master_histories').select('id, user_id, created_at'),
    ]);

    if (usersRes.error) throw usersRes.error;
    if (draftsRes.error) throw draftsRes.error;
    if (mastersRes.error) throw mastersRes.error;

    const users = usersRes.data || [];
    const drafts = draftsRes.data || [];
    const masters = mastersRes.data || [];

    const totalUsers = users.length;
    let newUsers7Days = 0;
    let newUsers30Days = 0;

    // 30-day registration daily buckets
    const dayMap = new Map();
    const registrationSeries = [];
    for (let offset = 29; offset >= 0; offset--) {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - offset);
      const isoDay = d.toISOString().slice(0, 10);
      const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = { date: isoDay, label, count: 0 };
      dayMap.set(isoDay, bucket);
      registrationSeries.push(bucket);
    }

    const activeUserSet = new Set();

    users.forEach((u) => {
      const createdMs = u.created_at ? new Date(u.created_at).getTime() : 0;
      if (createdMs >= sevenDaysAgoMs) newUsers7Days++;
      if (createdMs >= thirtyDaysAgoMs) newUsers30Days++;

      if (u.created_at) {
        const key = new Date(u.created_at).toISOString().slice(0, 10);
        if (dayMap.has(key)) {
          dayMap.get(key).count += 1;
        }
      }

      const lastLoginMs = u.last_login_at ? new Date(u.last_login_at).getTime() : 0;
      if (lastLoginMs >= sevenDaysAgoMs) {
        activeUserSet.add(u.id);
      }
    });

    const masterCreatorSet = new Set();
    masters.forEach((m) => {
      if (m.user_id) masterCreatorSet.add(m.user_id);
      const createdMs = m.created_at ? new Date(m.created_at).getTime() : 0;
      if (createdMs >= sevenDaysAgoMs && m.user_id) {
        activeUserSet.add(m.user_id);
      }
    });

    drafts.forEach((d) => {
      const updatedMs = (d.updated_at || d.created_at) ? new Date(d.updated_at || d.created_at).getTime() : 0;
      if (updatedMs >= sevenDaysAgoMs && d.user_id) {
        activeUserSet.add(d.user_id);
      }
    });

    return res.json({
      success: true,
      data: {
        totalUsers,
        newUsers7Days,
        newUsers30Days,
        usersWithMaster: masterCreatorSet.size,
        activeUsers7Days: activeUserSet.size,
        totalDrafts: drafts.length,
        totalMasters: masters.length,
        registrationSeries,
        checkedAt: now.toISOString(),
      },
    });
  } catch (error) {
    console.error('Admin stats error:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memuat statistik pengguna.',
    });
  }
}

/**
 * GET /api/admin/users
 */
async function getAdminUsers(req, res, deps = {}) {
  const dbClient = deps.supabase || supabase;

  try {
    const search = (req.query.search || '').trim().toLowerCase();
    const roleFilter = (req.query.role || 'all').toLowerCase();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));

    const [usersRes, draftsRes, mastersRes] = await Promise.all([
      fetchAllUsersSafe(dbClient),
      dbClient.from('drafts').select('user_id'),
      dbClient.from('master_histories').select('user_id'),
    ]);

    if (usersRes.error) throw usersRes.error;

    const draftCounts = new Map();
    (draftsRes.data || []).forEach((d) => {
      draftCounts.set(d.user_id, (draftCounts.get(d.user_id) || 0) + 1);
    });

    const masterCounts = new Map();
    (mastersRes.data || []).forEach((m) => {
      masterCounts.set(m.user_id, (masterCounts.get(m.user_id) || 0) + 1);
    });

    let list = (usersRes.data || []).map((u) => ({
      id: u.id,
      name: u.name || 'Pengguna',
      emailMasked: maskEmail(u.email),
      rawEmailForSearch: (u.email || '').toLowerCase(),
      role: u.role === 'admin' ? 'admin' : 'user',
      draftCount: draftCounts.get(u.id) || 0,
      masterCount: masterCounts.get(u.id) || 0,
      createdAt: u.created_at,
      lastLoginAt: u.last_login_at || null,
    }));

    if (roleFilter === 'admin' || roleFilter === 'user') {
      list = list.filter((u) => u.role === roleFilter);
    }

    if (search) {
      list = list.filter(
        (u) =>
          u.name.toLowerCase().includes(search) ||
          u.emailMasked.toLowerCase().includes(search) ||
          u.rawEmailForSearch.includes(search)
      );
    }

    list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const offset = (page - 1) * limit;
    const paginated = list.slice(offset, offset + limit).map(({ rawEmailForSearch, ...safe }) => safe);

    return res.json({
      success: true,
      data: paginated,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    });
  } catch (error) {
    console.error('Admin users error:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memuat daftar pengguna.',
    });
  }
}

/**
 * Helper to fetch and normalize all master & draft rows across all users
 */
async function buildContentItems(dbClient, query = {}) {
  const [usersRes, draftsRes, mastersRes] = await Promise.all([
    fetchAllUsersSafe(dbClient),
    dbClient
      .from('drafts')
      .select('id, user_id, custom_title, output_language, slide_count, layout_mode, generated_slides, edited_slides, created_at, updated_at'),
    dbClient
      .from('master_histories')
      .select('id, user_id, theme_name, custom_layouts, slide_previews, edited_slides, created_at, title, slide_count, output_language, layout_mode, final_data'),
  ]);

  // Fallback if extended columns in master_histories aren't present on an older DB
  let mastersData = mastersRes.data;
  if (mastersRes.error && /column .* does not exist/i.test(mastersRes.error.message || '')) {
    const fallbackMasters = await dbClient
      .from('master_histories')
      .select('id, user_id, theme_name, custom_layouts, slide_previews, edited_slides, created_at');
    if (fallbackMasters.error) throw fallbackMasters.error;
    mastersData = fallbackMasters.data;
  } else if (mastersRes.error) {
    throw mastersRes.error;
  }

  let draftsData = draftsRes.data;
  if (draftsRes.error && /column .* does not exist/i.test(draftsRes.error.message || '')) {
    const fallbackDrafts = await dbClient
      .from('drafts')
      .select('id, user_id, custom_title, slide_count, generated_slides, edited_slides, created_at, updated_at');
    if (fallbackDrafts.error) throw fallbackDrafts.error;
    draftsData = fallbackDrafts.data;
  } else if (draftsRes.error) {
    throw draftsRes.error;
  }

  if (usersRes.error) throw usersRes.error;

  const userMap = new Map();
  (usersRes.data || []).forEach((u) => {
    userMap.set(u.id, {
      email: u.email || '',
      emailMasked: maskEmail(u.email),
      name: u.name || 'Pengguna',
    });
  });

  const items = [];

  (mastersData || []).forEach((m) => {
    const owner = userMap.get(m.user_id) || { email: '', emailMasked: '***', name: 'Pengguna' };
    const parsedLayouts = parseJSON(m.custom_layouts, {}) || {};
    const slides =
      parseJSON(m.final_data, null) ||
      parseJSON(m.edited_slides, null) ||
      parseJSON(m.slide_previews, []) ||
      [];

    items.push({
      id: m.id,
      type: 'master',
      title: m.title || parsedLayouts.title || m.theme_name || 'Base Master PowerPoint',
      ownerEmailMasked: owner.emailMasked,
      ownerName: owner.name,
      _rawOwnerEmail: owner.email.toLowerCase(),
      slideCount: Number(m.slide_count || parsedLayouts.slideCount || slides.length || 0),
      outputLanguage: (m.output_language || parsedLayouts.outputLanguage || 'id').toLowerCase(),
      layoutMode: (m.layout_mode || parsedLayouts.layoutMode || 'auto').toLowerCase(),
      createdAt: m.created_at,
      updatedAt: m.created_at,
    });
  });

  (draftsData || []).forEach((d) => {
    const owner = userMap.get(d.user_id) || { email: '', emailMasked: '***', name: 'Pengguna' };
    const slides = parseJSON(d.edited_slides, null) || parseJSON(d.generated_slides, []) || [];

    items.push({
      id: d.id,
      type: 'draft',
      title: d.custom_title || 'Tanpa Judul',
      ownerEmailMasked: owner.emailMasked,
      ownerName: owner.name,
      _rawOwnerEmail: owner.email.toLowerCase(),
      slideCount: Number(d.slide_count || slides.length || 0),
      outputLanguage: (d.output_language || 'id').toLowerCase(),
      layoutMode: (d.layout_mode || 'auto').toLowerCase(),
      createdAt: d.created_at,
      updatedAt: d.updated_at || d.created_at,
    });
  });

  // Filtering
  const search = (query.search || '').trim().toLowerCase();
  const typeFilter = (query.type || 'all').toLowerCase();
  const dateFrom = query.dateFrom ? new Date(query.dateFrom).getTime() : null;
  const dateTo = query.dateTo ? new Date(`${query.dateTo}T23:59:59.999Z`).getTime() : null;

  let filtered = items;

  if (typeFilter === 'master' || typeFilter === 'draft') {
    filtered = filtered.filter((item) => item.type === typeFilter);
  }

  if (search) {
    filtered = filtered.filter(
      (item) =>
        item.title.toLowerCase().includes(search) ||
        item.ownerEmailMasked.toLowerCase().includes(search) ||
        item._rawOwnerEmail.includes(search)
    );
  }

  if (dateFrom && !Number.isNaN(dateFrom)) {
    filtered = filtered.filter((item) => new Date(item.createdAt).getTime() >= dateFrom);
  }

  if (dateTo && !Number.isNaN(dateTo)) {
    filtered = filtered.filter((item) => new Date(item.createdAt).getTime() <= dateTo);
  }

  // Sorting
  const sortBy = query.sortBy || 'updatedAt';
  const sortOrder = (query.sortOrder || 'desc').toLowerCase() === 'asc' ? 1 : -1;

  filtered.sort((a, b) => {
    let valA;
    let valB;
    switch (sortBy) {
      case 'title':
        valA = a.title.toLowerCase();
        valB = b.title.toLowerCase();
        return valA.localeCompare(valB) * sortOrder;
      case 'type':
        return a.type.localeCompare(b.type) * sortOrder;
      case 'slideCount':
        return (a.slideCount - b.slideCount) * sortOrder;
      case 'createdAt':
        valA = new Date(a.createdAt || 0).getTime();
        valB = new Date(b.createdAt || 0).getTime();
        return (valA - valB) * sortOrder;
      case 'updatedAt':
      default:
        valA = new Date(a.updatedAt || a.createdAt || 0).getTime();
        valB = new Date(b.updatedAt || b.createdAt || 0).getTime();
        return (valA - valB) * sortOrder;
    }
  });

  return filtered;
}

/**
 * GET /api/admin/content
 */
async function getAdminContent(req, res, deps = {}) {
  const dbClient = deps.supabase || supabase;

  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));

    const filtered = await buildContentItems(dbClient, req.query);
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * limit;

    const paginated = filtered
      .slice(offset, offset + limit)
      .map(({ _rawOwnerEmail, ...safe }) => safe);

    return res.json({
      success: true,
      data: paginated,
      pagination: {
        page: safePage,
        limit,
        total,
        totalPages,
      },
    });
  } catch (error) {
    console.error('Admin content error:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memuat daftar konten pengguna.',
    });
  }
}

/**
 * GET /api/admin/content/export
 * Export filtered content list as CSV (NO slide contents, NO sensitive data)
 */
async function exportAdminContentCsv(req, res, deps = {}) {
  const dbClient = deps.supabase || supabase;

  try {
    const filtered = await buildContentItems(dbClient, req.query);

    const headers = [
      'Judul Presentasi',
      'Email Pemilik (Tersamar)',
      'Jenis Konten',
      'Jumlah Slide',
      'Bahasa Output',
      'Mode Layout',
      'Tanggal Dibuat',
      'Terakhir Diubah',
    ];

    const lines = [headers.map(escapeCsvCell).join(',')];

    filtered.forEach((item) => {
      lines.push(
        [
          item.title,
          item.ownerEmailMasked,
          item.type === 'master' ? 'Master' : 'Draft',
          item.slideCount,
          (item.outputLanguage || 'id').toUpperCase(),
          item.layoutMode === 'manual' ? 'Manual' : 'Auto AI',
          item.createdAt || '',
          item.updatedAt || item.createdAt || '',
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    });

    const csvBody = '\uFEFF' + lines.join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="konten-pengguna-master-ppt.csv"');
    return res.status(200).send(csvBody);
  } catch (error) {
    console.error('Admin export CSV error:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengekspor data konten ke CSV.',
    });
  }
}

/**
 * GET /api/admin/content/:type/:id
 * Read-only slide summary modal data
 */
async function getAdminContentDetail(req, res, deps = {}) {
  const dbClient = deps.supabase || supabase;
  const { type, id } = req.params;

  if (!['master', 'draft'].includes(type)) {
    return res.status(400).json({
      success: false,
      message: 'Jenis konten tidak valid.',
    });
  }

  try {
    let record = null;
    let ownerEmailMasked = '***';
    let ownerName = 'Pengguna';
    let slidesRaw = [];
    let title = 'Tanpa Judul';
    let outputLanguage = 'id';
    let layoutMode = 'auto';

    if (type === 'master') {
      const { data, error } = await dbClient
        .from('master_histories')
        .select('id, user_id, theme_name, custom_layouts, slide_previews, edited_slides, created_at, title, slide_count, output_language, layout_mode, final_data')
        .eq('id', id)
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        return res.status(404).json({ success: false, message: 'Master tidak ditemukan.' });
      }
      record = data;
      const parsedLayouts = parseJSON(data.custom_layouts, {}) || {};
      title = data.title || parsedLayouts.title || data.theme_name || 'Base Master PowerPoint';
      outputLanguage = data.output_language || parsedLayouts.outputLanguage || 'id';
      layoutMode = data.layout_mode || parsedLayouts.layoutMode || 'auto';
      slidesRaw =
        parseJSON(data.final_data, null) ||
        parseJSON(data.edited_slides, null) ||
        parseJSON(data.slide_previews, []) ||
        [];
    } else {
      const { data, error } = await dbClient
        .from('drafts')
        .select('id, user_id, custom_title, custom_description, output_language, slide_count, layout_mode, generated_slides, edited_slides, created_at, updated_at')
        .eq('id', id)
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        return res.status(404).json({ success: false, message: 'Draft tidak ditemukan.' });
      }
      record = data;
      title = data.custom_title || 'Tanpa Judul';
      outputLanguage = data.output_language || 'id';
      layoutMode = data.layout_mode || 'auto';
      slidesRaw = parseJSON(data.edited_slides, null) || parseJSON(data.generated_slides, []) || [];
    }

    if (record.user_id) {
      const { data: owner } = await dbClient
        .from('ppt_users')
        .select('email, name')
        .eq('id', record.user_id)
        .maybeSingle();
      if (owner) {
        ownerEmailMasked = maskEmail(owner.email);
        ownerName = owner.name || 'Pengguna';
      }
    }

    // Build read-only sanitized slide summaries (no raw base64 images/binary)
    const slidesSummary = (Array.isArray(slidesRaw) ? slidesRaw : []).map((s, idx) => {
      const placeholders = Array.isArray(s.placeholders) ? s.placeholders : [];
      const titleP = placeholders.find(
        (p) => p.id?.startsWith('title') || p.name?.toLowerCase?.().includes('judul')
      );
      const subtitleP = placeholders.find((p) => p.id?.startsWith('subtitle'));
      const pointItems = placeholders
        .filter((p) => p.type === 'text' && !p.id?.startsWith('title') && !p.id?.startsWith('subtitle'))
        .map((p) => String(p.content || '').trim())
        .filter(Boolean);

      const fallbackContent = Array.isArray(s.content)
        ? s.content.map((c) => (typeof c === 'string' ? c : c?.text || c?.content || '')).filter(Boolean)
        : [];

      return {
        slideNumber: s.slideNumber || idx + 1,
        layoutId: s.layoutId || s.layout || '-',
        slideType: s.slideType || 'content',
        title: titleP?.content || s.title || `Slide ${idx + 1}`,
        subtitle: subtitleP?.content || s.subtitle || '',
        points: pointItems.length > 0 ? pointItems : fallbackContent,
      };
    });

    return res.json({
      success: true,
      data: {
        id: record.id,
        type,
        title,
        ownerEmailMasked,
        ownerName,
        outputLanguage,
        layoutMode,
        slideCount: slidesSummary.length || Number(record.slide_count || 0),
        createdAt: record.created_at,
        updatedAt: record.updated_at || record.created_at,
        readOnly: true,
        slidesSummary,
      },
    });
  } catch (error) {
    console.error('Admin content detail error:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memuat ringkasan konten slide.',
    });
  }
}

/**
 * GET /api/admin/logs
 */
async function getAdminAccessLogs(req, res, deps = {}) {
  const dbClient = deps.supabase || supabase;

  try {
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30));
    const { data, error } = await dbClient
      .from('admin_access_logs')
      .select('id, admin_email, method, endpoint, status_code, detail, created_at')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      // Graceful if table not yet migrated
      return res.json({ success: true, data: [], tableMissing: true });
    }

    return res.json({
      success: true,
      data: data || [],
    });
  } catch {
    return res.json({ success: true, data: [] });
  }
}

module.exports = {
  checkDatabaseHealth,
  checkAiHealth,
  getAdminStats,
  getAdminUsers,
  getAdminContent,
  exportAdminContentCsv,
  getAdminContentDetail,
  getAdminAccessLogs,
  resetAiHealthCache,
  classifyDbLatency,
  maskApiKey,
  maskEmail,
  escapeCsvCell,
};
