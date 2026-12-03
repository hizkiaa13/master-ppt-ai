import { useState, useEffect, useCallback, createContext, useContext } from 'react';
import { authService } from '../services/auth';

const AuthContext = createContext(null);
const WELCOME_STORAGE_KEY = 'master_ppt_welcome_passed';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [welcomePassed, setWelcomePassed] = useState(
    () => localStorage.getItem(WELCOME_STORAGE_KEY) === 'true'
  );

  useEffect(() => {
    const initAuth = async () => {
      const token = authService.getToken();
      if (token) {
        try {
          const res = await authService.getMe();
          if (res.success) {
            setUser(res.data);
          }
        } catch {
          authService.logout();
          setWelcomePassed(false);
        }
      } else {
        localStorage.removeItem(WELCOME_STORAGE_KEY);
        setWelcomePassed(false);
      }
      setLoading(false);
    };
    initAuth();
  }, []);

  const markWelcomePassed = useCallback(() => {
    localStorage.setItem(WELCOME_STORAGE_KEY, 'true');
    setWelcomePassed(true);
  }, []);

  const resetWelcomePassed = useCallback(() => {
    localStorage.removeItem(WELCOME_STORAGE_KEY);
    setWelcomePassed(false);
  }, []);

  const login = useCallback(async (email, password) => {
    localStorage.removeItem(WELCOME_STORAGE_KEY);
    setWelcomePassed(false);
    const res = await authService.login(email, password);
    if (res.success) {
      setUser(res.data.user);
    }
    return res;
  }, []);

  const register = useCallback(async (data) => {
    localStorage.removeItem(WELCOME_STORAGE_KEY);
    setWelcomePassed(false);
    const res = await authService.register(data);
    if (res.success) {
      setUser(res.data.user);
    }
    return res;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    localStorage.removeItem(WELCOME_STORAGE_KEY);
    setWelcomePassed(false);
    setUser(null);
  }, []);

  const updateUser = useCallback((userData) => {
    setUser((prev) => ({ ...prev, ...userData }));
    const stored = localStorage.getItem('user');
    if (stored) {
      localStorage.setItem('user', JSON.stringify({ ...JSON.parse(stored), ...userData }));
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        welcomePassed,
        markWelcomePassed,
        resetWelcomePassed,
        login,
        register,
        logout,
        updateUser,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
