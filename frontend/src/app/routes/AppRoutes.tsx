import { Navigate, Outlet, Route, Routes } from 'react-router';
import {
  AdminLandingPage,
  AdminShell,
} from '@/domains/auth/components/AdminShell';
import { LoginPage } from '@/domains/auth/components/LoginPage';
import { useAuthStore } from '@/domains/auth/store/auth-store';

function ProtectedAdminRoute() {
  const status = useAuthStore((state) => state.status);
  return status === 'authenticated' ? (
    <Outlet />
  ) : (
    <Navigate to="/login" replace />
  );
}

function LoginRoute() {
  const status = useAuthStore((state) => state.status);
  return status === 'authenticated' ? (
    <Navigate to="/admin" replace />
  ) : (
    <LoginPage />
  );
}

function RootRedirect() {
  const status = useAuthStore((state) => state.status);
  return (
    <Navigate to={status === 'authenticated' ? '/admin' : '/login'} replace />
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<LoginRoute />} />
      <Route element={<ProtectedAdminRoute />}>
        <Route path="/admin" element={<AdminShell />}>
          <Route index element={<AdminLandingPage />} />
        </Route>
      </Route>
      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}
