import Sidebar from './Sidebar';

/**
 * Tata letak halaman aplikasi terautentikasi dengan Sidebar di kiri (desktop)
 * dan navigasi bawah responsif di ponsel.
 */
export default function DashboardLayout({ children }) {
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-white flex flex-col md:flex-row">
      <Sidebar />
      <div className="flex-1 min-w-0 pb-20 md:pb-0">
        {children}
      </div>
    </div>
  );
}
