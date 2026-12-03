import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import WelcomePage from './Welcome';
import {
  Sparkles,
  Layers,
  Download,
  ArrowRight,
  Sliders,
} from 'lucide-react';

const WORKFLOW_HIGHLIGHTS = [
  {
    icon: Sparkles,
    title: 'Copywriting AI Terstruktur',
    description: 'Menyusun isi slide yang relevan dengan topik tanpa teks contoh generik.',
  },
  {
    icon: Sliders,
    title: 'Auto AI vs Manual Layout',
    description: 'Biarkan AI memilih tata letak terbaik atau susun layout setiap slide sendiri.',
  },
  {
    icon: Layers,
    title: '189 Katalog Layout Studio',
    description: 'Pilihan layout siap pakai mulai dari cover, agenda, poin, chart, hingga penutup.',
  },
  {
    icon: Download,
    title: 'Ekspor PPTX Siap Presentasi',
    description: 'Unduh berkas 16:9 dengan tipografi rapi untuk PowerPoint dan Google Slides.',
  },
];

function GuestWelcome() {
  return (
    <div className="bg-white min-h-[calc(100vh-4rem)]">
      {/* Bagian Utama: Judul -> Penjelasan -> Tombol Aksi */}
      <section className="pt-16 sm:pt-24 pb-16 px-4 sm:px-6 max-w-4xl mx-auto text-center space-y-6">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F9FAFB] border border-gray-200 text-gray-700 text-xs font-medium">
          <Sparkles className="w-3.5 h-3.5 text-gray-700" />
          <span>Master PowerPoint Berbasis AI</span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-bold text-gray-900 tracking-tight leading-[1.15] max-w-[22ch] mx-auto">
          Rancang Master Presentasi Profesional dengan AI
        </h1>

        <p className="text-base sm:text-lg font-normal text-gray-600 leading-[1.5] max-w-[65ch] mx-auto">
          Buat master PowerPoint berstandar studio dengan skema monokrom yang rapi, materi terstruktur, dan tata letak presisi siap diunduh menjadi berkas PPTX.
        </p>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
          <Link
            to="/register"
            className="px-6 py-3 bg-gray-900 hover:bg-gray-800 text-white font-semibold rounded-lg text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
          >
            <span>Mulai Sekarang</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/login"
            className="px-6 py-3 bg-white hover:bg-gray-50 text-gray-900 font-semibold rounded-lg text-sm inline-flex items-center justify-center border border-gray-300 transition-colors"
          >
            Masuk ke Akun
          </Link>
        </div>
      </section>

      {/* Bagian Pendukung */}
      <section className="py-14 px-4 sm:px-6 max-w-5xl mx-auto border-t border-gray-200 space-y-8">
        <div className="text-center space-y-2 max-w-[65ch] mx-auto">
          <h2 className="text-xl sm:text-2xl font-semibold text-gray-900 leading-[1.25]">
            Dirancang untuk Kejelasan dan Kecepatan
          </h2>
          <p className="text-sm text-gray-600 leading-[1.5]">
            Empat kapabilitas utama yang memudahkan penyusunan presentasi dari awal hingga selesai.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {WORKFLOW_HIGHLIGHTS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="bg-[#F9FAFB] border border-gray-200 rounded-xl p-5 space-y-3"
              >
                <div className="w-9 h-9 rounded-lg bg-white border border-gray-200 flex items-center justify-center text-gray-900">
                  <Icon className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-semibold text-gray-900 leading-snug">
                  {item.title}
                </h3>
                <p className="text-xs text-gray-600 leading-[1.5]">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default function Home() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-white flex items-center justify-center">
        <div className="w-5 h-5 border-2 border-gray-200 border-t-gray-900 rounded-full animate-spin" />
      </div>
    );
  }

  return user ? <WelcomePage /> : <GuestWelcome />;
}
