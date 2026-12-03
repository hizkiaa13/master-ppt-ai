import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import toast from 'react-hot-toast';
import {
  LayoutDashboard,
  Sparkles,
  BookOpen,
  History,
  User,
  LogOut,
  Presentation,
} from 'lucide-react';

export const SIDEBAR_MENU_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', shortLabel: 'Dashboard', icon: LayoutDashboard },
  { to: '/generator', label: 'Buat Master Baru', shortLabel: 'Buat', icon: Sparkles },
  { to: '/drafts', label: 'Draft', shortLabel: 'Draft', icon: BookOpen },
  { to: '/history', label: 'Riwayat Master', shortLabel: 'Riwayat', icon: History },
  { to: '/profile', label: 'Profil', shortLabel: 'Profil', icon: User },
];

export default function Sidebar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    toast.success('Logout berhasil! Sampai jumpa.');
    navigate('/');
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
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-60 bg-white border-r border-gray-200 flex-col justify-between shrink-0 min-h-[calc(100vh-4rem)]">
        {/* Bagian Atas: Brand Studio & Menu Navigasi */}
        <div>
          <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gray-900 flex items-center justify-center text-white shrink-0">
              <Presentation className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-sm text-gray-900 leading-tight truncate">
                Workspace
              </h2>
              <p className="text-[11px] text-gray-500 truncate">Studio Presentasi</p>
            </div>
          </div>

          <nav aria-label="Menu utama" className="p-3 space-y-1">
            {SIDEBAR_MENU_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex items-center gap-3 px-3.5 py-2.5 text-xs transition-all ${
                    active
                      ? 'bg-[#F9FAFB] text-gray-900 font-semibold border-l-4 border-gray-900 rounded-r-lg rounded-l-none'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium rounded-lg border-l-4 border-transparent'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-gray-900' : 'text-gray-400'}`} />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bagian Bawah: User Info & Logout */}
        <div className="p-4 border-t border-gray-100 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-gray-900 text-white font-semibold text-xs flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-gray-900 truncate">
                {user?.name || 'Pengguna'}
              </p>
              <p className="text-[11px] text-gray-500 truncate">{user?.email || ''}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-gray-700 hover:text-red-600 hover:bg-red-50 border border-gray-200 rounded-lg transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi bawah ponsel"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-gray-200 grid grid-cols-5 shadow-[0_-2px_10px_rgba(0,0,0,0.04)]"
      >
        {SIDEBAR_MENU_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-label={item.label}
              className={`flex flex-col items-center justify-center py-2 px-1 gap-1 text-[10px] transition-colors border-t-2 ${
                active
                  ? 'border-gray-900 bg-[#F9FAFB] text-gray-900 font-semibold'
                  : 'border-transparent text-gray-500 hover:text-gray-900'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-gray-900' : 'text-gray-400'}`} />
              <span className="truncate max-w-full">{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
