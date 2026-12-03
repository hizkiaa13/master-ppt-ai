import { createContext, useContext, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

const NavigationGuardContext = createContext(null);

/**
 * Menyediakan pengaman navigasi SPA agar tautan di Navbar (seperti logo beranda)
 * memicu dialog konfirmasi perubahan belum tersimpan bila halaman aktif mendaftarkannya.
 */
export function NavigationGuardProvider({ children }) {
  const navigate = useNavigate();
  const guardFnRef = useRef(null);

  const registerGuard = useCallback((fn) => {
    guardFnRef.current = fn;
    return () => {
      if (guardFnRef.current === fn) {
        guardFnRef.current = null;
      }
    };
  }, []);

  const requestNavigate = useCallback(
    (toPath, options) => {
      if (guardFnRef.current) {
        guardFnRef.current(toPath);
        return;
      }
      navigate(toPath, options);
    },
    [navigate]
  );

  return (
    <NavigationGuardContext.Provider value={{ registerGuard, requestNavigate }}>
      {children}
    </NavigationGuardContext.Provider>
  );
}

export function useNavigationGuard() {
  const ctx = useContext(NavigationGuardContext);
  const navigate = useNavigate();
  if (!ctx) {
    return {
      registerGuard: () => () => {},
      requestNavigate: (toPath, options) => navigate(toPath, options),
    };
  }
  return ctx;
}
