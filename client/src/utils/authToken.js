import { jwtDecode } from 'jwt-decode';

export function getStoredAuthUser(storage = localStorage) {
  try {
    const storedUser = storage.getItem('user');
    return storedUser ? JSON.parse(storedUser) : null;
  } catch {
    storage.removeItem('user');
    return null;
  }
}

export function clearStoredAuth(storage = localStorage) {
  storage.removeItem('token');
  storage.removeItem('user');
}

export function getTokenStatus(token, options = {}) {
  const { decode = jwtDecode, now = Date.now } = options;

  if (!token) {
    return {
      expired: false,
      valid: false,
      payload: null,
    };
  }

  try {
    const payload = decode(token);
    const expiresAt = payload?.exp ? payload.exp * 1000 : 0;
    const expired = !expiresAt || expiresAt <= now();

    return {
      expired,
      valid: !expired,
      payload,
    };
  } catch {
    return {
      expired: false,
      valid: false,
      payload: null,
    };
  }
}

export function resolveProtectedRouteRedirect({ pathname, requiredRole, role, tokenStatus }) {
  if (!tokenStatus?.valid) {
    return '/login';
  }

  const needsAdmin = requiredRole === 'admin' || pathname === '/admin' || pathname?.startsWith('/admin/');

  if (needsAdmin && role !== 'admin') {
    return '/dashboard';
  }

  return null;
}
