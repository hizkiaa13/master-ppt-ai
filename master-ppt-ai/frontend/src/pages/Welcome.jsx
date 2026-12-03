import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { pptxService } from '../services/pptx';
import { draftService } from '../services/draft';
import toast from 'react-hot-toast';
import {
  Plus,
  Play,
  LayoutDashboard,
  FileText,
  BookOpen,
  Layers,
  Clock,
  Download,
  ChevronRight,
  Sparkles,
  Sliders,
  Eye,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';

function formatShortDate(dateStr) {
  if (!dateStr) return 'Belum ada';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return 'Belum ada';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatActivityDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMin < 1) return 'Baru saja';
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs} jam lalu`;
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

const GUIDE_STEPS = [
  {
    num: '01',
    icon: Sparkles,
    title: 'Isi tema dan topik',
    desc: 'Masukkan judul, deskripsi materi, bahasa output, dan jumlah slide.',
  },
  {
    num: '02',
    icon: Sliders,
    title: 'Pilih layout',
    desc: 'Gunakan Auto AI atau susun tata letak per slide secara manual.',
  },
  {
    num: '03',
    icon: Eye,
    title: 'Sunting pratinjau',
    desc: 'Sesuaikan teks, sub-bab, tipografi, dan posisi logo pada kanvas.',
  },
  {
    num: '04',
    icon: Download,
    title: 'Unduh berkas',
    desc: 'Validasi konten bebas teks contoh lalu ekspor ke file PPTX.',
  },
];

export default function WelcomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [drafts, setDrafts] = useState([]);
  const [history, setHistory] = useState([]);
  const [loadingDrafts, setLoadingDrafts] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [draftsError, setDraftsError] = useState(null);
  const [historyError, setHistoryError] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);

  const loadSummary = useCallback(() => {
    let active = true;

    setLoadingDrafts(true);
    setDraftsError(null);
    draftService
      .getAll()
      .then((res) => {
        if (!active) return;
        if (res?.success) {
          setDrafts(res.data || []);
        } else {
          setDraftsError(res?.message || 'Gagal memuat ringkasan draft.');
        }
      })
      .catch((err) => {
        if (!active) return;
        setDraftsError(err?.response?.data?.message || 'Gagal memuat ringkasan draft.');
      })
      .finally(() => {
        if (active) setLoadingDrafts(false);
      });

    setLoadingHistory(true);
    setHistoryError(null);
    pptxService
      .getHistory()
      .then((res) => {
        if (!active) return;
        if (res?.success) {
          setHistory(res.data || []);
        } else {
          setHistoryError(res?.message || 'Gagal memuat ringkasan riwayat.');
        }
      })
      .catch((err) => {
        if (!active) return;
        setHistoryError(err?.response?.data?.message || 'Gagal memuat ringkasan riwayat.');
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const cleanup = loadSummary();
    return cleanup;
  }, [loadSummary, location.key]);

  useEffect(() => {
    if (!user) {
      setDrafts([]);
      setHistory([]);
    }
  }, [user]);

  const activeDrafts = [...drafts]
    .filter((d) => d.status !== 'completed')
    .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));

  const sortedHistory = [...history].sort(
    (a, b) => new Date(b.createdAt || b.created_at || 0) - new Date(a.createdAt || a.created_at || 0)
  );

  const latestDraft = activeDrafts[0] || null;
  const totalSlidesGenerated = sortedHistory.reduce(
    (sum, item) => sum + (Number(item.slideCount || item.slide_count) || 0),
    0
  );
  const lastDownloadDate = sortedHistory[0]?.createdAt || sortedHistory[0]?.created_at || null;

  const isLoadingStats = loadingDrafts || loadingHistory;
  const isNewUserWithoutData =
    !loadingDrafts &&
    !loadingHistory &&
    !draftsError &&
    !historyError &&
    sortedHistory.length === 0 &&
    activeDrafts.length === 0;

  const recentActivities = [
    ...activeDrafts.map((d) => ({
      id: `draft-${d.id}`,
      rawId: d.id,
      kind: 'draft',
      kindLabel: 'Draft Diedit',
      title: d.customTitle || 'Draft Tanpa Judul',
      meta: `Step ${Math.min(Math.max(d.currentStep || 1, 1), 4)}/4 • ${d.slideCount || 5} slide`,
      timestamp: d.updatedAt || d.createdAt,
    })),
    ...sortedHistory.map((h) => ({
      id: `history-${h.id}`,
      rawId: h.id,
      kind: 'history',
      kindLabel: 'Master Diunduh',
      title: h.title || h.theme_name || h.custom_title || 'Base Master PowerPoint',
      meta: `${h.slideCount || h.slide_count || 5} slide • ${(h.language || h.output_language) === 'en' ? 'English' : 'Indonesia'}`,
      timestamp: h.createdAt || h.created_at,
    })),
  ]
    .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0))
    .slice(0, 5);

  const handleDownloadMaster = async (id, title) => {
    setDownloadingId(id);
    try {
      const fileName = `${(title || 'presentasi').replace(/[^a-zA-Z0-9_-]/g, '_')}-master.pptx`;
      await pptxService.download(id, fileName, true);
      toast.success('File berhasil diunduh!');
    } catch {
      toast.error('Gagal mengunduh file.');
    } finally {
      setDownloadingId(null);
    }
  };

  const showQuickGuide = !loadingHistory && !historyError && sortedHistory.length === 0;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-12">
        {/* 1. Sapaan & Tombol Aksi */}
        <section className="space-y-6 pb-8 border-b border-gray-200">
          <div className="space-y-2.5 max-w-[68ch]">
            <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight leading-[1.2]">
              Selamat datang kembali, {user?.name || 'Pengguna'}
            </h1>
            <p className="text-base sm:text-lg font-medium text-gray-600 leading-[1.5]">
              Ini ringkasan pekerjaan Anda sejauh ini.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
            <Link
              to="/generator"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-gray-900 hover:bg-gray-800 text-white font-semibold rounded-lg text-sm transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Buat Master Baru</span>
            </Link>

            {!loadingDrafts && latestDraft && (
              <Link
                to={`/generator?draft=${latestDraft.id}`}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-white hover:bg-gray-50 text-gray-900 font-semibold rounded-lg text-sm border border-gray-300 transition-colors"
              >
                <Play className="w-3.5 h-3.5 text-gray-700" />
                <span>Lanjutkan Draft Terakhir</span>
              </Link>
            )}

            <Link
              to="/dashboard"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-white hover:bg-gray-50 text-gray-900 font-semibold rounded-lg text-sm border border-gray-300 transition-colors"
            >
              <LayoutDashboard className="w-4 h-4 text-gray-700" />
              <span>Masuk ke Dashboard</span>
            </Link>
          </div>
        </section>

        {/* 2. Ringkasan Pekerjaan (Angka Besar + Label Kecil di Bawahnya) */}
        <section aria-label="Ringkasan pekerjaan" className="space-y-4">
          <h2 className="text-lg font-semibold text-gray-900 leading-[1.25]">
            Ringkasan Pekerjaan
          </h2>

          {isNewUserWithoutData ? (
            <div className="bg-[#F9FAFB] border border-dashed border-gray-300 rounded-xl p-8 sm:p-10 text-center space-y-4">
              <div className="w-11 h-11 rounded-xl bg-gray-200 text-gray-700 flex items-center justify-center mx-auto">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="space-y-2 max-w-[65ch] mx-auto">
                <h3 className="text-base font-semibold text-gray-900">
                  Mulai Pekerjaan Presentasi Pertama Anda
                </h3>
                <p className="text-sm text-gray-600 leading-[1.5]">
                  Anda belum memiliki master tersimpan atau draft aktif. Buat Master PowerPoint pertama Anda dengan bantuan AI dalam hitungan detik.
                </p>
              </div>
              <div className="pt-1">
                <Link
                  to="/generator"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-gray-900 hover:bg-gray-800 text-white text-sm font-semibold rounded-lg transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Buat Master Baru</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Kartu 1: Master Dibuat */}
              <div className="bg-[#F9FAFB] border border-gray-200 rounded-xl p-5 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  {loadingHistory ? (
                    <div className="h-8 w-14 bg-gray-200 rounded animate-pulse" />
                  ) : historyError ? (
                    <p className="text-xs font-medium text-red-600">Gagal memuat</p>
                  ) : (
                    <p className="text-3xl font-bold text-gray-900 tracking-tight leading-[1.15]">
                      {sortedHistory.length}
                    </p>
                  )}
                  <FileText className="w-4 h-4 text-gray-400 shrink-0" />
                </div>
                <p className="text-xs font-medium text-gray-500">Master Dibuat</p>
              </div>

              {/* Kartu 2: Draft Dikerjakan */}
              <div className="bg-[#F9FAFB] border border-gray-200 rounded-xl p-5 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  {loadingDrafts ? (
                    <div className="h-8 w-14 bg-gray-200 rounded animate-pulse" />
                  ) : draftsError ? (
                    <p className="text-xs font-medium text-red-600">Gagal memuat</p>
                  ) : (
                    <p className="text-3xl font-bold text-gray-900 tracking-tight leading-[1.15]">
                      {activeDrafts.length}
                    </p>
                  )}
                  <BookOpen className="w-4 h-4 text-gray-400 shrink-0" />
                </div>
                <p className="text-xs font-medium text-gray-500">Draft Dikerjakan</p>
              </div>

              {/* Kartu 3: Slide Dihasilkan */}
              <div className="bg-[#F9FAFB] border border-gray-200 rounded-xl p-5 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  {loadingHistory ? (
                    <div className="h-8 w-16 bg-gray-200 rounded animate-pulse" />
                  ) : historyError ? (
                    <p className="text-xs font-medium text-red-600">Gagal memuat</p>
                  ) : (
                    <p className="text-3xl font-bold text-gray-900 tracking-tight leading-[1.15]">
                      {totalSlidesGenerated}
                    </p>
                  )}
                  <Layers className="w-4 h-4 text-gray-400 shrink-0" />
                </div>
                <p className="text-xs font-medium text-gray-500">Slide Dihasilkan</p>
              </div>

              {/* Kartu 4: Unduhan Terakhir */}
              <div className="bg-[#F9FAFB] border border-gray-200 rounded-xl p-5 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between gap-2">
                  {loadingHistory ? (
                    <div className="h-8 w-28 bg-gray-200 rounded animate-pulse" />
                  ) : historyError ? (
                    <p className="text-xs font-medium text-red-600">Gagal memuat</p>
                  ) : (
                    <p className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight leading-[1.2] truncate">
                      {formatShortDate(lastDownloadDate)}
                    </p>
                  )}
                  <Clock className="w-4 h-4 text-gray-400 shrink-0" />
                </div>
                <p className="text-xs font-medium text-gray-500">Unduhan Terakhir</p>
              </div>
            </div>
          )}
        </section>

        {/* 3. Aktivitas Terakhir */}
        {!isNewUserWithoutData && (
          <section aria-label="Aktivitas terakhir" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-gray-900 leading-[1.25]">
                Aktivitas Terakhir
              </h2>
              <div className="flex items-center gap-4 text-xs font-medium">
                <Link to="/drafts" className="text-gray-600 hover:text-gray-900 hover:underline">
                  Lihat semua draft
                </Link>
                <Link to="/history" className="text-gray-600 hover:text-gray-900 hover:underline">
                  Lihat semua riwayat
                </Link>
              </div>
            </div>

            {(draftsError || historyError) && (
              <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 flex items-center justify-between gap-3 text-xs text-red-800">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>
                    {draftsError && historyError
                      ? 'Gagal memuat daftar draft dan riwayat terbaru.'
                      : draftsError || historyError}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={loadSummary}
                  className="inline-flex items-center gap-1 font-semibold text-red-700 hover:text-red-900 shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Coba Lagi</span>
                </button>
              </div>
            )}

            {isLoadingStats && recentActivities.length === 0 ? (
              <div className="bg-[#F9FAFB] border border-gray-200 rounded-xl divide-y divide-gray-200">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="p-4 flex items-center justify-between gap-4 animate-pulse">
                    <div className="space-y-2 flex-1">
                      <div className="h-4 w-48 bg-gray-200 rounded" />
                      <div className="h-3 w-32 bg-gray-200 rounded" />
                    </div>
                    <div className="h-8 w-20 bg-gray-200 rounded-lg" />
                  </div>
                ))}
              </div>
            ) : recentActivities.length > 0 ? (
              <div className="bg-[#F9FAFB] border border-gray-200 rounded-xl divide-y divide-gray-200">
                {recentActivities.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white transition-colors first:rounded-t-xl last:rounded-b-xl"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-white text-gray-700 border border-gray-200">
                          {item.kindLabel}
                        </span>
                        <span className="text-xs text-gray-500">
                          {formatActivityDate(item.timestamp)}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-gray-900 truncate leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs text-gray-500">{item.meta}</p>
                    </div>

                    <div className="shrink-0">
                      {item.kind === 'draft' ? (
                        <button
                          type="button"
                          onClick={() => navigate(`/generator?draft=${item.rawId}`)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-gray-100 text-gray-900 border border-gray-300 font-medium rounded-lg text-xs transition-colors"
                        >
                          <span>Lanjutkan</span>
                          <ChevronRight className="w-3.5 h-3.5 text-gray-500" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleDownloadMaster(item.rawId, item.title)}
                          disabled={downloadingId === item.rawId}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-900 hover:bg-gray-800 disabled:opacity-50 text-white font-medium rounded-lg text-xs transition-colors"
                        >
                          {downloadingId === item.rawId ? (
                            <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          ) : (
                            <Download className="w-3.5 h-3.5" />
                          )}
                          <span>Unduh</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        )}

        {/* 5. Panduan Singkat */}
        {showQuickGuide && (
          <section aria-label="Panduan singkat" className="space-y-4 pt-6 border-t border-gray-200">
            <div className="space-y-1 max-w-[65ch]">
              <h2 className="text-lg font-semibold text-gray-900 leading-[1.25]">
                Panduan Singkat
              </h2>
              <p className="text-sm text-gray-600 leading-[1.5]">
                Empat langkah ringkas untuk menghasilkan file PowerPoint siap presentasi.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {GUIDE_STEPS.map((g) => {
                const Icon = g.icon;
                return (
                  <div
                    key={g.num}
                    className="bg-[#F9FAFB] border border-gray-200 rounded-xl p-5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="w-8 h-8 rounded-lg bg-white border border-gray-200 flex items-center justify-center text-gray-900">
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-mono font-semibold text-gray-400">
                        {g.num}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-gray-900">{g.title}</h3>
                    <p className="text-xs text-gray-600 leading-[1.5]">{g.desc}</p>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
