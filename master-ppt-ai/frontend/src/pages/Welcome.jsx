import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import toast from 'react-hot-toast';
import {
  Presentation,
  LogOut,
  ArrowRight,
  Plus,
  Sparkles,
  Sliders,
  Eye,
  Download,
  HelpCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

const WORKFLOW_STEPS = [
  { num: '01', icon: Sparkles, text: 'Isi tema dan topik' },
  { num: '02', icon: Sliders, text: 'Pilih layout' },
  { num: '03', icon: Eye, text: 'Sunting pratinjau' },
  { num: '04', icon: Download, text: 'Unduh berkas' },
];

export default function WelcomePage() {
  const { user, logout, markWelcomePassed } = useAuth();
  const navigate = useNavigate();
  const [showGuide, setShowGuide] = useState(false);

  const handleEnterDashboard = () => {
    markWelcomePassed();
    navigate('/dashboard', { replace: true });
  };

  const handleCreateMaster = () => {
    markWelcomePassed();
    navigate('/generator');
  };

  const handleLogout = async () => {
    await logout();
    toast.success('Logout berhasil! Sampai jumpa.');
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Header Minimal: Logo di kiri & Logout di sudut kanan atas (tanpa sidebar, tanpa menu draft/riwayat) */}
      <header className="w-full border-b border-gray-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gray-900 flex items-center justify-center text-white shrink-0">
              <Presentation className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-base sm:text-lg tracking-tight text-gray-900">
              Master PPT AI
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-gray-700 hover:text-red-600 hover:bg-red-50 border border-gray-200 rounded-lg transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </header>

      {/* Konten Sambutan Terpusat dengan Lebar Terbatas */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-10 sm:py-16">
        <div className="w-full max-w-2xl mx-auto space-y-10 text-center">
          {/* 1. Sapaan Utama */}
          <section className="space-y-3">
            <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">
              Selamat datang, {user?.name || 'Pengguna'}
            </h1>
            <p className="text-sm sm:text-base text-gray-600 max-w-xl mx-auto leading-relaxed">
              Susun master PowerPoint profesional dengan bantuan AI untuk merangkai materi, memilih layout katalog studio, lalu mengunduh berkas PPTX siap pakai.
            </p>
          </section>

          {/* 2. Ilustrasi Sketsa Slide Monokrom (SVG) */}
          <section aria-label="Ilustrasi sketsa layout slide" className="flex justify-center">
            <div className="w-full max-w-md bg-[#F9FAFB] border border-gray-200 rounded-2xl p-6 sm:p-8">
              <svg
                viewBox="0 0 360 210"
                className="w-full h-auto"
                role="img"
                aria-label="Sketsa tata letak slide presentasi monokrom"
              >
                {/* Slide bayangan di belakang */}
                <rect
                  x="34"
                  y="24"
                  width="304"
                  height="170"
                  rx="10"
                  fill="#F3F4F6"
                  stroke="#D1D5DB"
                  strokeWidth="1.5"
                />
                {/* Kanvas slide utama 16:9 */}
                <rect
                  x="20"
                  y="14"
                  width="304"
                  height="170"
                  rx="10"
                  fill="#FFFFFF"
                  stroke="#111827"
                  strokeWidth="1.75"
                />
                {/* Penanda Logo sudut kanan atas */}
                <rect x="288" y="28" width="20" height="10" rx="2" fill="#E5E7EB" />
                {/* Judul Slide */}
                <rect x="38" y="30" width="136" height="10" rx="3" fill="#111827" />
                <rect x="38" y="46" width="88" height="5" rx="2.5" fill="#9CA3AF" />

                {/* 3 Kartu Poin Sejajar Sama Tinggi */}
                {[0, 1, 2].map((idx) => {
                  const x = 38 + idx * 92;
                  return (
                    <g key={idx}>
                      <rect
                        x={x}
                        y="68"
                        width="82"
                        height="96"
                        rx="6"
                        fill="#F9FAFB"
                        stroke="#D1D5DB"
                        strokeWidth="1.25"
                      />
                      <circle cx={x + 16} cy="84" r="5" fill="#111827" />
                      <rect x={x + 11} y="98" width="58" height="6" rx="2" fill="#374151" />
                      <rect x={x + 11} y="112" width="60" height="4" rx="2" fill="#D1D5DB" />
                      <rect x={x + 11} y="121" width="54" height="4" rx="2" fill="#D1D5DB" />
                      <rect x={x + 11} y="130" width="46" height="4" rx="2" fill="#D1D5DB" />
                    </g>
                  );
                })}
              </svg>
            </div>
          </section>

          {/* 3. Ringkasan Alur (4 Langkah, 1 Baris per Langkah) */}
          <section aria-label="Ringkasan alur pembuatan" className="text-left">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {WORKFLOW_STEPS.map((step) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.num}
                    className="flex items-center gap-3 px-4 py-3 bg-[#F9FAFB] border border-gray-200 rounded-xl"
                  >
                    <span className="text-xs font-mono font-bold text-gray-400 shrink-0">
                      {step.num}
                    </span>
                    <Icon className="w-4 h-4 text-gray-800 shrink-0" />
                    <span className="text-xs sm:text-sm font-semibold text-gray-900 truncate">
                      {step.text}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 4. Tombol Utama & Sekunder */}
          <section className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleEnterDashboard}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-gray-900 hover:bg-gray-800 text-white font-semibold rounded-lg text-sm transition-colors shadow-sm"
            >
              <span>Masuk ke Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleCreateMaster}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-white hover:bg-gray-50 text-gray-900 font-semibold rounded-lg text-sm border border-gray-300 transition-colors"
            >
              <Plus className="w-4 h-4 text-gray-700" />
              <span>Buat Master Baru</span>
            </button>
          </section>

          {/* 5. Keterangan Kecil & Panduan Singkat */}
          <section className="pt-2 space-y-3">
            <button
              type="button"
              onClick={() => setShowGuide((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-gray-900 transition-colors"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Panduan singkat penggunaan</span>
              {showGuide ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            {showGuide && (
              <div className="bg-[#F9FAFB] border border-gray-200 rounded-xl p-4 text-left text-xs text-gray-600 space-y-2 max-w-xl mx-auto">
                <p className="font-semibold text-gray-900">Tips Cepat Memulai:</p>
                <ul className="list-disc pl-4 space-y-1">
                  <li>Pilih mode <strong>Auto AI</strong> untuk pemilihan layout otomatis, atau mode <strong>Manual</strong> untuk menentukan desain per slide sejak awal.</li>
                  <li>Gunakan halaman <strong>Preview &amp; Edit</strong> untuk mengatur tipografi, mengunggah logo, dan menyesuaikan teks sebelum ekspor.</li>
                  <li>Draft tersimpan otomatis selama proses penyusunan, dan setiap hasil unduhan masuk ke <strong>Riwayat Master</strong>.</li>
                </ul>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
