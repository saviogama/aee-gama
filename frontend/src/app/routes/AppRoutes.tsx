import { Navigate, Outlet, Route, Routes } from 'react-router';
import { AdminShell, LoginPage } from '@/domains/auth';
import { DashboardPage } from '@/domains/dashboard';
import {
  MonthlyChargeDetailPage,
  MonthlyChargesPage,
} from '@/domains/monthly-charges';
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
          <Route index element={<DashboardPage />} />
          <Route path="monthly-charges" element={<MonthlyChargesPage />} />
          <Route
            path="monthly-charges/:monthlyChargeId"
            element={<MonthlyChargeDetailPage />}
          />
        </Route>
      </Route>
      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}
