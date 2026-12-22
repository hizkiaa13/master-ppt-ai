import { useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import toast, { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { NavigationGuardProvider } from './hooks/useNavigationGuard';
import Navbar from './components/Layout/Navbar';
import Footer from './components/Layout/Footer';

import Home from './pages/Home';
import LoginPage from './pages/Login';
import RegisterPage from './pages/Register';
import DashboardPage from './pages/Dashboard';
import DraftsPage from './pages/Drafts';
import GeneratorPage from './pages/Generator';
import ProfilePage from './pages/Profile';
import HistoryPage from './pages/History';
import AdminPage from './pages/Admin';

// Protected Route component
function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gray-900 flex items-center justify-center text-white shadow-xs">
            <span className="font-bold text-base">M</span>
          </div>
          <div className="w-5 h-5 border-2 border-gray-200 border-t-gray-900 rounded-full animate-spin" />
          <p className="text-gray-500 text-xs">Memuat aplikasi...</p>
        </div>
      </div>
    );
  }

  return user ? children : <Navigate to="/login" replace />;
}

// Admin only route (redirects regular users to / with error message)
function AdminRoute({ children }) {
  const { user, loading } = useAuth();
  const warnedRef = useRef(false);

  useEffect(() => {
    if (!loading && user && user.role !== 'admin' && !warnedRef.current) {
      warnedRef.current = true;
      toast.error('Halaman tidak tersedia.');
    }
  }, [loading, user]);

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gray-900 flex items-center justify-center text-white shadow-xs">
            <span className="font-bold text-base">M</span>
          </div>
          <div className="w-5 h-5 border-2 border-gray-200 border-t-gray-900 rounded-full animate-spin" />
          <p className="text-gray-500 text-xs">Memverifikasi akses...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  return children;
}

// Public only route (redirect to / or /admin if already logged in)
function PublicRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (user) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/'} replace />;
  }
  return children;
}

function AppRoutes() {
  return (
    <NavigationGuardProvider>
      <div className="flex flex-col min-h-screen bg-white">
        <Navbar />
        <main className="flex-1 pt-16">
          <Routes>
            {/* Beranda sekaligus Halaman Penyambut (adaptif sesuai status login) */}
            <Route path="/" element={<Home />} />

            {/* Alias /welcome mengarah ke beranda / */}
            <Route path="/welcome" element={<Navigate to="/" replace />} />

            <Route
              path="/login"
              element={
                <PublicRoute>
                  <LoginPage />
                </PublicRoute>
              }
            />

            <Route
              path="/register"
              element={
                <PublicRoute>
                  <RegisterPage />
                </PublicRoute>
              }
            />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/drafts"
              element={
                <ProtectedRoute>
                  <DraftsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/generator"
              element={
                <ProtectedRoute>
                  <GeneratorPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/history"
              element={
                <ProtectedRoute>
                  <HistoryPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/admin"
              element={
                <AdminRoute>
                  <AdminPage />
                </AdminRoute>
              }
            />
            <Route
              path="/admin/*"
              element={
                <AdminRoute>
                  <AdminPage />
                </AdminRoute>
              }
            />

            {/* 404 */}
            <Route
              path="*"
              element={
                <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center bg-white px-4">
                  <div className="text-center space-y-3">
                    <div className="text-7xl font-bold text-gray-900 leading-none">404</div>
                    <h2 className="text-xl font-semibold text-gray-900">Halaman Tidak Ditemukan</h2>
                    <p className="text-sm text-gray-500 max-w-sm mx-auto leading-relaxed">
                      Halaman yang Anda cari tidak tersedia atau telah dipindahkan.
                    </p>
                    <div className="pt-2">
                      <Link to="/" className="btn-primary">
                        Kembali ke Beranda
                      </Link>
                    </div>
                  </div>
                </div>
              }
            />
          </Routes>
        </main>
        <Footer />
      </div>
    </NavigationGuardProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#FFFFFF',
              color: '#111827',
              border: '1px solid #E5E7EB',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: '500',
              fontFamily: 'Inter, sans-serif',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
            },
            success: {
              iconTheme: { primary: '#10B981', secondary: '#FFFFFF' },
            },
            error: {
              iconTheme: { primary: '#EF4444', secondary: '#FFFFFF' },
            },
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  );
}
