import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useNavigationGuard } from '../../hooks/useNavigationGuard';
import toast from 'react-hot-toast';
import {
  LayoutDashboard,
  Sparkles,
  BookOpen,
  History,
  User,
  LogOut,
  Menu,
  X,
  Presentation,
} from 'lucide-react';

export const NAV_MENU_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/generator', label: 'Buat Master Baru', icon: Sparkles },
  { to: '/drafts', label: 'Draft', icon: BookOpen },
  { to: '/history', label: 'Riwayat Master', icon: History },
  { to: '/profile', label: 'Profil', icon: User },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const { requestNavigate } = useNavigationGuard();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (e, toPath) => {
    if (e) e.preventDefault();
    setMobileOpen(false);
    requestNavigate(toPath);
  };

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    toast.success('Logout berhasil! Sampai jumpa.');
    requestNavigate('/');
  };

  const isActive = (path) =>
    location.pathname === path || location.pathname.startsWith(path + '/');

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((w) => w[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'U';

  return (
    <header className="fixed top-0 inset-x-0 z-40 h-16 bg-white border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-4">
        {/* Kiri: Logo Aplikasi (selalu mengarah ke / via SPA dengan efek hover halus) */}
        <a
          href="/"
          onClick={(e) => handleNav(e, '/')}
          title="Kembali ke Beranda"
          className="group inline-flex items-center gap-2.5 px-2 py-1.5 -ml-2 rounded-lg hover:bg-gray-100 active:scale-[0.98] transition-all cursor-pointer shrink-0"
        >
          <div className="w-8 h-8 rounded-lg bg-gray-900 flex items-center justify-center text-white group-hover:scale-105 transition-transform">
            <Presentation className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-base sm:text-lg tracking-tight text-gray-900 group-hover:text-black">
            Master PPT AI
          </span>
        </a>

        {/* Tengah/Kanan: Menu Horizontal (Layar Lebar lg+) */}
        {user && (
          <nav aria-label="Menu navigasi utama" className="hidden lg:flex items-center gap-1 h-full">
            {NAV_MENU_ITEMS.map(({ to, label, icon: Icon }) => {
              const active = isActive(to);
              return (
                <a
                  key={to}
                  href={to}
                  onClick={(e) => handleNav(e, to)}
                  className={`h-full inline-flex items-center gap-2 px-3 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
                    active
                      ? 'border-gray-900 bg-[#F9FAFB] text-gray-900 font-semibold'
                      : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-gray-900' : 'text-gray-400'}`} />
                  <span>{label}</span>
                </a>
              );
            })}
          </nav>
        )}

        {/* Kanan: Nama Pengguna + Logout (Layar Lebar) & Tombol Menu Lipat (Tablet/Ponsel) */}
        <div className="flex items-center gap-2.5 shrink-0">
          {user ? (
            <>
              <div className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#F9FAFB] border border-gray-200">
                <div className="w-6 h-6 rounded-full bg-gray-900 flex items-center justify-center text-[11px] font-semibold text-white shrink-0">
                  {initials}
                </div>
                <span className="text-xs font-semibold text-gray-900 max-w-[130px] truncate">
                  {user.name || 'Pengguna'}
                </span>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-gray-700 hover:text-red-600 hover:bg-red-50 border border-gray-200 rounded-lg transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>

              {/* Tombol Menu Lipat Tablet & Ponsel */}
              <button
                type="button"
                onClick={() => setMobileOpen((prev) => !prev)}
                aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
                aria-expanded={mobileOpen}
                className="lg:hidden p-2 rounded-lg text-gray-700 hover:text-gray-900 hover:bg-gray-100 border border-gray-200 transition-colors"
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2.5">
              <a
                href="/login"
                onClick={(e) => handleNav(e, '/login')}
                className="px-3.5 py-2 text-xs sm:text-sm font-medium text-gray-700 hover:text-gray-900 transition-colors"
              >
                Login
              </a>
              <a
                href="/register"
                onClick={(e) => handleNav(e, '/register')}
                className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-gray-900 hover:bg-gray-800 rounded-lg transition-colors"
              >
                Daftar
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Panel Menu Lipat (Tablet & Ponsel) */}
      {mobileOpen && user && (
        <div className="lg:hidden fixed top-16 inset-x-0 z-40 bg-white border-b border-gray-200 shadow-lg">
          <div className="max-w-7xl mx-auto p-4 space-y-2">
            {/* Info Pengguna di Tablet/Ponsel */}
            <div className="flex items-center gap-2.5 px-3 py-2.5 bg-[#F9FAFB] border border-gray-200 rounded-lg">
              <div className="w-8 h-8 rounded-full bg-gray-900 flex items-center justify-center text-xs font-semibold text-white shrink-0">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-gray-900 truncate">
                  {user.name || 'Pengguna'}
                </p>
                <p className="text-[11px] text-gray-500 truncate">{user.email || ''}</p>
              </div>
            </div>

            {/* Seluruh Menu Navigasi termasuk Profil */}
            <nav aria-label="Menu navigasi mobile" className="space-y-1 pt-1">
              {NAV_MENU_ITEMS.map(({ to, label, icon: Icon }) => {
                const active = isActive(to);
                return (
                  <a
                    key={to}
                    href={to}
                    onClick={(e) => handleNav(e, to)}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm transition-colors ${
                      active
                        ? 'bg-[#F9FAFB] text-gray-900 font-semibold border-l-4 border-gray-900 rounded-l-none'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-gray-900' : 'text-gray-400'}`} />
                    <span>{label}</span>
                  </a>
                );
              })}
            </nav>

            {/* Tombol Logout */}
            <div className="pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-3 w-full px-3.5 py-2.5 rounded-lg text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
