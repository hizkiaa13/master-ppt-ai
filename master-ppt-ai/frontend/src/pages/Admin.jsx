import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { adminService } from '../services/admin';
import toast from 'react-hot-toast';
import {
  Database,
  KeyRound,
  Users,
  RefreshCw,
  Download,
  Search,
  Eye,
  EyeOff,
  X,
  AlertCircle,
  Clock,
  FileSpreadsheet,
  Activity,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Shield,
  Lock,
  Check,
  RotateCcw,
} from 'lucide-react';

function formatDateTime(isoStr) {
  if (!isoStr) return '-';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatDateOnly(isoStr) {
  if (!isoStr) return '-';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function StatusIndicator({ status, label }) {
  const styles =
    status === 'normal'
      ? {
          dot: 'bg-emerald-500',
          badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          text: label || 'Normal',
        }
      : status === 'slow'
      ? {
          dot: 'bg-amber-500',
          badge: 'bg-amber-50 text-amber-800 border-amber-200',
          text: label || 'Lambat',
        }
      : {
          dot: 'bg-red-500',
          badge: 'bg-red-50 text-red-700 border-red-200',
          text: label || 'Bermasalah',
        };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${styles.badge}`}
    >
      <span className={`w-2 h-2 rounded-full ${styles.dot}`} />
      <span>{styles.text}</span>
    </span>
  );
}

function CardSkeleton() {
  return (
    <div className="bg-[#F9FAFB] border border-gray-200 rounded-xl p-5 space-y-3 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="h-4 w-28 bg-gray-200 rounded" />
        <div className="h-5 w-16 bg-gray-200 rounded-full" />
      </div>
      <div className="h-7 w-24 bg-gray-200 rounded" />
      <div className="h-3 w-40 bg-gray-200 rounded" />
    </div>
  );
}

function RegistrationBarChart({ series = [] }) {
  if (!series || series.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-xs text-gray-500">
        Belum ada data pendaftaran dalam 30 hari terakhir.
      </div>
    );
  }

  const maxCount = Math.max(1, ...series.map((d) => d.count || 0));

  return (
    <div className="space-y-3">
      <div className="flex items-end gap-1 sm:gap-1.5 h-44 pt-4 border-b border-gray-200">
        {series.map((item) => {
          const ratio = (item.count || 0) / maxCount;
          const heightPct = item.count > 0 ? Math.max(10, Math.round(ratio * 100)) : 3;
          return (
            <div
              key={item.date}
              className="flex-1 h-full flex flex-col justify-end items-center group relative"
            >
              <div className="opacity-0 group-hover:opacity-100 pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap bg-gray-900 text-white text-[10px] font-medium px-2 py-0.5 rounded shadow-sm z-10 transition-opacity">
                {item.date}: {item.count} akun
              </div>
              <div
                className={`w-full rounded-t transition-colors ${
                  item.count > 0
                    ? 'bg-gray-900 group-hover:bg-gray-700'
                    : 'bg-gray-200 group-hover:bg-gray-300'
                }`}
                style={{ height: `${heightPct}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between text-[10px] font-mono text-gray-500">
        <span>{series[0]?.label || ''}</span>
        <span>{series[Math.floor(series.length / 2)]?.label || ''}</span>
        <span>{series[series.length - 1]?.label || 'Hari ini'}</span>
      </div>
    </div>
  );
}

export default function AdminPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = ['overview', 'users', 'content', 'health'].includes(searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'overview';

  const setTab = (tabId) => {
    setSearchParams({ tab: tabId });
  };

  // Health states
  const [dbHealth, setDbHealth] = useState(null);
  const [dbLoading, setDbLoading] = useState(true);
  const [dbError, setDbError] = useState(null);

  const [aiHealth, setAiHealth] = useState(null);
  const [aiLoading, setAiLoading] = useState(true);
  const [aiError, setAiError] = useState(null);
  const [aiCooldownLeft, setAiCooldownLeft] = useState(0);

  // Stats states
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState(null);

  // Users states
  const [usersList, setUsersList] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState(null);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [usersPage, setUsersPage] = useState(1);
  const [usersPagination, setUsersPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });

  // Content states (full tab + overview recent slice)
  const [recentContent, setRecentContent] = useState([]);
  const [recentLoading, setRecentLoading] = useState(true);
  const [contentRows, setContentRows] = useState([]);
  const [contentLoading, setContentLoading] = useState(false);
  const [contentError, setContentError] = useState(null);
  const [contentFilters, setContentFilters] = useState({
    search: '',
    type: 'all',
    dateFrom: '',
    dateTo: '',
    sortBy: 'updatedAt',
    sortOrder: 'desc',
    page: 1,
    limit: 20,
  });
  const [contentPagination, setContentPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [exportingCsv, setExportingCsv] = useState(false);

  // Read-only detail modal state
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState(null);

  // Audit logs
  const [accessLogs, setAccessLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);

  // AI settings (dynamic encrypted API key & model override)
  const [aiSettings, setAiSettings] = useState(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showApiKeyInput, setShowApiKeyInput] = useState(false);
  const [modelPreset, setModelPreset] = useState('gemini-2.0-flash');
  const [customModelInput, setCustomModelInput] = useState('');
  const [validateBeforeSave, setValidateBeforeSave] = useState(true);
  const [savingAiSettings, setSavingAiSettings] = useState(false);
  const [aiSettingsError, setAiSettingsError] = useState(null);
  const [canForceSaveAi, setCanForceSaveAi] = useState(false);

  const isMountedRef = useRef(true);

  const fetchDbHealth = useCallback(async () => {
    setDbLoading(true);
    setDbError(null);
    try {
      const res = await adminService.getDatabaseHealth();
      if (!isMountedRef.current) return;
      if (res?.success) setDbHealth(res.data);
      else setDbError(res?.message || 'Gagal memeriksa basis data.');
    } catch (err) {
      if (!isMountedRef.current) return;
      setDbError(err?.response?.data?.message || 'Gagal memeriksa koneksi basis data.');
    } finally {
      if (isMountedRef.current) setDbLoading(false);
    }
  }, []);

  const fetchAiHealth = useCallback(async (isManual = false) => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await adminService.getAiHealth();
      if (!isMountedRef.current) return;
      if (res?.success) {
        setAiHealth(res.data);
        const rem = Number(res.data?.cooldownRemainingSeconds || 0);
        if (rem > 0) setAiCooldownLeft(rem);
        if (isManual && res.data?.cached) {
          toast(`Menunggu batas uji 1 menit (${rem} dtk tersisa).`, { icon: '⏱️' });
        }
      } else {
        setAiError(res?.message || 'Gagal menguji API Gemini.');
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      setAiError(err?.response?.data?.message || 'Gagal memeriksa kesehatan API Gemini.');
    } finally {
      if (isMountedRef.current) setAiLoading(false);
    }
  }, []);

  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    setStatsError(null);
    try {
      const res = await adminService.getStats();
      if (!isMountedRef.current) return;
      if (res?.success) setStats(res.data);
      else setStatsError(res?.message || 'Gagal memuat statistik.');
    } catch (err) {
      if (!isMountedRef.current) return;
      setStatsError(err?.response?.data?.message || 'Gagal memuat statistik pengguna.');
    } finally {
      if (isMountedRef.current) setStatsLoading(false);
    }
  }, []);

  const fetchRecentContent = useCallback(async () => {
    setRecentLoading(true);
    try {
      const res = await adminService.getContent({ page: 1, limit: 8, sortBy: 'updatedAt', sortOrder: 'desc' });
      if (!isMountedRef.current) return;
      if (res?.success) setRecentContent(res.data || []);
    } catch {
      // Handled gracefully in card
    } finally {
      if (isMountedRef.current) setRecentLoading(false);
    }
  }, []);

  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    setUsersError(null);
    try {
      const res = await adminService.getUsers({
        search: userSearch.trim() || undefined,
        role: userRoleFilter,
        page: usersPage,
        limit: 20,
      });
      if (!isMountedRef.current) return;
      if (res?.success) {
        setUsersList(res.data || []);
        if (res.pagination) setUsersPagination(res.pagination);
      } else {
        setUsersError(res?.message || 'Gagal memuat data pengguna.');
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      setUsersError(err?.response?.data?.message || 'Gagal memuat daftar pengguna.');
    } finally {
      if (isMountedRef.current) setUsersLoading(false);
    }
  }, [userSearch, userRoleFilter, usersPage]);

  const fetchContentList = useCallback(async () => {
    setContentLoading(true);
    setContentError(null);
    try {
      const params = {
        search: contentFilters.search.trim() || undefined,
        type: contentFilters.type,
        dateFrom: contentFilters.dateFrom || undefined,
        dateTo: contentFilters.dateTo || undefined,
        sortBy: contentFilters.sortBy,
        sortOrder: contentFilters.sortOrder,
        page: contentFilters.page,
        limit: contentFilters.limit,
      };
      const res = await adminService.getContent(params);
      if (!isMountedRef.current) return;
      if (res?.success) {
        setContentRows(res.data || []);
        if (res.pagination) setContentPagination(res.pagination);
      } else {
        setContentError(res?.message || 'Gagal memuat data konten.');
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      setContentError(err?.response?.data?.message || 'Gagal memuat daftar konten pengguna.');
    } finally {
      if (isMountedRef.current) setContentLoading(false);
    }
  }, [contentFilters]);

  const fetchLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const res = await adminService.getAccessLogs(30);
      if (!isMountedRef.current) return;
      if (res?.success) setAccessLogs(res.data || []);
    } catch {
      // Ignore optional logs failure
    } finally {
      if (isMountedRef.current) setLogsLoading(false);
    }
  }, []);

  const fetchAiSettings = useCallback(async () => {
    try {
      const res = await adminService.getAiSettings();
      if (!isMountedRef.current) return;
      if (res?.success) {
        setAiSettings(res.data);
        const m = res.data?.model || 'gemini-2.0-flash';
        const presets = ['gemini-2.0-flash', 'gemini-2.0-flash-lite', 'gemini-2.5-flash', 'gemini-1.5-flash'];
        if (presets.includes(m)) {
          setModelPreset(m);
          setCustomModelInput('');
        } else {
          setModelPreset('custom');
          setCustomModelInput(m);
        }
      }
    } catch {
      // Handled silently if optional
    }
  }, []);

  // Initial load + 60s auto-poll for DB health while page is open
  useEffect(() => {
    isMountedRef.current = true;
    fetchDbHealth();
    fetchAiHealth(false);
    fetchStats();
    fetchRecentContent();

    const dbInterval = setInterval(() => {
      fetchDbHealth();
    }, 60000);

    return () => {
      isMountedRef.current = false;
      clearInterval(dbInterval);
    };
  }, [fetchDbHealth, fetchAiHealth, fetchStats, fetchRecentContent]);

  // Countdown ticker for AI test rate limit
  useEffect(() => {
    if (aiCooldownLeft <= 0) return;
    const timer = setInterval(() => {
      setAiCooldownLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [aiCooldownLeft]);

  useEffect(() => {
    if (activeTab === 'users') fetchUsers();
  }, [activeTab, fetchUsers]);

  useEffect(() => {
    if (activeTab === 'content') fetchContentList();
  }, [activeTab, fetchContentList]);

  useEffect(() => {
    if (activeTab === 'health') {
      fetchLogs();
      fetchAiSettings();
    }
  }, [activeTab, fetchLogs, fetchAiSettings]);

  const handleSaveAiSettings = async (forceSave = false) => {
    const selectedModel = modelPreset === 'custom' ? customModelInput.trim() : modelPreset;
    const trimmedKey = apiKeyInput.trim();

    if (!trimmedKey && !selectedModel) {
      toast.error('Masukkan API key baru atau pilih model Gemini.');
      return;
    }

    setSavingAiSettings(true);
    setAiSettingsError(null);
    setCanForceSaveAi(false);

    try {
      const res = await adminService.updateAiSettings({
        apiKey: trimmedKey || undefined,
        model: selectedModel || undefined,
        validateBeforeSave,
        forceSave,
      });

      if (res?.success) {
        setApiKeyInput('');
        setShowApiKeyInput(false);
        setAiSettings(res.data);
        setAiCooldownLeft(0);
        if (res.data?.testResult) {
          setAiHealth((prev) => ({
            ...prev,
            ...res.data.testResult,
            source: res.data.source,
            updatedAt: res.data.updatedAt,
            updatedBy: res.data.updatedBy,
          }));
        } else {
          fetchAiHealth(false);
        }
        fetchLogs();
        toast.success(res.message || 'API Gemini berhasil diperbarui.');
      }
    } catch (err) {
      const resp = err?.response?.data;
      setAiSettingsError(resp?.message || 'Gagal memperbarui konfigurasi API Gemini.');
      setCanForceSaveAi(Boolean(resp?.data?.canForceSave));
      toast.error(resp?.message || 'Gagal menyimpan konfigurasi API.');
    } finally {
      setSavingAiSettings(false);
    }
  };

  const handleResetAiSettings = async () => {
    setSavingAiSettings(true);
    setAiSettingsError(null);
    setCanForceSaveAi(false);
    try {
      const res = await adminService.resetAiSettings();
      if (res?.success) {
        setApiKeyInput('');
        setAiSettings(res.data);
        setAiCooldownLeft(0);
        await fetchAiSettings();
        await fetchAiHealth(false);
        fetchLogs();
        toast.success(res.message || 'Konfigurasi dikembalikan ke bawaan server.');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Gagal mereset konfigurasi API.');
    } finally {
      setSavingAiSettings(false);
    }
  };

  const handleOpenDetail = async (type, id) => {
    setDetailModalOpen(true);
    setDetailLoading(true);
    setDetailData(null);
    try {
      const res = await adminService.getContentDetail(type, id);
      if (res?.success) setDetailData(res.data);
      else toast.error(res?.message || 'Gagal membuka detail konten.');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Gagal memuat detail konten.');
      setDetailModalOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleExportCsv = async () => {
    setExportingCsv(true);
    try {
      await adminService.exportContentCsv({
        search: contentFilters.search.trim() || undefined,
        type: contentFilters.type,
        dateFrom: contentFilters.dateFrom || undefined,
        dateTo: contentFilters.dateTo || undefined,
        sortBy: contentFilters.sortBy,
        sortOrder: contentFilters.sortOrder,
      });
      toast.success('Berkas CSV berhasil diunduh.');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Gagal mengekspor CSV.');
    } finally {
      setExportingCsv(false);
    }
  };

  const lastCheckedText = dbHealth?.checkedAt || aiHealth?.checkedAt || stats?.checkedAt;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Header / Sapaan Singkat */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-gray-200">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gray-600 bg-[#F9FAFB] border border-gray-200 px-2.5 py-0.5 rounded-full">
              <Shield className="w-3 h-3 text-gray-900" />
              <span>Panel Administrator</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight leading-tight">
              Halo, {user?.name || 'Administrator'}
            </h1>
            <p className="text-xs sm:text-sm text-gray-600">
              Pemantauan kesehatan layanan, pertumbuhan pengguna, dan konten presentasi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
            <span className="inline-flex items-center gap-1.5 bg-[#F9FAFB] border border-gray-200 px-3 py-1.5 rounded-lg">
              <Clock className="w-3.5 h-3.5 text-gray-500" />
              <span>Pemeriksaan terakhir: {formatDateTime(lastCheckedText)}</span>
            </span>
            <Link
              to="/profile"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 font-medium text-gray-800 transition-colors"
              title="Ubah kata sandi akun admin"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Ganti Kata Sandi</span>
            </Link>
          </div>
        </section>

        {/* Sub-navigasi mobile/sekunder sinkron dengan Navbar atas */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:hidden">
          {[
            { id: 'overview', label: 'Ringkasan' },
            { id: 'users', label: 'Pengguna' },
            { id: 'content', label: 'Konten' },
            { id: 'health', label: 'Kesehatan Sistem' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors ${
                activeTab === t.id
                  ? 'bg-gray-900 text-white border-gray-900'
                  : 'bg-[#F9FAFB] text-gray-700 border-gray-200 hover:bg-gray-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* ============================================================
            TAB 1: RINGKASAN
        ============================================================ */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            {/* Tiga Kartu Status: Basis Data, API Key Gemini, Jumlah Pengguna */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Kartu 1: Basis Data */}
              {dbLoading && !dbHealth ? (
                <CardSkeleton />
              ) : dbError && !dbHealth ? (
                <div className="bg-[#F9FAFB] border border-red-200 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-900 flex items-center gap-2">
                      <Database className="w-4 h-4" /> Basis Data Supabase
                    </span>
                    <StatusIndicator status="error" label="Bermasalah" />
                  </div>
                  <p className="text-xs text-red-700">{dbError}</p>
                  <button
                    type="button"
                    onClick={fetchDbHealth}
                    className="btn-secondary py-1.5 px-3 text-xs inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Periksa Ulang
                  </button>
                </div>
              ) : (
                <div className="bg-[#F9FAFB] border border-gray-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-gray-700 flex items-center gap-2">
                        <Database className="w-4 h-4 text-gray-900" />
                        Basis Data
                      </span>
                      <StatusIndicator status={dbHealth?.status} label={dbHealth?.label} />
                    </div>
                    <div className="flex items-baseline gap-2 pt-1">
                      <span className="text-2xl font-bold text-gray-900 font-mono">
                        {dbHealth?.responseTimeMs ?? '-'} ms
                      </span>
                      <span className="text-[11px] text-gray-500">waktu respons</span>
                    </div>
                    <p className="text-[11px] text-gray-600 leading-relaxed">
                      {dbHealth?.message || 'Koneksi ke Supabase.'}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-gray-200">
                    <span className="text-[10px] text-gray-500">
                      Dicek: {formatDateTime(dbHealth?.checkedAt)}
                    </span>
                    <button
                      type="button"
                      onClick={fetchDbHealth}
                      disabled={dbLoading}
                      className="px-2.5 py-1 rounded-md border border-gray-300 bg-white hover:bg-gray-100 text-[11px] font-semibold text-gray-800 inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${dbLoading ? 'animate-spin' : ''}`} />
                      <span>Periksa Ulang</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Kartu 2: API Key Gemini */}
              {aiLoading && !aiHealth ? (
                <CardSkeleton />
              ) : aiError && !aiHealth ? (
                <div className="bg-[#F9FAFB] border border-red-200 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-900 flex items-center gap-2">
                      <KeyRound className="w-4 h-4" /> API Key Gemini
                    </span>
                    <StatusIndicator status="error" label="Bermasalah" />
                  </div>
                  <p className="text-xs text-red-700">{aiError}</p>
                  <button
                    type="button"
                    onClick={() => fetchAiHealth(true)}
                    className="btn-secondary py-1.5 px-3 text-xs inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Uji Koneksi
                  </button>
                </div>
              ) : (
                <div className="bg-[#F9FAFB] border border-gray-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-gray-700 flex items-center gap-2">
                        <KeyRound className="w-4 h-4 text-gray-900" />
                        API Key Gemini
                      </span>
                      <StatusIndicator status={aiHealth?.status} label={aiHealth?.label} />
                    </div>
                    <div className="flex items-baseline justify-between gap-2 pt-1">
                      <span className="text-lg font-bold text-gray-900 font-mono truncate">
                        {aiHealth?.maskedKey || 'Belum dikonfigurasi'}
                      </span>
                      <span className="text-[11px] font-mono text-gray-600 shrink-0">
                        {aiHealth?.responseTimeMs ? `${aiHealth.responseTimeMs} ms` : '-'}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-600">
                      Model: <span className="font-mono font-semibold text-gray-900">{aiHealth?.model || '-'}</span>
                    </p>
                    <p className="text-[11px] text-gray-600 line-clamp-2">{aiHealth?.message}</p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-gray-200 gap-2">
                    <button
                      type="button"
                      onClick={() => setTab('health')}
                      className="text-[11px] font-semibold text-gray-900 hover:underline truncate"
                    >
                      Ganti API Key →
                    </button>
                    <button
                      type="button"
                      onClick={() => fetchAiHealth(true)}
                      disabled={aiLoading || aiCooldownLeft > 0}
                      className="px-2.5 py-1 rounded-md border border-gray-300 bg-white hover:bg-gray-100 text-[11px] font-semibold text-gray-800 inline-flex items-center gap-1 disabled:opacity-50 shrink-0"
                    >
                      <RefreshCw className={`w-3 h-3 ${aiLoading ? 'animate-spin' : ''}`} />
                      <span>{aiCooldownLeft > 0 ? `Tunggu (${aiCooldownLeft}s)` : 'Uji Koneksi'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Kartu 3: Jumlah Pengguna */}
              {statsLoading && !stats ? (
                <CardSkeleton />
              ) : statsError && !stats ? (
                <div className="bg-[#F9FAFB] border border-red-200 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-900 flex items-center gap-2">
                      <Users className="w-4 h-4" /> Jumlah Pengguna
                    </span>
                  </div>
                  <p className="text-xs text-red-700">{statsError}</p>
                  <button
                    type="button"
                    onClick={fetchStats}
                    className="btn-secondary py-1.5 px-3 text-xs inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Muat Ulang
                  </button>
                </div>
              ) : (
                <div className="bg-[#F9FAFB] border border-gray-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-700 flex items-center gap-2">
                        <Users className="w-4 h-4 text-gray-900" />
                        Jumlah Pengguna
                      </span>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-white border border-gray-200 text-gray-600">
                        Live DB
                      </span>
                    </div>
                    <div className="flex items-baseline gap-2 pt-1">
                      <span className="text-2xl font-bold text-gray-900 font-mono">
                        {stats?.totalUsers ?? 0}
                      </span>
                      <span className="text-[11px] text-gray-500">pengguna terdaftar</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] text-gray-700">
                      <div className="bg-white border border-gray-200 rounded-lg px-2.5 py-1.5">
                        <span className="block text-[10px] text-gray-500">Baru (7h / 30h)</span>
                        <span className="font-mono font-semibold text-gray-900">
                          +{stats?.newUsers7Days ?? 0} / +{stats?.newUsers30Days ?? 0}
                        </span>
                      </div>
                      <div className="bg-white border border-gray-200 rounded-lg px-2.5 py-1.5">
                        <span className="block text-[10px] text-gray-500">Aktif 7h / Master</span>
                        <span className="font-mono font-semibold text-gray-900">
                          {stats?.activeUsers7Days ?? 0} / {stats?.usersWithMaster ?? 0}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-gray-200">
                    <span className="text-[10px] text-gray-500">
                      {stats?.totalMasters ?? 0} master · {stats?.totalDrafts ?? 0} draft
                    </span>
                    <button
                      type="button"
                      onClick={() => setTab('users')}
                      className="text-[11px] font-semibold text-gray-900 hover:underline"
                    >
                      Lihat pengguna →
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Grafik Pendaftaran Pengguna 30 Hari Terakhir */}
            <section className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-gray-900">
                    Pendaftaran Pengguna 30 Hari Terakhir
                  </h2>
                  <p className="text-xs text-gray-600">
                    Distribusi akun baru per hari berdasarkan basis data pengguna.
                  </p>
                </div>
                {stats && (
                  <div className="flex items-center gap-3 text-xs">
                    <span className="px-2.5 py-1 rounded bg-[#F9FAFB] border border-gray-200 font-medium text-gray-800">
                      7 hari: <strong className="font-mono">{stats.newUsers7Days}</strong>
                    </span>
                    <span className="px-2.5 py-1 rounded bg-[#F9FAFB] border border-gray-200 font-medium text-gray-800">
                      30 hari: <strong className="font-mono">{stats.newUsers30Days}</strong>
                    </span>
                  </div>
                )}
              </div>

              {statsLoading && !stats ? (
                <div className="h-44 bg-gray-100 rounded-lg animate-pulse" />
              ) : (
                <RegistrationBarChart series={stats?.registrationSeries || []} />
              )}
            </section>

            {/* Tabel Konten Terbaru (5-10 baris) */}
            <section className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-gray-900">Konten Terbaru Seluruh Pengguna</h2>
                  <p className="text-xs text-gray-600">
                    Master dan draft terbaru dalam mode baca saja.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('content')}
                  className="text-xs font-semibold text-gray-900 hover:underline shrink-0"
                >
                  Lihat semua →
                </button>
              </div>

              {recentLoading ? (
                <div className="p-5 space-y-2.5 animate-pulse">
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} className="h-10 bg-gray-100 rounded" />
                  ))}
                </div>
              ) : recentContent.length === 0 ? (
                <div className="p-8 text-center text-xs text-gray-500">
                  Belum ada master atau draft yang dibuat pengguna.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F9FAFB] border-b border-gray-200 text-[11px] font-semibold text-gray-600">
                        <th className="py-3 px-4">Judul Presentasi</th>
                        <th className="py-3 px-4">Pemilik</th>
                        <th className="py-3 px-4">Jenis</th>
                        <th className="py-3 px-4">Slide</th>
                        <th className="py-3 px-4">Bahasa / Layout</th>
                        <th className="py-3 px-4">Diubah</th>
                        <th className="py-3 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 text-xs">
                      {recentContent.map((row) => (
                        <tr key={`${row.type}-${row.id}`} className="hover:bg-[#F9FAFB]">
                          <td className="py-3 px-4 font-semibold text-gray-900 max-w-[240px] truncate">
                            {row.title}
                          </td>
                          <td className="py-3 px-4 font-mono text-gray-600">{row.ownerEmailMasked}</td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                row.type === 'master'
                                  ? 'bg-gray-900 text-white border-gray-900'
                                  : 'bg-gray-100 text-gray-800 border-gray-300'
                              }`}
                            >
                              {row.type === 'master' ? 'Master' : 'Draft'}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-gray-800">{row.slideCount}</td>
                          <td className="py-3 px-4 text-gray-600">
                            {(row.outputLanguage || 'id').toUpperCase()} ·{' '}
                            {row.layoutMode === 'manual' ? 'Manual' : 'Auto AI'}
                          </td>
                          <td className="py-3 px-4 text-gray-500 whitespace-nowrap">
                            {formatDateOnly(row.updatedAt || row.createdAt)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleOpenDetail(row.type, row.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-gray-300 bg-white hover:bg-gray-100 text-[11px] font-semibold text-gray-800"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Lihat Detail</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {/* ============================================================
            TAB 2: PENGGUNA
        ============================================================ */}
        {activeTab === 'users' && (
          <div className="space-y-6">
            {/* Ringkasan Angka Pengguna */}
            {stats && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  { label: 'Total Pengguna', val: stats.totalUsers },
                  { label: 'Baru 7 Hari', val: stats.newUsers7Days },
                  { label: 'Baru 30 Hari', val: stats.newUsers30Days },
                  { label: 'Pernah Buat Master', val: stats.usersWithMaster },
                  { label: 'Aktif 7 Hari', val: stats.activeUsers7Days },
                ].map((card) => (
                  <div key={card.label} className="bg-[#F9FAFB] border border-gray-200 rounded-xl p-4">
                    <span className="block text-[11px] text-gray-600">{card.label}</span>
                    <span className="block text-2xl font-bold text-gray-900 font-mono mt-1">{card.val}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Filter Pengguna */}
            <div className="bg-[#F9FAFB] border border-gray-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => {
                    setUserSearch(e.target.value);
                    setUsersPage(1);
                  }}
                  placeholder="Cari nama atau email pengguna..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-gray-900"
                />
              </div>
              <select
                value={userRoleFilter}
                onChange={(e) => {
                  setUserRoleFilter(e.target.value);
                  setUsersPage(1);
                }}
                className="px-3 py-2 text-xs bg-white border border-gray-300 rounded-lg font-medium text-gray-800"
              >
                <option value="all">Semua Peran</option>
                <option value="user">Pengguna Biasa</option>
                <option value="admin">Administrator</option>
              </select>
            </div>

            {usersError ? (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between">
                <span>{usersError}</span>
                <button type="button" onClick={fetchUsers} className="underline font-semibold">
                  Coba Lagi
                </button>
              </div>
            ) : (
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F9FAFB] border-b border-gray-200 text-[11px] font-semibold text-gray-600">
                        <th className="py-3 px-4">Nama</th>
                        <th className="py-3 px-4">Email (Tersamar)</th>
                        <th className="py-3 px-4">Peran</th>
                        <th className="py-3 px-4">Master</th>
                        <th className="py-3 px-4">Draft</th>
                        <th className="py-3 px-4">Terdaftar</th>
                        <th className="py-3 px-4">Login Terakhir</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 text-xs">
                      {usersLoading ? (
                        [1, 2, 3, 4].map((i) => (
                          <tr key={i} className="animate-pulse">
                            <td colSpan={7} className="py-3 px-4">
                              <div className="h-5 bg-gray-100 rounded" />
                            </td>
                          </tr>
                        ))
                      ) : usersList.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-gray-500">
                            Tidak ada pengguna yang cocok dengan filter.
                          </td>
                        </tr>
                      ) : (
                        usersList.map((u) => (
                          <tr key={u.id} className="hover:bg-[#F9FAFB]">
                            <td className="py-3 px-4 font-semibold text-gray-900">{u.name}</td>
                            <td className="py-3 px-4 font-mono text-gray-600">{u.emailMasked}</td>
                            <td className="py-3 px-4">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                  u.role === 'admin'
                                    ? 'bg-gray-900 text-white border-gray-900'
                                    : 'bg-gray-100 text-gray-700 border-gray-300'
                                }`}
                              >
                                {u.role === 'admin' ? 'Admin' : 'User'}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono text-gray-800">{u.masterCount}</td>
                            <td className="py-3 px-4 font-mono text-gray-800">{u.draftCount}</td>
                            <td className="py-3 px-4 text-gray-600 whitespace-nowrap">
                              {formatDateOnly(u.createdAt)}
                            </td>
                            <td className="py-3 px-4 text-gray-500 whitespace-nowrap">
                              {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : '-'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                <div className="px-4 py-3 border-t border-gray-200 bg-[#F9FAFB] flex items-center justify-between text-xs text-gray-600">
                  <span>
                    Menampilkan halaman {usersPagination.page} dari {usersPagination.totalPages} ({usersPagination.total} pengguna)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={usersPagination.page <= 1}
                      onClick={() => setUsersPage((p) => Math.max(1, p - 1))}
                      className="p-1.5 rounded border border-gray-300 bg-white disabled:opacity-40 hover:bg-gray-100"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={usersPagination.page >= usersPagination.totalPages}
                      onClick={() => setUsersPage((p) => p + 1)}
                      className="p-1.5 rounded border border-gray-300 bg-white disabled:opacity-40 hover:bg-gray-100"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            TAB 3: KONTEN PENGGUNA (MASTER & DRAFT - READ ONLY + CSV)
        ============================================================ */}
        {activeTab === 'content' && (
          <div className="space-y-4">
            {/* Toolbar Pencarian, Filter, Urut & Ekspor CSV */}
            <div className="bg-[#F9FAFB] border border-gray-200 rounded-xl p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                <div className="relative lg:col-span-2">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={contentFilters.search}
                    onChange={(e) =>
                      setContentFilters((prev) => ({ ...prev, search: e.target.value, page: 1 }))
                    }
                    placeholder="Cari judul presentasi atau email pemilik..."
                    className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-gray-900"
                  />
                </div>

                <select
                  value={contentFilters.type}
                  onChange={(e) =>
                    setContentFilters((prev) => ({ ...prev, type: e.target.value, page: 1 }))
                  }
                  className="px-3 py-2 text-xs bg-white border border-gray-300 rounded-lg font-medium text-gray-800"
                >
                  <option value="all">Semua Jenis</option>
                  <option value="master">Master Selesai</option>
                  <option value="draft">Draft</option>
                </select>

                <input
                  type="date"
                  value={contentFilters.dateFrom}
                  onChange={(e) =>
                    setContentFilters((prev) => ({ ...prev, dateFrom: e.target.value, page: 1 }))
                  }
                  title="Dari tanggal dibuat"
                  className="px-3 py-2 text-xs bg-white border border-gray-300 rounded-lg text-gray-800"
                />

                <input
                  type="date"
                  value={contentFilters.dateTo}
                  onChange={(e) =>
                    setContentFilters((prev) => ({ ...prev, dateTo: e.target.value, page: 1 }))
                  }
                  title="Sampai tanggal dibuat"
                  className="px-3 py-2 text-xs bg-white border border-gray-300 rounded-lg text-gray-800"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-200">
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-gray-600 font-medium">Urutkan:</span>
                  <select
                    value={contentFilters.sortBy}
                    onChange={(e) =>
                      setContentFilters((prev) => ({ ...prev, sortBy: e.target.value, page: 1 }))
                    }
                    className="px-2.5 py-1.5 text-xs bg-white border border-gray-300 rounded-lg text-gray-800"
                  >
                    <option value="updatedAt">Terakhir Diubah</option>
                    <option value="createdAt">Tanggal Dibuat</option>
                    <option value="title">Judul</option>
                    <option value="slideCount">Jumlah Slide</option>
                    <option value="type">Jenis Konten</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setContentFilters((prev) => ({
                        ...prev,
                        sortOrder: prev.sortOrder === 'desc' ? 'asc' : 'desc',
                        page: 1,
                      }))
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 text-xs font-medium text-gray-800 inline-flex items-center gap-1"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5" />
                    <span>{contentFilters.sortOrder === 'desc' ? 'Terbaru / Z-A' : 'Terlama / A-Z'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={exportingCsv}
                  className="px-3.5 py-2 rounded-lg bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{exportingCsv ? 'Mengekspor...' : 'Ekspor CSV'}</span>
                </button>
              </div>
            </div>

            {contentError ? (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between">
                <span>{contentError}</span>
                <button type="button" onClick={fetchContentList} className="underline font-semibold">
                  Coba Lagi
                </button>
              </div>
            ) : (
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F9FAFB] border-b border-gray-200 text-[11px] font-semibold text-gray-600">
                        <th className="py-3 px-4">Judul Presentasi</th>
                        <th className="py-3 px-4">Email Pemilik</th>
                        <th className="py-3 px-4">Jenis</th>
                        <th className="py-3 px-4">Slide</th>
                        <th className="py-3 px-4">Bahasa</th>
                        <th className="py-3 px-4">Mode Layout</th>
                        <th className="py-3 px-4">Dibuat</th>
                        <th className="py-3 px-4">Diubah</th>
                        <th className="py-3 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 text-xs">
                      {contentLoading ? (
                        [1, 2, 3, 4, 5].map((i) => (
                          <tr key={i} className="animate-pulse">
                            <td colSpan={9} className="py-3 px-4">
                              <div className="h-5 bg-gray-100 rounded" />
                            </td>
                          </tr>
                        ))
                      ) : contentRows.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-10 text-center text-gray-500">
                            Tidak ada konten pengguna yang cocok dengan filter aktif.
                          </td>
                        </tr>
                      ) : (
                        contentRows.map((row) => (
                          <tr key={`${row.type}-${row.id}`} className="hover:bg-[#F9FAFB]">
                            <td className="py-3 px-4 font-semibold text-gray-900 max-w-[220px] truncate">
                              {row.title}
                            </td>
                            <td className="py-3 px-4 font-mono text-gray-600 whitespace-nowrap">
                              {row.ownerEmailMasked}
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                  row.type === 'master'
                                    ? 'bg-gray-900 text-white border-gray-900'
                                    : 'bg-gray-100 text-gray-800 border-gray-300'
                                }`}
                              >
                                {row.type === 'master' ? 'Master' : 'Draft'}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono text-gray-800">{row.slideCount}</td>
                            <td className="py-3 px-4 uppercase font-mono text-gray-700">
                              {row.outputLanguage || 'id'}
                            </td>
                            <td className="py-3 px-4 text-gray-700 whitespace-nowrap">
                              {row.layoutMode === 'manual' ? 'Manual' : 'Auto AI'}
                            </td>
                            <td className="py-3 px-4 text-gray-500 whitespace-nowrap">
                              {formatDateOnly(row.createdAt)}
                            </td>
                            <td className="py-3 px-4 text-gray-500 whitespace-nowrap">
                              {formatDateOnly(row.updatedAt || row.createdAt)}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => handleOpenDetail(row.type, row.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-gray-300 bg-white hover:bg-gray-100 text-[11px] font-semibold text-gray-800"
                              >
                                <Eye className="w-3 h-3" />
                                <span>Lihat Detail</span>
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination 20 baris per halaman */}
                <div className="px-4 py-3 border-t border-gray-200 bg-[#F9FAFB] flex items-center justify-between text-xs text-gray-600">
                  <span>
                    Halaman {contentPagination.page} dari {contentPagination.totalPages} · Total {contentPagination.total} item
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={contentPagination.page <= 1}
                      onClick={() =>
                        setContentFilters((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))
                      }
                      className="p-1.5 rounded border border-gray-300 bg-white disabled:opacity-40 hover:bg-gray-100"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={contentPagination.page >= contentPagination.totalPages}
                      onClick={() =>
                        setContentFilters((prev) => ({ ...prev, page: prev.page + 1 }))
                      }
                      className="p-1.5 rounded border border-gray-300 bg-white disabled:opacity-40 hover:bg-gray-100"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            TAB 4: KESEHATAN SISTEM & LOG AKSES
        ============================================================ */}
        {activeTab === 'health' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Kesehatan Basis Data */}
              <div className="bg-[#F9FAFB] border border-gray-200 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Database className="w-4 h-4 text-gray-900" />
                    <h2 className="text-sm font-bold text-gray-900">Kesehatan Basis Data (Supabase)</h2>
                  </div>
                  <StatusIndicator status={dbHealth?.status} label={dbHealth?.label} />
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="bg-white border border-gray-200 rounded-lg p-3">
                    <span className="block text-[11px] text-gray-500">Waktu Respons</span>
                    <span className="text-lg font-bold font-mono text-gray-900">
                      {dbHealth?.responseTimeMs ?? '-'} ms
                    </span>
                  </div>
                  <div className="bg-white border border-gray-200 rounded-lg p-3">
                    <span className="block text-[11px] text-gray-500">Pemeriksaan Otomatis</span>
                    <span className="text-xs font-semibold text-gray-900 block mt-1">
                      Setiap 60 detik (saat halaman terbuka)
                    </span>
                  </div>
                </div>

                <div className="text-xs text-gray-600 space-y-1 bg-white border border-gray-200 rounded-lg p-3">
                  <p>
                    <strong className="text-gray-900">Ringkasan:</strong> {dbHealth?.message || dbError || '-'}
                  </p>
                  <p className="text-[11px] text-gray-500">
                    Ambang batas: Normal &lt; 300 ms · Lambat 300–1000 ms · Bermasalah &gt; 1000 ms / gagal
                  </p>
                  <p className="text-[11px] text-gray-500">
                    Diperiksa pada: {formatDateTime(dbHealth?.checkedAt)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={fetchDbHealth}
                  disabled={dbLoading}
                  className="px-4 py-2 rounded-lg bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${dbLoading ? 'animate-spin' : ''}`} />
                  <span>{dbLoading ? 'Memeriksa...' : 'Periksa Ulang Basis Data'}</span>
                </button>
              </div>

              {/* Kesehatan API Key Gemini */}
              <div className="bg-[#F9FAFB] border border-gray-200 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-gray-900" />
                    <h2 className="text-sm font-bold text-gray-900">Kesehatan Google Gemini API</h2>
                  </div>
                  <StatusIndicator status={aiHealth?.status} label={aiHealth?.label} />
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="bg-white border border-gray-200 rounded-lg p-3">
                    <span className="block text-[11px] text-gray-500">Kunci API (Tersamar)</span>
                    <span className="text-sm font-bold font-mono text-gray-900 break-all">
                      {aiHealth?.maskedKey || '-'}
                    </span>
                  </div>
                  <div className="bg-white border border-gray-200 rounded-lg p-3">
                    <span className="block text-[11px] text-gray-500">Model & Latensi</span>
                    <span className="text-xs font-bold font-mono text-gray-900 block">
                      {aiHealth?.model || '-'}
                    </span>
                    <span className="text-[11px] font-mono text-gray-600">
                      {aiHealth?.responseTimeMs ? `${aiHealth.responseTimeMs} ms` : '-'}
                    </span>
                  </div>
                </div>

                <div className="text-xs text-gray-600 space-y-1 bg-white border border-gray-200 rounded-lg p-3">
                  <p>
                    <strong className="text-gray-900">Status:</strong> {aiHealth?.message || aiError || '-'}
                  </p>
                  <p>
                    <strong className="text-gray-900">Info Kuota:</strong> {aiHealth?.quotaInfo || 'Tidak tersedia'}
                  </p>
                  <p className="text-[11px] text-gray-500">
                    Diperiksa pada: {formatDateTime(aiHealth?.checkedAt)} (dibatasi maks 1x/menit)
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => fetchAiHealth(true)}
                  disabled={aiLoading || aiCooldownLeft > 0}
                  className="px-4 py-2 rounded-lg bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${aiLoading ? 'animate-spin' : ''}`} />
                  <span>
                    {aiLoading
                      ? 'Menguji API...'
                      : aiCooldownLeft > 0
                      ? `Uji Koneksi (Tunggu ${aiCooldownLeft}s)`
                      : 'Uji Koneksi Gemini'}
                  </span>
                </button>
              </div>
            </div>

            {/* Form Ganti API Key & Model Gemini (Terenkripsi di Supabase) */}
            <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-gray-100">
                <div>
                  <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-gray-900" />
                    <span>Kelola API Key & Model Google Gemini</span>
                  </h3>
                  <p className="text-xs text-gray-600 mt-0.5">
                    API key disimpan terenkripsi (AES-256-GCM) di basis data dan langsung aktif untuk seluruh generasi slide tanpa perlu redeploy.
                  </p>
                </div>
                <span className="text-[11px] font-medium px-2.5 py-1 rounded bg-[#F9FAFB] border border-gray-200 text-gray-700 shrink-0">
                  Sumber aktif:{' '}
                  <strong className="text-gray-900">
                    {aiSettings?.source?.apiKey === 'database' ? 'Panel Admin (Database)' : 'Server (.env)'}
                  </strong>
                </span>
              </div>

              {aiSettings && aiSettings.tableReady === false && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Tabel <code className="font-mono font-semibold">system_settings</code> belum tersedia di Supabase. Jalankan blok SQL terbaru dari <code className="font-mono">backend/supabase-migration.sql</code> di Supabase SQL Editor agar API key baru dapat disimpan.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    API Key Gemini Baru
                  </label>
                  <div className="relative">
                    <input
                      type={showApiKeyInput ? 'text' : 'password'}
                      value={apiKeyInput}
                      onChange={(e) => {
                        setApiKeyInput(e.target.value);
                        setAiSettingsError(null);
                      }}
                      autoComplete="off"
                      placeholder={`Saat ini: ${aiSettings?.maskedKey || aiHealth?.maskedKey || 'Belum diset'}`}
                      className="w-full px-3.5 py-2 pr-10 text-xs font-mono bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-gray-900"
                    />
                    <button
                      type="button"
                      onClick={() => setShowApiKeyInput((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                      title={showApiKeyInput ? 'Sembunyikan' : 'Tampilkan'}
                    >
                      {showApiKeyInput ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-1">
                    Kosongkan jika hanya ingin mengganti nama model. Kunci utuh tidak pernah ditampilkan ulang.
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-gray-700">
                    Model Gemini Aktif
                  </label>
                  <select
                    value={modelPreset}
                    onChange={(e) => {
                      setModelPreset(e.target.value);
                      setAiSettingsError(null);
                    }}
                    className="w-full px-3 py-2 text-xs bg-white border border-gray-300 rounded-lg font-medium text-gray-900"
                  >
                    <option value="gemini-2.0-flash">gemini-2.0-flash (Disarankan)</option>
                    <option value="gemini-2.0-flash-lite">gemini-2.0-flash-lite (Lebih Ringan)</option>
                    <option value="gemini-2.5-flash">gemini-2.5-flash</option>
                    <option value="gemini-1.5-flash">gemini-1.5-flash</option>
                    <option value="custom">Model Kustom...</option>
                  </select>

                  {modelPreset === 'custom' && (
                    <input
                      type="text"
                      value={customModelInput}
                      onChange={(e) => setCustomModelInput(e.target.value)}
                      placeholder="Contoh: gemini-2.5-flash-lite"
                      className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-gray-900"
                    />
                  )}
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-gray-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={validateBeforeSave}
                  onChange={(e) => setValidateBeforeSave(e.target.checked)}
                  className="rounded border-gray-300 text-gray-900 focus:ring-gray-900"
                />
                <span>Uji koneksi ke Google Gemini API terlebih dahulu sebelum menyimpan (direkomendasikan)</span>
              </label>

              {aiSettingsError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 space-y-2">
                  <p>{aiSettingsError}</p>
                  {canForceSaveAi && (
                    <button
                      type="button"
                      disabled={savingAiSettings}
                      onClick={() => handleSaveAiSettings(true)}
                      className="px-3 py-1.5 rounded bg-white border border-red-300 text-red-800 font-semibold hover:bg-red-100 text-[11px]"
                    >
                      Simpan Paksa Tanpa Lolos Uji Koneksi
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-100">
                <div className="text-[11px] text-gray-500">
                  {aiSettings?.updatedAt
                    ? `Diubah oleh ${aiSettings.updatedBy || 'admin'} pada ${formatDateTime(aiSettings.updatedAt)}`
                    : 'Menggunakan nilai default dari Environment Variable server.'}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(aiSettings?.source?.apiKey === 'database' || aiSettings?.source?.model === 'database') && (
                    <button
                      type="button"
                      disabled={savingAiSettings}
                      onClick={handleResetAiSettings}
                      className="px-3.5 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset ke Bawaan Server (.env)</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={savingAiSettings}
                    onClick={() => handleSaveAiSettings(false)}
                    className="px-4 py-2 rounded-lg bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{savingAiSettings ? 'Memproses...' : 'Simpan & Terapkan API'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Log Akses Admin */}
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-gray-900" />
                  <h3 className="text-sm font-bold text-gray-900">Log Akses Panel Admin</h3>
                </div>
                <button
                  type="button"
                  onClick={fetchLogs}
                  className="text-xs font-semibold text-gray-700 hover:text-gray-900 inline-flex items-center gap-1"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${logsLoading ? 'animate-spin' : ''}`} />
                  <span>Muat Ulang</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F9FAFB] border-b border-gray-200 text-[11px] font-semibold text-gray-600">
                      <th className="py-2.5 px-4">Waktu</th>
                      <th className="py-2.5 px-4">Admin</th>
                      <th className="py-2.5 px-4">Metode</th>
                      <th className="py-2.5 px-4">Endpoint</th>
                      <th className="py-2.5 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 text-xs">
                    {accessLogs.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-gray-500">
                          Belum ada catatan log akses tersimpan di tabel admin_access_logs.
                        </td>
                      </tr>
                    ) : (
                      accessLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-[#F9FAFB]">
                          <td className="py-2.5 px-4 font-mono text-[11px] text-gray-600 whitespace-nowrap">
                            {formatDateTime(log.created_at)}
                          </td>
                          <td className="py-2.5 px-4 text-gray-900">{log.admin_email}</td>
                          <td className="py-2.5 px-4 font-mono text-[11px]">{log.method}</td>
                          <td className="py-2.5 px-4 font-mono text-[11px] text-gray-700">{log.endpoint}</td>
                          <td className="py-2.5 px-4 font-mono text-[11px]">{log.status_code}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal Lihat Detail Konten (Mode Baca Saja) */}
      {detailModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDetailModalOpen(false)}
        >
          <div
            className="bg-white border border-gray-200 rounded-2xl shadow-xl max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between gap-4 bg-[#F9FAFB]">
              <div className="min-w-0">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 block">
                  Pratinjau Baca Saja · {detailData?.type === 'master' ? 'Master' : 'Draft'}
                </span>
                <h3 className="text-base font-bold text-gray-900 truncate">
                  {detailData?.title || 'Memuat ringkasan...'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-gray-200 text-gray-600"
                aria-label="Tutup detail"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {detailLoading || !detailData ? (
                <div className="space-y-3 animate-pulse">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="h-20 bg-gray-100 rounded-xl" />
                  ))}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs bg-[#F9FAFB] border border-gray-200 rounded-xl p-3">
                    <div>
                      <span className="block text-[10px] text-gray-500">Pemilik</span>
                      <span className="font-mono font-semibold text-gray-900">{detailData.ownerEmailMasked}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-gray-500">Jumlah Slide</span>
                      <span className="font-mono font-semibold text-gray-900">{detailData.slideCount}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-gray-500">Bahasa</span>
                      <span className="uppercase font-semibold text-gray-900">{detailData.outputLanguage}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-gray-500">Mode Layout</span>
                      <span className="font-semibold text-gray-900">
                        {detailData.layoutMode === 'manual' ? 'Manual' : 'Auto AI'}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {(detailData.slidesSummary || []).length === 0 ? (
                      <p className="text-xs text-gray-500 text-center py-6">
                        Belum ada data slide tersimpan pada item ini.
                      </p>
                    ) : (
                      detailData.slidesSummary.map((slide) => (
                        <div
                          key={slide.slideNumber}
                          className="border border-gray-200 rounded-xl p-4 bg-white space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-gray-900">
                              Slide #{slide.slideNumber}: {slide.title}
                            </span>
                            <span className="text-[10px] font-mono text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                              {slide.layoutId}
                            </span>
                          </div>
                          {slide.subtitle && (
                            <p className="text-xs text-gray-600 italic">{slide.subtitle}</p>
                          )}
                          {slide.points && slide.points.length > 0 && (
                            <ul className="list-disc list-inside text-xs text-gray-700 space-y-1 pt-1">
                              {slide.points.map((pt, idx) => (
                                <li key={idx} className="leading-relaxed">
                                  {pt}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>

            <div className="px-5 py-3 border-t border-gray-200 bg-[#F9FAFB] flex items-center justify-between text-[11px] text-gray-500">
              <span>Mode baca saja: admin tidak dapat menyunting atau menghapus konten pengguna.</span>
              <button
                type="button"
                onClick={() => setDetailModalOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-gray-900 text-white font-semibold hover:bg-gray-800"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
