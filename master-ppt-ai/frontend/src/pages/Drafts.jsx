import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/Layout/DashboardLayout';
import DraftCard from '../components/Dashboard/DraftCard';
import { draftService } from '../services/draft';
import toast from 'react-hot-toast';
import {
  Plus,
  BookOpen,
  ArrowLeft,
  Clock,
} from 'lucide-react';

export default function DraftsPage() {
  const navigate = useNavigate();
  const [drafts, setDrafts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  const fetchDrafts = useCallback(async () => {
    try {
      setLoading(true);
      setFetchError(null);
      const res = await draftService.getAll();
      if (res?.success) {
        setDrafts(res.data || []);
      } else {
        throw new Error(res?.message || 'Gagal memuat daftar draft.');
      }
    } catch (err) {
      const msg = err?.response?.data?.message || err.message || 'Gagal memuat draft dari server.';
      setFetchError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDrafts();
  }, [fetchDrafts]);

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

  const activeDrafts = drafts
    .filter((d) => d.status !== 'completed')
    .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));

  return (
    <DashboardLayout>
      <main className="max-w-6xl mx-auto p-6 md:p-10 space-y-6">
        {/* Back link */}
        <div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-gray-900 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Dashboard</span>
          </Link>
        </div>

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-200">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
                Draft Tersimpan
              </h1>
              {!loading && activeDrafts.length > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-800 border border-gray-200">
                  {activeDrafts.length}
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Lanjutkan penyusunan master presentasi yang belum selesai dari titik terakhir.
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

        {/* Content */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-[#F9FAFB] border border-gray-200 rounded-xl p-5 h-36 animate-pulse" />
            ))}
          </div>
        ) : fetchError ? (
          <div className="bg-red-50 border border-red-200 rounded-xl p-8 text-center space-y-3">
            <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <span className="text-base font-bold">!</span>
            </div>
            <div>
              <h3 className="text-sm font-bold text-red-900">Gagal Memuat Draft</h3>
              <p className="text-xs text-red-700 mt-1 max-w-md mx-auto">{fetchError}</p>
            </div>
            <button
              type="button"
              onClick={fetchDrafts}
              className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-medium text-xs rounded-lg transition-colors"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Coba Lagi</span>
            </button>
          </div>
        ) : activeDrafts.length === 0 ? (
          <div className="bg-[#F9FAFB] border border-dashed border-gray-300 rounded-xl p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-lg bg-gray-200 flex items-center justify-center mx-auto text-gray-500">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-gray-900">Belum Ada Draft Aktif</h3>
              <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                Draft akan tersimpan otomatis saat Anda mulai menyusun materi presentasi di Generator.
              </p>
            </div>
            <Link
              to="/generator"
              className="inline-flex items-center gap-2 px-4 py-2 bg-gray-900 hover:bg-gray-800 text-white font-medium text-xs rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Buat Master Baru</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeDrafts.map((draft) => (
              <DraftCard
                key={draft.id}
                draft={draft}
                onResume={handleResumeDraft}
                onDelete={handleDeleteDraft}
              />
            ))}
          </div>
        )}
      </main>
    </DashboardLayout>
  );
}
