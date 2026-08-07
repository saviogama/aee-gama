import { Navigate, Outlet, Route, Routes } from 'react-router';
import { AdminShell, LoginPage } from '@/domains/auth';
import { DashboardPage } from '@/domains/dashboard';
import {
  MonthlyChargeDetailPage,
  MonthlyChargesPage,
} from '@/domains/monthly-charges';
import {
  ChildDetailPage,
  ChildListPage,
  ChildNewPage,
} from '@/domains/children';
import { ServicePlanDetailPage } from '@/domains/service-plans';
import { ReceiptPage } from '@/domains/receipts';
import {
  PublicChildHistoryPage,
  PublicReceiptPage,
} from '@/domains/public-history';
import { AuthSessionProvider } from '../providers/AuthSessionProvider';
import { useAuthStore } from '@/domains/auth/store/auth-store';

function AuthenticatedArea() {
  return (
    <AuthSessionProvider>
      <Outlet />
    </AuthSessionProvider>
  );
}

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
      <Route path="/p/:publicToken" element={<PublicChildHistoryPage />} />
      <Route
        path="/p/:publicToken/receipts/:receiptId"
        element={<PublicReceiptPage />}
      />
      <Route element={<AuthenticatedArea />}>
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
            <Route path="receipts/:receiptId" element={<ReceiptPage />} />
            <Route path="children" element={<ChildListPage />} />
            <Route path="children/new" element={<ChildNewPage />} />
            <Route path="children/:childId" element={<ChildDetailPage />} />
            <Route
              path="service-plans/:servicePlanId"
              element={<ServicePlanDetailPage />}
            />
          </Route>
        </Route>
        <Route path="*" element={<RootRedirect />} />
      </Route>
    </Routes>
  );
}
