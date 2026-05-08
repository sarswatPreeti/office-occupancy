import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { getTokenStatus, resolveProtectedRouteRedirect } from '../utils/authToken.js';

export default function ProtectedRoute({ children, requiredRole }) {
  const location = useLocation();
  const { token, user } = useAuth();
  const tokenStatus = getTokenStatus(token || localStorage.getItem('token'));
  const redirectTo = resolveProtectedRouteRedirect({
    pathname: location.pathname,
    requiredRole,
    role: user?.role,
    tokenStatus,
  });

  if (redirectTo) {
    return <Navigate to={redirectTo} replace state={{ from: location }} />;
  }

  return children;
}
