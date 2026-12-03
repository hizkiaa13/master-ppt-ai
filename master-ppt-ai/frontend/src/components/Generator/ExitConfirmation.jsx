import { AlertTriangle, X, Save, LogOut } from 'lucide-react';

/**
 * Dialog konfirmasi keluar saat pengguna mencoba berpindah halaman
 * dari Generator sementara terdapat perubahan yang belum disimpan.
 */
export default function ExitConfirmation({ onSaveAndExit, onDiscard, onContinue, isSaving = false }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exit-confirm-title"
    >
      <div className="bg-white w-full max-w-md rounded-2xl border border-gray-200 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-[#F9FAFB] border-b border-gray-200 px-6 py-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gray-900 text-white flex items-center justify-center shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 id="exit-confirm-title" className="font-bold text-gray-900 text-base leading-snug">
              Simpan Perubahan Sebelum Keluar?
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Anda masih memiliki penyusunan slide yang belum selesai.
            </p>
          </div>
          <button
            type="button"
            onClick={onContinue}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-900 hover:bg-gray-200/70 transition-colors"
            aria-label="Tutup dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          <p className="text-sm text-gray-600 leading-relaxed">
            Perubahan slide Anda yang belum disimpan akan hilang jika berpindah halaman sekarang. Simpan sebagai draft atau buang perubahan untuk melanjutkan.
          </p>

          <div className="space-y-2.5">
            {/* Save & Exit */}
            <button
              type="button"
              onClick={onSaveAndExit}
              disabled={isSaving}
              className="w-full btn-primary flex items-center justify-center gap-2 py-2.5 text-xs sm:text-sm disabled:opacity-60"
            >
              {isSaving ? (
                <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{isSaving ? 'Menyimpan...' : 'Simpan Draft & Keluar'}</span>
            </button>

            {/* Discard & Exit */}
            <button
              type="button"
              onClick={onDiscard}
              disabled={isSaving}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50 text-xs sm:text-sm font-semibold transition-colors disabled:opacity-60"
            >
              <LogOut className="w-4 h-4" />
              <span>Buang Perubahan &amp; Keluar</span>
            </button>

            {/* Continue editing */}
            <button
              type="button"
              onClick={onContinue}
              disabled={isSaving}
              className="w-full btn-secondary text-xs sm:text-sm py-2.5 disabled:opacity-60"
            >
              Lanjutkan Edit
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
