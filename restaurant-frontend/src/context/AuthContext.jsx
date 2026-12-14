import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setSessionExpiredHandler, tokenStore } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(logout);
    if (!tokenStore.getRefresh()) {
      setLoading(false);
      return;
    }
    api
      .me()
      .then(setUser)
      .catch(logout)
      .finally(() => setLoading(false));
  }, [logout]);

  const login = useCallback(async (email, password) => {
    const tokens = await api.login({ email, password });
    tokenStore.save(tokens);
    const me = await api.me();
    setUser(me);
    return me;
  }, []);

  const register = useCallback(
    async (payload) => {
      await api.register(payload);
      return login(payload.email, payload.password);
    },
    [login]
  );

  const refreshUser = useCallback(async () => {
    const me = await api.me();
    setUser(me);
    return me;
  }, []);

  const value = {
    refreshUser,
    user,
    loading,
    login,
    register,
    logout,
    isCustomer: user?.role === 'CUSTOMER',
    isStaffOrAdmin: user?.role === 'STAFF' || user?.role === 'ADMIN',
    isAdmin: user?.role === 'ADMIN',
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
