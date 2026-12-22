import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from '../config/firebase';
import api from '../services/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [dbUser, setDbUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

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
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  return (
    <AuthContext.Provider value={{ user, dbUser, authLoading, logout, syncDbUser }}>
      {children}
    </AuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
