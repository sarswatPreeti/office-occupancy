import { createContext, useCallback, useMemo, useState } from 'react';
import { api } from '../utils/api.js';
import { clearStoredAuth, getStoredAuthUser } from '../utils/authToken.js';

export const AuthContext = createContext(null);

export default function AuthProviderComponent({ children }) {
  const [user, setUser] = useState(getStoredAuthUser);
  const [token, setToken] = useState(() => localStorage.getItem('token'));

  const login = useCallback((nextToken, nextUser) => {
    localStorage.setItem('token', nextToken);
    localStorage.setItem('user', JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const logout = useCallback(async ({ redirect = true } = {}) => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Logout is client-authoritative; server-side logging is optional.
    }

    clearStoredAuth();
    setToken(null);
    setUser(null);

    if (redirect && window.location.pathname !== '/login') {
      window.location.assign('/login');
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token),
      login,
      logout,
    }),
    [login, logout, token, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export { AuthProviderComponent as AuthProvider };
