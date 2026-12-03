import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import DashboardLayout from '../components/Layout/DashboardLayout';
import { pptxService } from '../services/pptx';
import { draftService } from '../services/draft';
import DraftCard from '../components/Dashboard/DraftCard';
import toast from 'react-hot-toast';
import {
  Plus,
  Clock,
  Download,
  Trash2,
  FileText,
  BookOpen,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';

function HistoryCardItem({ item, onDelete }) {
  const [downloading, setDownloading] = useState(false);
  const displayTitle = item.title || item.theme_name || item.custom_title || 'Base Master PowerPoint';
  const slideCount = item.slideCount || item.slide_count || 5;
  const language = (item.language || item.output_language) === 'en' ? 'English' : 'Indonesia';
  const createdAt = item.createdAt || item.created_at;

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const fileName = `${displayTitle.replace(/[^a-zA-Z0-9_-]/g, '_')}-master.pptx`;
      await pptxService.download(item.id, fileName, true);
      toast.success('File berhasil diunduh!');
    } catch {
      toast.error('Gagal mengunduh file.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm hover:border-gray-400 transition-all flex flex-col justify-between">
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold text-gray-900 text-sm leading-snug line-clamp-2" title={displayTitle}>
            {displayTitle}
          </h3>
          <button
            type="button"
            onClick={() => onDelete(item.id)}
            className="p-1 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
            title="Hapus Riwayat"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <p className="text-xs text-gray-500 flex items-center gap-2">
          <span>{slideCount} slide</span>
          <span>•</span>
          <span>{language}</span>
        </p>

        {createdAt && (
          <p className="text-[11px] text-gray-400 flex items-center gap-1.5 pt-1">
            <Clock className="w-3 h-3 text-gray-400" />
            {new Date(createdAt).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
        )}
      </div>

      <div className="pt-4 mt-3 border-t border-gray-100 flex items-center justify-between">
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-gray-900 hover:bg-gray-800 disabled:opacity-50 text-white font-medium rounded-lg text-xs transition-colors"
        >
          {downloading ? (
            <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <Download className="w-3.5 h-3.5" />
          )}
          <span>Download Ulang</span>
        </button>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [history, setHistory] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [loadingDrafts, setLoadingDrafts] = useState(true);
  const [draftsError, setDraftsError] = useState(null);
  const [historyError, setHistoryError] = useState(null);

  const loadDashboardData = useCallback(() => {
    let active = true;

    setLoadingHistory(true);
    setHistoryError(null);
    pptxService
      .getHistory()
      .then((r) => {
        if (!active) return;
        if (r?.success) setHistory(r.data || []);
        else setHistoryError(r?.message || 'Gagal memuat riwayat master.');
      })
      .catch((err) => {
        if (!active) return;
        setHistoryError(err?.response?.data?.message || 'Gagal memuat riwayat master.');
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });

    setLoadingDrafts(true);
    setDraftsError(null);
    draftService
      .getAll()
      .then((r) => {
        if (!active) return;
        if (r?.success) setDrafts(r.data || []);
        else setDraftsError(r?.message || 'Gagal memuat daftar draft.');
      })
      .catch((err) => {
        if (!active) return;
        setDraftsError(err?.response?.data?.message || 'Gagal memuat daftar draft.');
      })
      .finally(() => {
        if (active) setLoadingDrafts(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Muat saat halaman dibuka dan segarkan saat pengguna kembali dari generator
  useEffect(() => {
    const cleanup = loadDashboardData();
    return cleanup;
  }, [loadDashboardData, location.key]);

  const handleResumeDraft = (draftId) => navigate(`/generator?draft=${draftId}`);

  const handleDeleteDraft = async (draftId) => {
    const confirmed = window.confirm('Hapus draft ini? Tindakan tidak dapat dibatalkan.');
    if (!confirmed) return;
    try {
      const res = await draftService.delete(draftId);
      if (res?.success) {
        setDrafts((prev) => prev.filter((d) => d.id !== draftId));
        toast.success('Draft berhasil dihapus.');
      }
    } catch {
      toast.error('Gagal menghapus draft.');
    }
  };

  const handleDeleteHistory = async (historyId) => {
    const confirmed = window.confirm('Hapus riwayat master ini? Tindakan tidak dapat dibatalkan.');
    if (!confirmed) return;
    try {
      const res = await pptxService.deleteHistory(historyId);
      if (res?.success) {
        setHistory((prev) => prev.filter((h) => h.id !== historyId));
        toast.success('Riwayat berhasil dihapus.');
      }
    } catch {
      toast.error('Gagal menghapus riwayat.');
    }
  };

  const inProgressDrafts = [...drafts]
    .filter((d) => d.status !== 'completed')
    .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));

  const sortedHistory = [...history].sort(
    (a, b) => new Date(b.createdAt || b.created_at || 0) - new Date(a.createdAt || a.created_at || 0)
  );

  const visibleDrafts = inProgressDrafts.slice(0, 6);
  const visibleHistory = sortedHistory.slice(0, 6);

  const isBrandNewEmpty =
    !loadingDrafts &&
    !loadingHistory &&
    !draftsError &&
    !historyError &&
    inProgressDrafts.length === 0 &&
    sortedHistory.length === 0;

  return (
    <DashboardLayout>
      <main className="max-w-6xl mx-auto p-6 md:p-10 space-y-10">
        {/* Header Dashboard */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-200">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
              Dashboard
            </h1>
            <p className="text-xs text-gray-500 mt-1">
              Kelola draft yang sedang dikerjakan dan riwayat master presentasi Anda, {user?.name || 'Pengguna'}.
            </p>
          </div>

          <Link
            to="/generator"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-gray-900 hover:bg-gray-800 text-white font-semibold rounded-lg text-xs transition-colors shadow-sm shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Master Baru</span>
          </Link>
        </div>

        {/* Empty state terpadu jika pengguna baru belum memiliki draft maupun riwayat */}
        {isBrandNewEmpty ? (
          <section className="bg-[#F9FAFB] border border-dashed border-gray-300 rounded-2xl p-12 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-gray-200 text-gray-700 flex items-center justify-center mx-auto">
              <FileText className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-gray-900">
                Belum Ada Draft maupun Riwayat Master
              </h2>
              <p className="text-xs text-gray-600 max-w-md mx-auto leading-relaxed">
                Mulai buat presentasi pertama Anda dengan AI. Draft akan tersimpan otomatis saat menyusun materi, dan berkas final akan tercatat di Riwayat Master.
              </p>
            </div>
            <Link
              to="/generator"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gray-900 hover:bg-gray-800 text-white font-semibold text-xs rounded-lg transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Buat Master Baru</span>
            </Link>
          </section>
        ) : (
          <>
            {/* ─── SECTION: DRAFT TERSIMPAN ─── */}
            <section id="drafts" className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-gray-700" />
                  <h2 className="text-base font-bold text-gray-900">
                    Draft Tersimpan
                  </h2>
                  {!loadingDrafts && inProgressDrafts.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-800 border border-gray-200">
                      {inProgressDrafts.length}
                    </span>
                  )}
                </div>

                {inProgressDrafts.length > 0 && (
                  <Link
                    to="/drafts"
                    className="text-xs font-semibold text-gray-900 hover:underline shrink-0"
                  >
                    Lihat Semua Draft →
                  </Link>
                )}
              </div>

              {loadingDrafts ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="bg-[#F9FAFB] border border-gray-200 rounded-xl p-5 h-36 animate-pulse" />
                  ))}
                </div>
              ) : draftsError ? (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between gap-3 text-xs text-red-800">
                  <span className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{draftsError}</span>
                  </span>
                  <button
                    type="button"
                    onClick={loadDashboardData}
                    className="inline-flex items-center gap-1 font-semibold text-red-700 hover:text-red-900 shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Coba Lagi</span>
                  </button>
                </div>
              ) : visibleDrafts.length === 0 ? (
                <div className="bg-[#F9FAFB] border border-dashed border-gray-300 rounded-xl p-8 text-center">
                  <BookOpen className="w-7 h-7 text-gray-300 mx-auto mb-2" />
                  <p className="text-xs font-medium text-gray-600">
                    Belum ada draft yang sedang dikerjakan.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {visibleDrafts.map((draft) => (
                    <DraftCard
                      key={draft.id}
                      draft={draft}
                      onResume={handleResumeDraft}
                      onDelete={handleDeleteDraft}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* ─── SECTION: RIWAYAT MASTER ─── */}
            <section className="space-y-4 pt-6 border-t border-gray-200">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-gray-700" />
                  <h2 className="text-base font-bold text-gray-900">
                    Riwayat Master
                  </h2>
                  {!loadingHistory && sortedHistory.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-800 border border-gray-200">
                      {sortedHistory.length}
                    </span>
                  )}
                </div>

                {sortedHistory.length > 0 && (
                  <Link
                    to="/history"
                    className="text-xs font-semibold text-gray-900 hover:underline shrink-0"
                  >
                    Lihat Semua Riwayat →
                  </Link>
                )}
              </div>

              {loadingHistory ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="bg-[#F9FAFB] border border-gray-200 rounded-xl p-5 h-40 animate-pulse" />
                  ))}
                </div>
              ) : historyError ? (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between gap-3 text-xs text-red-800">
                  <span className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{historyError}</span>
                  </span>
                  <button
                    type="button"
                    onClick={loadDashboardData}
                    className="inline-flex items-center gap-1 font-semibold text-red-700 hover:text-red-900 shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Coba Lagi</span>
                  </button>
                </div>
              ) : visibleHistory.length === 0 ? (
                <div className="bg-[#F9FAFB] border border-dashed border-gray-300 rounded-xl p-10 text-center space-y-3">
                  <div className="w-10 h-10 rounded-lg bg-gray-200 flex items-center justify-center mx-auto text-gray-500">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-900">Belum Ada Riwayat Master</h3>
                    <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                      Master PowerPoint yang telah Anda unduh akan otomatis tersimpan di sini.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {visibleHistory.map((item) => (
                    <HistoryCardItem
                      key={item.id}
                      item={item}
                      onDelete={handleDeleteHistory}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </DashboardLayout>
  );
}
