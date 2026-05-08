import { Navigate, Route, Routes } from 'react-router-dom';
import Login from './pages/Login.jsx';
import EmployeeDashboard from './pages/EmployeeDashboard.jsx';
import DeskSelection from './pages/DeskSelection.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import Me from './pages/Me.jsx';
import AppLayout from './components/AppLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';

function ProtectedAppPage({ children, requiredRole }) {
  return (
    <ProtectedRoute requiredRole={requiredRole}>
      <AppLayout>{children}</AppLayout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Login />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedAppPage>
            <EmployeeDashboard />
          </ProtectedAppPage>
        }
      />
      <Route
        path="/desks"
        element={
          <ProtectedAppPage>
            <DeskSelection />
          </ProtectedAppPage>
        }
      />
      <Route
        path="/me"
        element={
          <ProtectedAppPage>
            <Me />
          </ProtectedAppPage>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedAppPage requiredRole="admin">
            <AdminDashboard />
          </ProtectedAppPage>
        }
      />
    </Routes>
  );
}
