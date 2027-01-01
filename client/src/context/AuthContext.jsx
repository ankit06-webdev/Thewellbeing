import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { auth } from '../config/firebase';
import api from '../services/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [dbUser, setDbUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback((message, type = 'success') => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ message, type, id: Date.now() });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const syncDbUser = useCallback(async (firebaseUser, forceRefreshToken = false) => {
    if (!firebaseUser) {
      setDbUser(null);
      return null;
    }
    try {
      const token = await firebaseUser.getIdToken(forceRefreshToken);
      const res = await api.post(
        '/auth/login',
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const parsed = res.data?.user || res.data?.data || res.data || null;
      setDbUser(parsed);
      return parsed;
    } catch (error) {
      console.error('Backend user sync failed:', error);
      setDbUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setAuthLoading(true);
        setUser(firebaseUser);
        await syncDbUser(firebaseUser);
      } else {
        setUser(null);
        setDbUser(null);
      }
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, [syncDbUser]);

  const logout = async () => {
    try {
      await signOut(auth);
      setUser(null);
      setDbUser(null);
      showToast('You have been logged out safely.', 'success');
      return { success: true };
    } catch (error) {
      console.error('Logout error:', error);
      showToast('Unable to log out right now. Please try again.', 'error');
      return { success: false, error };
    }
  };

  return (
    <AuthContext.Provider value={{ user, dbUser, authLoading, logout, syncDbUser, showToast }}>
      {children}

      {/* Global Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            role={toast.type === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="fixed top-24 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-2rem)] max-w-sm pointer-events-auto"
          >
            <div
              className={`flex items-center gap-3 px-4 py-3 rounded-2xl border shadow-lg backdrop-blur-md text-sm font-medium ${
                toast.type === 'error'
                  ? 'bg-white/95 border-terracotta-500/35 text-ink-900'
                  : 'bg-white/95 border-sage-200 text-ink-900'
              }`}
            >
              {toast.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-terracotta-500 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-sage-700 shrink-0" />
              )}
              <span className="flex-1 leading-snug">{toast.message}</span>
              <button
                type="button"
                onClick={dismissToast}
                aria-label="Dismiss notification"
                className="p-1 rounded-full text-ink-500 hover:text-ink-900 hover:bg-sand/70 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </AuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
